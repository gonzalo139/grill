import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { getAgent, DEFAULT_MODEL } from "@/lib/agents";
import { brainContext } from "@/lib/brain";
import { PLANS, type PlanId } from "@/lib/plans";

export const maxDuration = 60;

const anthropic = new Anthropic();

const BrainInput = z.object({
  campo: z.enum(["offer", "audience", "brand_voice", "competitors", "goals"]),
  valor: z.string().min(1).max(4000),
});
const BRAIN_TOOL: Anthropic.Tool = {
  name: "guardar_cerebro",
  description: "Guarda en el Cerebro del proyecto un dato que el usuario YA confirmó. Úsala solo tras su confirmación.",
  input_schema: {
    type: "object",
    properties: {
      campo: { type: "string", enum: ["offer", "audience", "brand_voice", "competitors", "goals"] },
      valor: { type: "string", description: "Texto final y limpio del dato confirmado" },
    },
    required: ["campo", "valor"],
  },
};

const Body = z.object({
  projectId: z.string().uuid(),
  conversationId: z.string().uuid().optional(),
  agent: z.string(),
  message: z.string().min(1).max(8000),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return Response.json({ error: "Solicitud inválida" }, { status: 400 });
  const { projectId, agent: agentId, message } = parsed.data;

  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return Response.json({ error: "No autenticado" }, { status: 401 });

  const agent = getAgent(agentId);
  if (!agent) return Response.json({ error: "Agente desconocido" }, { status: 404 });

  // RLS garantiza que el proyecto sea del usuario
  const { data: project } = await db.from("projects").select("id").eq("id", projectId).maybeSingle();
  if (!project) return Response.json({ error: "Proyecto no encontrado" }, { status: 404 });

  // Límite mensual de tokens según plan
  const { data: profile } = await db.from("profiles").select("plan").eq("id", user.id).single();
  const limit = PLANS[(profile?.plan ?? "free") as PlanId].tokens;
  const since = new Date(); since.setDate(1); since.setHours(0, 0, 0, 0);
  const { data: rows } = await db.from("usage_events").select("amount")
    .eq("kind", "tokens").gte("created_at", since.toISOString());
  const used = (rows ?? []).reduce((s, r) => s + r.amount, 0);
  if (used >= limit) return Response.json({ error: "Alcanzaste el límite mensual de tu plan" }, { status: 402 });

  // Conversación + historial
  let conversationId = parsed.data.conversationId;
  if (!conversationId) {
    const { data } = await db.from("conversations").insert({ project_id: projectId, agent: agentId }).select("id").single();
    conversationId = data!.id;
  }
  const { data: history } = await db.from("messages").select("role, content")
    .eq("conversation_id", conversationId).order("created_at").limit(40);
  await db.from("messages").insert({ conversation_id: conversationId, role: "user", content: message });

  const system = `${agent.system}\n\n${await brainContext(db, projectId)}`;
  const tools = agent.canSaveBrain ? [BRAIN_TOOL] : undefined;
  const msgs: Anthropic.MessageParam[] = [...(history ?? []), { role: "user", content: message }] as Anthropic.MessageParam[];

  const encoder = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      let text = "";
      const u = { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 };
      try {
        for (let turn = 0; turn < 4; turn++) {
          const stream = anthropic.messages.stream({
            model: agent.model ?? DEFAULT_MODEL,
            max_tokens: 2048,
            cache_control: { type: "ephemeral" }, // cachea el prefijo (prompt + Cerebro + historial)
            ...(agent.effort && { output_config: { effort: agent.effort } }),
            system, messages: msgs, tools,
          });
          for await (const ev of stream) {
            if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
              text += ev.delta.text;
              controller.enqueue(encoder.encode(ev.delta.text));
            }
          }
          const final = await stream.finalMessage();
          // input_tokens NO incluye los tokens de caché: se informan aparte
          u.input += final.usage.input_tokens;
          u.output += final.usage.output_tokens;
          u.cacheWrite += final.usage.cache_creation_input_tokens ?? 0;
          u.cacheRead += final.usage.cache_read_input_tokens ?? 0;
          if (final.stop_reason !== "tool_use") break;

          const results: Anthropic.ToolResultBlockParam[] = [];
          for (const block of final.content) {
            if (block.type !== "tool_use") continue;
            const input = BrainInput.safeParse(block.input);
            let out = "Datos inválidos";
            if (input.success) {
              const { error } = await db.from("brain_profile").upsert(
                { project_id: projectId, [input.data.campo]: input.data.valor, updated_at: new Date().toISOString() });
              out = error ? "No se pudo guardar" : "Guardado";
            }
            results.push({ type: "tool_result", tool_use_id: block.id, content: out });
          }
          msgs.push({ role: "assistant", content: final.content }, { role: "user", content: results });
        }
        await db.from("messages").insert({ conversation_id: conversationId, role: "assistant", content: text });
        await db.from("usage_events").insert({ user_id: user.id, project_id: projectId, kind: "tokens",
          amount: u.input + u.output + u.cacheWrite + u.cacheRead, // total crudo: base del límite de plan
          input_tokens: u.input, output_tokens: u.output,
          cache_write_tokens: u.cacheWrite, cache_read_tokens: u.cacheRead,
          model: agent.model ?? DEFAULT_MODEL,
        });
      } catch {
        controller.enqueue(encoder.encode("\n\n[Error al generar la respuesta]"));
      } finally { controller.close(); }
    },
  });
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "X-Conversation-Id": conversationId! } });
}
