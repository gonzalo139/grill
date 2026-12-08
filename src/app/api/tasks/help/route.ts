import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { CHEAP_MODEL } from "@/lib/agents";
import { brainContext } from "@/lib/brain";
import { getTask } from "@/lib/tasks";
import { addUsage, emptyUsage, overTokenLimit, recordUsage } from "@/lib/usage";

export const maxDuration = 60;

const anthropic = new Anthropic();

const Body = z.object({
  projectId: z.string().uuid(),
  taskId: z.string(),
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(4000) })).min(1).max(8),
}).refine((b) => b.messages[0].role === "user" && b.messages.at(-1)!.role === "user", { message: "Historial inválido" });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return Response.json({ error: "Solicitud inválida" }, { status: 400 });
  const { projectId, taskId, messages } = parsed.data;

  const task = getTask(taskId);
  if (!task) return Response.json({ error: "Tarea desconocida" }, { status: 404 });

  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return Response.json({ error: "No autenticado" }, { status: 401 });
  const { data: project } = await db.from("projects").select("id").eq("id", projectId).maybeSingle();
  if (!project) return Response.json({ error: "Proyecto no encontrado" }, { status: 404 });
  if (await overTokenLimit(db, user.id)) return Response.json({ error: "Alcanzaste el límite mensual de tu plan" }, { status: 402 });

  const fields = task.fields.map((f) =>
    `- ${f.label}${f.optional ? " (opcional)" : ""}${f.options ? `. Opciones: ${f.options.join(", ")}` : ""}`).join("\n");

  const system = `Eres el asistente de ayuda de una herramienta de marketing con IA. La persona que te escribe puede no saber nada de marketing: usa lenguaje simple y cotidiano, sin jerga (si usas un término técnico, explícalo en una frase). Responde en español neutro latinoamericano, de forma breve y concreta.

TAREA SOBRE LA QUE PIDE AYUDA: "${task.name}" — ${task.description}
Campos del formulario:
${fields}

Al explicar la tarea cubre estos puntos: ${task.help}

Reglas:
- Si te piden que expliques la tarea, estructura la respuesta en: qué es y para qué sirve, qué poner en cada campo (con un ejemplo concreto), y una recomendación para el caso de esta persona según su negocio.
- Usa el contexto del negocio de abajo para dar ejemplos y recomendaciones específicas. Si falta información, dilo y sugiere qué completar en el Cerebro.
- No generes el entregable final (anuncios, guiones, planes): para eso la persona debe pulsar "Generar". Puedes dar ejemplos cortos para ilustrar.
- No inventes datos del negocio ni cifras garantizadas.
- Si preguntan algo ajeno a esta tarea, responde brevemente y vuelve a la tarea.

${await brainContext(db, projectId)}`;

  const encoder = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      const usage = emptyUsage();
      try {
        const stream = anthropic.messages.stream({
          model: CHEAP_MODEL, max_tokens: 2500,
          cache_control: { type: "ephemeral" },
          output_config: { effort: "low" },
          system, messages,
        });
        for await (const ev of stream) {
          if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") controller.enqueue(encoder.encode(ev.delta.text));
        }
        const final = await stream.finalMessage();
        addUsage(usage, final.usage);
        if (final.stop_reason === "max_tokens") controller.enqueue(encoder.encode("\n\n[La respuesta se cortó por longitud. Pregunta algo más puntual.]"));
        await recordUsage(db, { userId: user.id, projectId, model: CHEAP_MODEL, usage });
      } catch {
        controller.enqueue(encoder.encode("\n\n[Error al generar la ayuda]"));
      } finally { controller.close(); }
    },
  });
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
