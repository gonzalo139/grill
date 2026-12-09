import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { CHEAP_MODEL } from "@/lib/agents";
import { brainContext } from "@/lib/brain";
import { PLANS } from "@/lib/plans";
import { addUsage, emptyUsage, monthUsage, overTokenLimit, recordUsage } from "@/lib/usage";
import { ASPECTS, GeminiError, IMAGE_MODEL, generateImage, geminiConfigured } from "@/lib/gemini";

export const maxDuration = 120;
const anthropic = new Anthropic();

const Body = z.object({
  projectId: z.string().uuid(),
  prompt: z.string().trim().min(5).max(1500),
  aspect: z.enum(ASPECTS.map((a) => a.id) as [string, ...string[]]),
  improve: z.boolean().optional(),
});

const IMPROVE = (brain: string) => `Conviertes la idea de una persona en una descripción detallada para un generador de imágenes.
Reglas: responde SOLO con la descripción, en inglés, en un párrafo de 2 a 4 oraciones. Incluye sujeto, escena, estilo visual, luz, composición y paleta coherentes con la marca. No pidas texto escrito dentro de la imagen salvo que la persona lo pida. No incluyas personas reales ni marcas ajenas.
CONTEXTO DE LA MARCA:
${brain}`;

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Solicitud inválida" }, { status: 400 });
  const { projectId, prompt, aspect } = parsed.data;
  if (!geminiConfigured()) return Response.json({ error: "La generación de imágenes todavía no está habilitada en este servidor" }, { status: 503 });

  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return Response.json({ error: "No autenticado" }, { status: 401 });
  const { data: project } = await db.from("projects").select("id").eq("id", projectId).maybeSingle();
  if (!project) return Response.json({ error: "Proyecto no encontrado" }, { status: 404 });

  // Cupo mensual de imágenes según el plan
  const plan = (await monthUsage(db, user.id)).plan;
  const since = new Date(); since.setDate(1); since.setHours(0, 0, 0, 0);
  const { data: used } = await db.from("usage_events").select("amount").eq("user_id", user.id).eq("kind", "credits").gte("created_at", since.toISOString()).limit(5000);
  const count = (used ?? []).reduce((s, r) => s + r.amount, 0), max = PLANS[plan].credits;
  if (count >= max) return Response.json({ error: `Llegaste al límite de ${max} imágenes de este mes en tu plan.` }, { status: 402 });

  // Dante mejora la descripción con el Cerebro (si hay cupo de texto; si no, se usa la idea tal cual)
  let finalPrompt = prompt;
  if (parsed.data.improve && !(await overTokenLimit(db, user.id))) {
    try {
      const r = await anthropic.messages.create({
        model: CHEAP_MODEL, max_tokens: 600, system: IMPROVE(await brainContext(db, projectId)),
        messages: [{ role: "user", content: `Idea: ${prompt}\nFormato: ${aspect}` }],
      });
      const t = r.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join(" ").trim();
      const u = emptyUsage(); addUsage(u, r.usage);
      await recordUsage(db, { userId: user.id, projectId, model: CHEAP_MODEL, usage: u });
      if (t) finalPrompt = t;
    } catch { /* se sigue con la idea original */ }
  }

  let img;
  try { img = await generateImage(finalPrompt, aspect as (typeof ASPECTS)[number]["id"]); }
  catch (e) {
    if (e instanceof GeminiError) return Response.json({ error: e.kind === "auth" || e.kind === "config" ? "El servicio de imágenes no está disponible por ahora." : e.message }, { status: e.kind === "rate" ? 429 : 502 });
    return Response.json({ error: "No se pudo generar la imagen" }, { status: 502 });
  }

  const ext = img.mime.includes("jpeg") ? "jpg" : "png";
  const path = `${projectId}/${crypto.randomUUID()}.${ext}`;
  const up = await db.storage.from("creativos").upload(path, img.bytes, { contentType: img.mime });
  if (up.error) return Response.json({ error: "La imagen se generó pero no se pudo guardar. Probá de nuevo." }, { status: 500 });
  const { data: row } = await db.from("creatives").insert({ project_id: projectId, prompt, final_prompt: finalPrompt === prompt ? null : finalPrompt, aspect, model: img.model || IMAGE_MODEL(), path, mime: img.mime }).select("id").single();
  await db.from("usage_events").insert({ user_id: user.id, project_id: projectId, kind: "credits", amount: 1 });
  return Response.json({ id: row?.id, remaining: Math.max(0, max - count - 1) });
}
