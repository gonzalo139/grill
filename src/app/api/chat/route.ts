import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { getAgent, DEFAULT_MODEL, CHEAP_MODEL, AGENTS } from "@/lib/agents";
import { TASKS } from "@/lib/tasks";
import { brainContext } from "@/lib/brain";
import { recentWorkContext } from "@/lib/missions/recent";
import { CONSULT_TOOL } from "@/lib/missions/agent";
import { addUsage, emptyUsage, overTokenLimit, recordUsage } from "@/lib/usage";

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
  if (await overTokenLimit(db, user.id)) return Response.json({ error: "Alcanzaste el límite mensual de tu plan" }, { status: 402 });

  // Conversación + historial
  let conversationId = parsed.data.conversationId;
  if (!conversationId) {
    const { data } = await db.from("conversations").insert({ project_id: projectId, agent: agentId, title: message.slice(0, 60) }).select("id").single();
    conversationId = data!.id;
  }
  const { data: history } = await db.from("messages").select("role, content")
    .eq("conversation_id", conversationId).order("created_at").limit(40);
  await db.from("messages").insert({ conversation_id: conversationId, role: "user", content: message });

  const team = agent.id === "brio"
    ? `\n\nEQUIPO DISPONIBLE (cuando la consulta sea de su área, consúltalo tú con la herramienta consultar_agente y responde integrando su criterio; no mandes a la persona a hablar con otro agente. Para temas simples o generales responde directamente, sin consultar):\n${AGENTS.filter((a) => a.id !== "brio" && a.id !== "lia").map((a) => `- ${a.name}: ${a.role}`).join("\n")}\n\nTAREAS INTELIGENTES (sugiere la más útil; están en la sección Tareas):\n${TASKS.map((t) => `- ${t.name} (con ${AGENTS.find((a) => a.id === t.agent)?.name})`).join("\n")}`
    : "";
  const recent = agent.id === "brio" ? await recentWorkContext(db, projectId) : "";
  const system = `${agent.system}\n\n${await brainContext(db, projectId)}${team}${recent}`;
  const tools = agent.canSaveBrain ? [BRAIN_TOOL] : agent.id === "brio" ? [CONSULT_TOOL("brio") as unknown as Anthropic.Tool] : undefined;
  const msgs: Anthropic.MessageParam[] = [...(history ?? []), { role: "user", content: message }] as Anthropic.MessageParam[];

  const encoder = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      let text = "";
      const u = emptyUsage();
      const uc = emptyUsage(); // consultas a especialistas (modelo barato)
      let consults = 0;
      try {
        for (let turn = 0; turn < 4; turn++) {
          const stream = anthropic.messages.stream({
            model: agent.model ?? DEFAULT_MODEL,
            max_tokens: 4096,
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
          addUsage(u, final.usage);
          if (final.stop_reason === "max_tokens") {
            const note = "\n\n[La respuesta se cortó por longitud. Escribe «continúa» para seguir.]";
            text += note;
            controller.enqueue(encoder.encode(note));
          }
          if (final.stop_reason !== "tool_use") break;

          const results: Anthropic.ToolResultBlockParam[] = [];
          for (const block of final.content) {
            if (block.type !== "tool_use") continue;
            if (block.name === "consultar_agente") {
              const q = (block.input ?? {}) as { agente?: string; pregunta?: string };
              const target = AGENTS.find((x) => x.name.toLowerCase() === String(q.agente ?? "").toLowerCase() && x.id !== "brio" && x.id !== "lia");
              let ans = "No pude consultar a ese especialista.";
              if (target && q.pregunta && consults < 3) {
                consults++;
                controller.enqueue(encoder.encode(`_Consultando a ${target.name}…_\n\n`)); // aviso de avance: no se guarda en el historial
                try {
                  const r = await anthropic.messages.create({
                    model: CHEAP_MODEL, max_tokens: 900, output_config: { effort: "low" },
                    system: `${target.system}\n\nUn colega (la estratega principal) te hace una consulta puntual. Responde en menos de 200 palabras, con criterio y sin rodeos.\n\n${await brainContext(db, projectId)}`,
                    messages: [{ role: "user", content: String(q.pregunta) }],
                  } as unknown as Anthropic.MessageCreateParamsNonStreaming);
                  addUsage(uc, r.usage);
                  ans = r.content.flatMap((c) => (c.type === "text" ? [c.text] : [])).join("\n").trim() || ans;
                } catch { /* sigue con el mensaje por defecto */ }
              }
              results.push({ type: "tool_result", tool_use_id: block.id, content: ans });
              continue;
            }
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
        await recordUsage(db, { userId: user.id, projectId, model: agent.model ?? DEFAULT_MODEL, usage: u });
        if (consults) await recordUsage(db, { userId: user.id, projectId, model: CHEAP_MODEL, usage: uc });
      } catch {
        controller.enqueue(encoder.encode("\n\n[Error al generar la respuesta]"));
      } finally { controller.close(); }
    },
  });
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "X-Conversation-Id": conversationId! } });
}
