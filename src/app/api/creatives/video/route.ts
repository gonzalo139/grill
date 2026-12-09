import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { CHEAP_MODEL } from "@/lib/agents";
import { brainContext } from "@/lib/brain";
import { monthCredits } from "@/lib/credits";
import { addUsage, emptyUsage, overTokenLimit, recordUsage } from "@/lib/usage";
import { GeminiError, VIDEO_MODEL, generateVideo, geminiConfigured } from "@/lib/gemini";
import { VIDEO_ASPECTS, VIDEO_SECONDS, videoCredits } from "@/lib/gemini-shared";

export const maxDuration = 300; // el video tarda más que una imagen
const anthropic = new Anthropic();

const Body = z.object({
  projectId: z.string().uuid(),
  prompt: z.string().trim().min(10).max(1500),
  aspect: z.enum(VIDEO_ASPECTS.map((a) => a.id) as [string, ...string[]]),
  seconds: z.number().refine((n) => (VIDEO_SECONDS as readonly number[]).includes(n)),
  improve: z.boolean().optional(),
});

const IMPROVE = (brain: string) => `Conviertes la idea de una persona en el pedido para un generador de video con audio.
Reglas: responde SOLO con la descripción, en inglés, en un párrafo de 3 a 5 oraciones. Describe una sola escena continua: sujeto, acción, entorno, movimiento de cámara, luz, estilo visual y sonido ambiente (sin diálogos largos). Coherente con la marca. Sin personas reales, sin marcas ajenas, sin texto en pantalla salvo que lo pidan.
CONTEXTO DE LA MARCA:
${brain}`;

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Solicitud inválida" }, { status: 400 });
  const { projectId, prompt, aspect, seconds } = parsed.data;
  if (!geminiConfigured()) return Response.json({ error: "La generación de video todavía no está habilitada en este servidor" }, { status: 503 });

  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return Response.json({ error: "No autenticado" }, { status: 401 });
  const { data: project } = await db.from("projects").select("id").eq("id", projectId).maybeSingle();
  if (!project) return Response.json({ error: "Proyecto no encontrado" }, { status: 404 });

  const cost = videoCredits(seconds);
  const cr = await monthCredits(db, user.id);
  if (cr.remaining < cost) return Response.json({ error: `Este video usa ${cost} créditos y te quedan ${cr.remaining} este mes.` }, { status: 402 });

  let finalPrompt = prompt;
  if (parsed.data.improve && !(await overTokenLimit(db, user.id))) {
    try {
      const r = await anthropic.messages.create({
        model: CHEAP_MODEL, max_tokens: 700, system: IMPROVE(await brainContext(db, projectId)),
        messages: [{ role: "user", content: `Idea: ${prompt}\nFormato: ${aspect}. Duración: ${seconds} segundos.` }],
      });
      const t = r.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join(" ").trim();
      const u = emptyUsage(); addUsage(u, r.usage);
      await recordUsage(db, { userId: user.id, projectId, model: CHEAP_MODEL, usage: u });
      if (t) finalPrompt = t;
    } catch { /* se sigue con la idea original */ }
  }

  let vid;
  try { vid = await generateVideo(finalPrompt, aspect as (typeof VIDEO_ASPECTS)[number]["id"], seconds); }
  catch (e) {
    if (e instanceof GeminiError) return Response.json({ error: e.kind === "auth" || e.kind === "config" ? "El servicio de video no está disponible por ahora." : e.message }, { status: e.kind === "rate" ? 429 : 502 });
    return Response.json({ error: "No se pudo generar el video" }, { status: 502 });
  }

  // El video ya se generó (y Google lo cobra): se descuentan los créditos aunque falle el guardado.
  await db.from("usage_events").insert({ user_id: user.id, project_id: projectId, kind: "credits", amount: cost });
  const path = `${projectId}/${crypto.randomUUID()}.mp4`;
  const up = await db.storage.from("creativos").upload(path, vid.bytes, { contentType: vid.mime });
  if (up.error) return Response.json({ error: "El video se generó pero no se pudo guardar (puede ser demasiado grande). Se descontaron los créditos; avisanos." }, { status: 500 });
  const { data: row } = await db.from("creatives").insert({ project_id: projectId, kind: "video", prompt, final_prompt: finalPrompt === prompt ? null : finalPrompt, aspect, seconds, model: vid.model || VIDEO_MODEL(), path, mime: vid.mime }).select("id").single();
  return Response.json({ id: row?.id, remaining: cr.remaining - cost });
}
