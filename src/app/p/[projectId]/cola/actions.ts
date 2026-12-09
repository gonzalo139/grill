"use server";
import Anthropic from "@anthropic-ai/sdk";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { DEFAULT_MODEL, getAgent } from "@/lib/agents";
import { brainContext } from "@/lib/brain";
import { addUsage, emptyUsage, overTokenLimit, recordUsage } from "@/lib/usage";
import { FORMATS, NETWORKS, STATUSES, fromLocalInput, parsePlan, parsePrepared } from "@/lib/cola";

const anthropic = new Anthropic();
const txt = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);
const pick = (v: string, list: readonly { id: string }[], d: string) => (list.some((x) => x.id === v) ? v : d);

async function ctx(f: FormData) {
  const projectId = txt(f, "projectId", 60);
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");
  const { data: project } = await db.from("projects").select("id").eq("id", projectId).maybeSingle();
  if (!project) redirect("/projects");
  const back = (q = "") => { revalidatePath(`/p/${projectId}/cola`); redirect(`/p/${projectId}/cola${q}`); };
  return { db, user, projectId, back };
}

export async function addItem(f: FormData) {
  const { db, projectId, back } = await ctx(f);
  const title = txt(f, "title", 120);
  if (!title) back("?e=titulo");
  await db.from("content_items").insert({
    project_id: projectId, title, network: pick(txt(f, "network", 20), NETWORKS, "instagram"), format: pick(txt(f, "format", 20), FORMATS, "post"), caption: txt(f, "caption", 3000),
  });
  back();
}

export async function saveItem(f: FormData) {
  const { db, projectId, back } = await ctx(f);
  const sched = txt(f, "scheduled", 20);
  const creative = txt(f, "creative_id", 60);
  await db.from("content_items").update({
    title: txt(f, "title", 120) || "Sin título", network: pick(txt(f, "network", 20), NETWORKS, "instagram"), format: pick(txt(f, "format", 20), FORMATS, "post"),
    caption: txt(f, "caption", 3000), hashtags: txt(f, "hashtags", 500), notes: txt(f, "notes", 1500),
    scheduled_at: sched ? fromLocalInput(sched) : null, creative_id: creative || null, updated_at: new Date().toISOString(),
  }).eq("id", txt(f, "id", 60)).eq("project_id", projectId);
  back();
}

export async function setStatus(f: FormData) {
  const { db, projectId, back } = await ctx(f);
  const status = txt(f, "status", 20);
  if (!STATUSES.some((s) => s.id === status)) back();
  await db.from("content_items").update({ status, published_at: status === "publicada" ? new Date().toISOString() : null, updated_at: new Date().toISOString() })
    .eq("id", txt(f, "id", 60)).eq("project_id", projectId);
  back();
}

export async function removeItem(f: FormData) {
  const { db, projectId, back } = await ctx(f);
  await db.from("content_items").delete().eq("id", txt(f, "id", 60)).eq("project_id", projectId);
  back();
}

async function ask(db: Awaited<ReturnType<typeof supabaseServer>>, userId: string, projectId: string, instruction: string, userMsg: string) {
  const noa = getAgent("noa")!;
  const res = await anthropic.messages.create({
    model: DEFAULT_MODEL, max_tokens: 4000, output_config: { effort: "low" },
    system: `${noa.system}\n\nCONTEXTO DEL NEGOCIO:\n${await brainContext(db, projectId)}\n\n${instruction}`,
    messages: [{ role: "user", content: userMsg }],
  });
  const u = emptyUsage(); addUsage(u, res.usage);
  await recordUsage(db, { userId, projectId, model: DEFAULT_MODEL, usage: u });
  return res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n");
}

/** Noa deja una pieza lista: epígrafe, hashtags, mejor horario y texto alternativo. */
export async function prepareItem(f: FormData) {
  const { db, user, projectId, back } = await ctx(f);
  const id = txt(f, "id", 60);
  const { data: item } = await db.from("content_items").select("title, network, format, caption, notes, creative_id").eq("id", id).eq("project_id", projectId).maybeSingle();
  if (!item) back();
  if (await overTokenLimit(db, user.id)) back("?e=limite");
  let parsed;
  try {
    const out = await ask(db, user.id, projectId,
      `Responde SOLO con un objeto JSON, sin texto alrededor: {"caption": string, "hashtags": string (separados por espacios, con #), "best_time": string (orientativo, 1 oración), "alt_text": string, "missing": string (qué falta para publicar, vacío si nada)}. El epígrafe debe estar listo para pegar: gancho en la primera línea y llamado a la acción al final.`,
      `Red: ${item!.network}. Formato: ${item!.format}. Idea o título: ${item!.title}.\nBorrador actual:\n${item!.caption || "(vacío)"}\nNotas:\n${item!.notes || "(sin notas)"}\nTiene imagen adjunta: ${item!.creative_id ? "sí" : "no"}.`);
    parsed = parsePrepared(out);
  } catch { back("?e=ia"); }
  if (!parsed) back("?e=ia");
  const extra = [parsed!.best_time && `Mejor momento: ${parsed!.best_time}`, parsed!.alt_text && `Texto alternativo: ${parsed!.alt_text}`, parsed!.missing && `Falta: ${parsed!.missing}`].filter(Boolean).join("\n");
  await db.from("content_items").update({ caption: parsed!.caption, hashtags: parsed!.hashtags, notes: extra, status: "lista", updated_at: new Date().toISOString() }).eq("id", id).eq("project_id", projectId);
  back();
}

/** Noa convierte un resultado guardado (calendario, ideas de reels, carrusel…) en borradores de la cola. */
export async function importRun(f: FormData) {
  const { db, user, projectId, back } = await ctx(f);
  const { data: run } = await db.from("task_runs").select("output").eq("id", txt(f, "runId", 60)).eq("project_id", projectId).maybeSingle();
  if (!run?.output) back("?e=resultado");
  if (await overTokenLimit(db, user.id)) back("?e=limite");
  let items;
  try {
    const out = await ask(db, user.id, projectId,
      `Responde SOLO con un objeto JSON, sin texto alrededor: {"items":[{"title": string, "network": "instagram"|"facebook"|"tiktok"|"linkedin"|"youtube"|"x"|"otra", "format": "post"|"carrusel"|"reel"|"historia"|"articulo", "caption": string, "hashtags": string, "notes": string}]}. Una pieza por cada idea del texto (máximo 20), sin inventar ideas nuevas. En "caption" deja el borrador del texto si el original lo trae; si no, déjalo vacío. En "notes" copia los datos útiles (guion, estructura de láminas, fecha sugerida).`,
      `Resultado a convertir:\n${run!.output.slice(0, 20000)}`);
    items = parsePlan(out);
  } catch { back("?e=ia"); }
  if (!items) back("?e=ia");
  await db.from("content_items").insert(items!.map((i) => ({ project_id: projectId, ...i })));
  back(`?ok=${items!.length}`);
}
