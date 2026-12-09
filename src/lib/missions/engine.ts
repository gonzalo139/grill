import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_MODEL, getAgent } from "../agents";
import { brainContext } from "../brain";
import { monthUsage, recordUsage } from "../usage";
import { compactReport } from "../ads/summary";
import { connExpired, fetchReport } from "../ads/store";
import type { Report } from "../ads/types";
import { agentWork, anthropicChat, call, extractDrafts, nameOf, RULES, text, type Chat, type Meter } from "./agent";
import { getMission, type MissionDef } from "./templates";

async function gather(db: SupabaseClient, userId: string, projectId: string) {
  const notes: string[] = [];
  // 1) Datos de anuncios: se actualizan si pasaron más de 12 h (solo con cuentas reales y vigentes)
  const { data: conns } = await db.from("ad_connections").select("provider, account_id, expires_at").eq("user_id", userId);
  for (const c of conns ?? []) {
    if (!c.account_id || String(c.account_id).startsWith("demo-") || connExpired(c)) continue;
    const { data: last } = await db.from("ad_snapshots").select("created_at").eq("project_id", projectId).eq("provider", c.provider).eq("data->>days", "30").order("created_at", { ascending: false }).limit(1);
    if (last?.[0] && Date.now() - Date.parse(last[0].created_at) < 12 * 3600_000) continue;
    try {
      const r = await fetchReport(db, userId, c.provider as "meta-ads", 30);
      await db.from("ad_snapshots").insert({ project_id: projectId, provider: c.provider, account_id: r.accountId, date_from: r.range.from, date_to: r.range.to, data: { ...r, days: 30 } });
    } catch { notes.push(`No se pudieron actualizar los datos de ${c.provider}.`); }
  }
  const { data: snaps } = await db.from("ad_snapshots").select("provider, data, created_at").eq("project_id", projectId).eq("data->>days", "30").order("created_at", { ascending: false }).limit(12);
  const seen = new Set<string>(), panel: unknown[] = [];
  for (const s of snaps ?? []) if (!seen.has(s.provider)) { seen.add(s.provider); panel.push({ ...compactReport(s.data as Report), datos_de: s.created_at }); }
  // 2) Cola de contenido
  const { data: items } = await db.from("content_items").select("title, network, format, status, scheduled_at").eq("project_id", projectId).order("created_at", { ascending: false }).limit(40);
  const count = (s: string) => (items ?? []).filter((i) => i.status === s).length;
  // 3) Trabajo reciente
  const { data: runs } = await db.from("task_runs").select("task_id, created_at").eq("project_id", projectId).order("created_at", { ascending: false }).limit(10);
  const ctx = [
    `CONTEXTO DEL NEGOCIO:\n${await brainContext(db, projectId)}`,
    `DATOS DE PUBLICIDAD (Panel, últimos 30 días):\n${panel.length ? JSON.stringify(panel) : "No hay cuentas publicitarias conectadas ni datos guardados."}${notes.length ? "\n" + notes.join(" ") : ""}`,
    `COLA DE CONTENIDO: borradores ${count("borrador")}, listas ${count("lista")}, aprobadas ${count("aprobada")}, publicadas ${count("publicada")}.\nÚltimas piezas: ${(items ?? []).slice(0, 12).map((i) => `${i.title} (${i.network}, ${i.status})`).join("; ") || "ninguna"}`,
    `TRABAJO RECIENTE: ${(runs ?? []).map((r) => r.task_id).join(", ") || "ninguno"}`,
    `FECHA DE HOY: ${new Date().toLocaleDateString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", weekday: "long", day: "numeric", month: "long", year: "numeric" })}`,
  ].join("\n\n");
  return { ctx, panelCount: panel.length };
}

export type MissionResult = { runId: string; ok: boolean; error?: string };

/** Ejecuta una misión completa. `db` es el cliente del usuario (manual) o el de servicio (programada, ya validada). */
export async function runMission(o: { db: SupabaseClient; userId: string; projectId: string; templateId: string; source: "manual" | "auto"; chat?: Chat }): Promise<MissionResult> {
  const { db, userId, projectId } = o;
  const def = getMission(o.templateId) as MissionDef | undefined;
  if (!def) return { runId: "", ok: false, error: "Misión desconocida" };
  const chat = o.chat ?? anthropicChat;
  const { data: row } = await db.from("mission_runs").insert({ project_id: projectId, user_id: userId, template: def.id, source: o.source, step: "Preparando" }).select("id").single();
  const runId = row!.id as string;
  const step = (s: string) => db.from("mission_runs").update({ step: s }).eq("id", runId);
  // El consumo se registra siempre, termine bien o mal la misión (Anthropic ya lo cobró)
  let settled = false;
  const settle = async (m?: Meter) => {
    if (settled || !m) return; settled = true;
    for (const u of m.usages) await recordUsage(db, { userId, projectId, model: u.model, usage: u.usage }).catch(() => {});
  };
  const fail = async (error: string, m?: Meter) => {
    await settle(m);
    await db.from("mission_runs").update({ status: "error", error, step: "", cost_usd: m?.cost ?? 0, trace: m?.trace ?? [], finished_at: new Date().toISOString() }).eq("id", runId);
    return { runId, ok: false, error };
  };

  const usage = await monthUsage(db, userId);
  const remaining = usage.budgetUsd - usage.costUsd;
  if (remaining < 0.15) return fail("No alcanza el cupo de IA de este mes para correr una misión.");
  const m: Meter = { cost: 0, cap: Math.min(def.capUsd, remaining), trace: [], usages: [] };
  try {
    await step("Reuniendo datos");
    const { ctx } = await gather(db, userId, projectId);

    await step(`Trabajando: ${def.team.map((t) => nameOf(t.agent)).join(", ")}`);
    const contributions = await Promise.all(def.team.map(async (t) => {
      let out = await agentWork(m, chat, t.agent, t.job, ctx, nameOf(def.lead));
      let items: ReturnType<typeof extractDrafts>["items"] = [];
      if (def.drafts === "member" && t.agent === "noa") { const d = extractDrafts(out); out = d.clean; items = d.items; }
      return { agent: t.agent, out, items };
    }));

    await step(`${nameOf(def.lead)} arma el informe`);
    const lead = getAgent(def.lead)!;
    const memberText = contributions.map((c) => `### Aporte de ${nameOf(c.agent)}\n${c.out || "(sin aporte: se agotó el presupuesto de la misión)"}`).join("\n\n");
    const final = await call(m, chat, {
      model: DEFAULT_MODEL, maxTokens: 4500, effort: "low",
      system: `${lead.system}\n\n${RULES}\n\nEres quien coordina esta misión. Lees los aportes del equipo, resuelves contradicciones (si dos especialistas no coinciden, lo dices) y entregas el resultado final.\n\n${ctx}`,
      messages: [{ role: "user", content: `${def.synth}\n\nAPORTES DEL EQUIPO:\n${memberText}` }],
    });
    let report = final ? text(final.content) : "";
    if (!report) return fail("La misión no pudo terminar el informe (se alcanzó el presupuesto o hubo un error).", m);

    let drafts = contributions.flatMap((c) => c.items);
    if (def.drafts === "lead") { const d = extractDrafts(report); report = d.clean; drafts = d.items; }
    drafts = drafts.slice(0, 7);
    if (drafts.length) {
      await db.from("content_items").insert(drafts.map((d) => ({ project_id: projectId, ...d, notes: [d.notes, `Creado por Noa en la misión «${def.name}».`].filter(Boolean).join("\n") })));
      report += `\n\n---\n*Noa dejó ${drafts.length} borradores en tu Cola de contenido para que los revises.*`;
    }
    m.trace.push({ from: lead.name, kind: "informe", text: report });
    await settle(m);
    await db.from("task_runs").insert({ project_id: projectId, task_id: `mision-${def.id}`, inputs: { mission_run: runId, source: o.source }, output: report });
    await db.from("mission_runs").update({ status: "done", step: "", report, trace: m.trace, drafts: drafts.length, cost_usd: m.cost, finished_at: new Date().toISOString() }).eq("id", runId);
    return { runId, ok: true };
  } catch (e) {
    return fail(e instanceof Error ? "La misión se interrumpió: " + e.message.slice(0, 200) : "La misión se interrumpió", m);
  }
}
