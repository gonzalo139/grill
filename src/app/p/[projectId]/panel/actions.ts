"use server";
import Anthropic from "@anthropic-ai/sdk";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { DEFAULT_MODEL } from "@/lib/agents";
import { brainContext } from "@/lib/brain";
import { addUsage, emptyUsage, overTokenLimit, recordUsage } from "@/lib/usage";
import { getAdsProvider } from "@/lib/ads/providers";
import { fetchReport } from "@/lib/ads/store";
import { AdsApiError, derived, type Report } from "@/lib/ads/types";

const DAYS = [7, 30, 90];
const FRESH_MS = 60_000; // no se vuelve a consultar la plataforma si hay datos de hace menos de 1 minuto

async function ctx(projectId: string) {
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");
  const { data: project } = await db.from("projects").select("id").eq("id", projectId).maybeSingle();
  if (!project) redirect("/projects");
  return { db, user };
}

/** Consulta la plataforma y guarda una instantánea. No usa IA: es una lectura directa de la API. */
export async function refreshPanel(form: FormData) {
  const projectId = String(form.get("projectId") ?? "");
  const provider = getAdsProvider(String(form.get("provider") ?? ""));
  const days = Number(form.get("days"));
  if (!provider || !DAYS.includes(days)) redirect(`/p/${projectId}/panel`);
  const { db } = await ctx(projectId);
  const { data: { user } } = await db.auth.getUser();
  const back = (q = "") => redirect(`/p/${projectId}/panel?p=${provider.id}&d=${days}${q}`);

  const { data: recent } = await db.from("ad_snapshots").select("id, created_at").eq("project_id", projectId).eq("provider", provider.id).eq("data->>days", String(days)).order("created_at", { ascending: false }).limit(1);
  if (recent?.[0] && Date.now() - new Date(recent[0].created_at).getTime() < FRESH_MS) back();

  let report: Report;
  try {
    report = await fetchReport(db, user!.id, provider.id, days);
  } catch (e) {
    back(`&e=${e instanceof AdsApiError ? e.kind : "other"}`);
    return;
  }
  await db.from("ad_snapshots").insert({
    project_id: projectId, provider: provider.id, account_id: report.accountId, date_from: report.range.from, date_to: report.range.to,
    data: { ...report, days },
  });
  revalidatePath(`/p/${projectId}/panel`);
  back();
}

const SYSTEM = (brain: string) => `Eres Dante, especialista en publicidad digital. Analizas un reporte de campañas que te entrega la herramienta. Respondes en español, en lenguaje simple y sin jerga (si usas un término técnico, explícalo en una frase).
Reglas:
- Usa ÚNICAMENTE las cifras del reporte. Nunca inventes datos, benchmarks ni resultados futuros, y no prometas mejoras garantizadas.
- Cita las cifras con su moneda y el período. Si un dato es nulo, dilo (nulo no significa cero).
- Los cambios en las campañas los hace la persona en la plataforma; tú solo recomiendas.
- Estructura: 1) Lo más importante (2 o 3 líneas). 2) Qué está funcionando. 3) Qué no está funcionando. 4) Qué haría esta semana (2 a 4 acciones concretas, ordenadas por impacto).
- Si hay pocos datos para sacar conclusiones, indícalo y sugiere esperar.

CONTEXTO DEL NEGOCIO:
${brain}`;

const round = (n: number | null, d = 2) => (n === null ? null : Math.round(n * 10 ** d) / 10 ** d);
function compact(r: Report) {
  const dv = (t: Report["totals"]) => { const x = derived(t); return { ...t, ctr: round(x.ctr, 4), cpc: round(x.cpc), cpm: round(x.cpm), cpa: round(x.cpa) }; };
  return {
    plataforma: getAdsProvider(r.provider)?.name, cuenta: r.accountName, moneda: r.currency, periodo: r.range,
    totales: dv(r.totals), periodo_anterior: r.prevTotals ? dv(r.prevTotals) : null,
    campanas: r.campaigns.slice(0, 15).map((c) => ({ nombre: c.name, ...dv(c) })),
  };
}

/** Dante analiza una instantánea ya guardada. Consume tokens (cuentan para el plan). */
export async function analyzePanel(form: FormData) {
  const projectId = String(form.get("projectId") ?? "");
  const snapshotId = String(form.get("snapshotId") ?? "");
  const { db, user } = await ctx(projectId);
  const { data: snap } = await db.from("ad_snapshots").select("id, provider, data, analysis").eq("id", snapshotId).eq("project_id", projectId).maybeSingle();
  if (!snap) redirect(`/p/${projectId}/panel`);
  const back = (q = "") => redirect(`/p/${projectId}/panel?p=${snap.provider}&d=${snap.data?.days ?? 30}${q}`);
  if (snap.analysis) back();
  if (await overTokenLimit(db, user.id)) back("&e=limite");

  let text = "";
  try {
    const res = await new Anthropic().messages.create({
      model: DEFAULT_MODEL, max_tokens: 3000, output_config: { effort: "low" },
      system: SYSTEM(await brainContext(db, projectId)),
      messages: [{ role: "user", content: `Reporte:\n${JSON.stringify(compact(snap.data as Report))}` }],
    });
    const usage = emptyUsage(); addUsage(usage, res.usage);
    await recordUsage(db, { userId: user.id, projectId, model: DEFAULT_MODEL, usage });
    text = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n\n").trim();
  } catch { back("&e=ia"); }
  if (!text) back("&e=ia");
  await db.from("ad_snapshots").update({ analysis: text }).eq("id", snapshotId).eq("project_id", projectId);
  revalidatePath(`/p/${projectId}/panel`);
  back();
}
