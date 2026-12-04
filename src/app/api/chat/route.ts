import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { getAgent } from "@/lib/agents";
import { brainContext } from "@/lib/brain";
import { PLANS, type PlanId } from "@/lib/plans";

export const maxDuration = 60;

const anthropic = new Anthropic();
const MODEL = "claude-sonnet-5-5";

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
  const stream = anthropic.messages.stream({
    model: MODEL, max_tokens: 2048, system,
    messages: [...(history ?? []), { role: "user", content: message }] as Anthropic.MessageParam[],
  });

  const encoder = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      let text = "";
      try {
        for await (const ev of stream) {
          if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
            text += ev.delta.text;
            controller.enqueue(encoder.encode(ev.delta.text));
          }
        }
        const final = await stream.finalMessage();
        await db.from("messages").insert({ conversation_id: conversationId, role: "assistant", content: text });
        await db.from("usage_events").insert({
          user_id: user.id, project_id: projectId, kind: "tokens",
          amount: final.usage.input_tokens + final.usage.output_tokens,
        });
      } catch {
        controller.enqueue(encoder.encode("\n\n[Error al generar la respuesta]"));
      } finally { controller.close(); }
    },
  });
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "X-Conversation-Id": conversationId! } });
}
