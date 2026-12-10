import Anthropic from "@anthropic-ai/sdk";
import { AGENTS, CHEAP_MODEL, DEFAULT_MODEL, getAgent } from "../agents";
import { costUsd } from "../pricing";
import { addUsage, emptyUsage, type Usage } from "../usage";
import { parsePlan } from "../cola";

export type Block = { type: string; [k: string]: unknown };
export type ChatReq = {
  model: string; system: string; maxTokens: number; effort?: "low" | "medium";
  messages: { role: "user" | "assistant"; content: string | Block[] }[]; tools?: object[];
};
export type ChatRes = {
  content: Block[]; stopReason: string | null;
  usage: { input_tokens: number; output_tokens: number; cache_creation_input_tokens?: number | null; cache_read_input_tokens?: number | null };
};
export type Chat = (r: ChatReq) => Promise<ChatRes>;

/** Llamada real a Anthropic. En las pruebas se reemplaza por una función simulada. */
export const anthropicChat: Chat = async (r) => {
  const res = await new Anthropic().messages.create({
    model: r.model, max_tokens: r.maxTokens, system: r.system, messages: r.messages,
    ...(r.tools && { tools: r.tools }), ...(r.effort && { output_config: { effort: r.effort } }),
  } as unknown as Anthropic.MessageCreateParamsNonStreaming);
  return { content: res.content as unknown as Block[], stopReason: res.stop_reason, usage: res.usage };
};

export type TraceEntry = { from: string; to?: string; kind: "tarea" | "consulta" | "respuesta" | "aporte" | "informe" | "aviso"; text: string };
export type Meter = { cost: number; cap: number; trace: TraceEntry[]; usages: { model: string; usage: Usage }[] };

export const text = (b: Block[]) => b.flatMap((x) => (x.type === "text" ? [String(x.text)] : [])).join("\n").trim();
export const nameOf = (id: string) => getAgent(id)?.name ?? id;

/** Una llamada medida: acumula costo y uso; si ya se alcanzó el tope de la misión, no llama. */
export async function call(m: Meter, chat: Chat, r: ChatReq): Promise<ChatRes | null> {
  if (m.cost >= m.cap) return null;
  const res = await chat(r);
  const u = emptyUsage(); addUsage(u, res.usage);
  m.cost += costUsd(r.model, u);
  m.usages.push({ model: r.model, usage: u });
  return res;
}

export const CONSULT_TOOL = (selfId: string) => ({
  name: "consultar_agente",
  description: "Consulta a otro especialista del equipo cuando necesites su criterio. Recibes su respuesta. Úsalo solo si realmente aporta; máximo 2 veces.",
  input_schema: {
    type: "object",
    properties: {
      agente: { type: "string", enum: AGENTS.filter((a) => a.id !== selfId && a.id !== "lia").map((a) => a.name), description: "Nombre del especialista" },
      pregunta: { type: "string", description: "Pregunta concreta y autocontenida" },
    },
    required: ["agente", "pregunta"],
  },
});

export const RULES = `Estás trabajando en una misión de equipo, sin la persona presente. No puedes publicar, gastar dinero ni cambiar cuentas: solo preparas y recomiendas; la persona decide y ejecuta. No inventes datos. Si algo no es seguro, márcalo como suposición.`;

/** Trabajo de un integrante: puede consultar a otros agentes (hasta 2 consultas). Devuelve su aporte. */
export async function agentWork(m: Meter, chat: Chat, agentId: string, job: string, context: string, leadName = "Brío"): Promise<string> {
  const agent = getAgent(agentId)!;
  const system = `${agent.system}\n\n${RULES}\n\n${context}`;
  const messages: ChatReq["messages"] = [{ role: "user", content: job }];
  m.trace.push({ from: leadName, to: agent.name, kind: "tarea", text: job.slice(0, 300) });
  let consults = 0;
  for (let i = 0; i < 4; i++) {
    const res = await call(m, chat, { model: DEFAULT_MODEL, system, messages, maxTokens: 3500, effort: "low", tools: consults < 2 ? [CONSULT_TOOL(agentId)] : undefined });
    if (!res) { m.trace.push({ from: agent.name, kind: "aviso", text: "Se alcanzó el presupuesto de la misión antes de terminar." }); return ""; }
    const uses = res.content.filter((b) => b.type === "tool_use");
    if (res.stopReason !== "tool_use" || !uses.length) {
      const out = text(res.content);
      m.trace.push({ from: agent.name, kind: "aporte", text: out });
      return out;
    }
    messages.push({ role: "assistant", content: res.content });
    const results: Block[] = [];
    for (const u of uses) {
      const input = (u.input ?? {}) as { agente?: string; pregunta?: string };
      const target = AGENTS.find((a) => a.name.toLowerCase() === String(input.agente ?? "").toLowerCase() && a.id !== agentId && a.id !== "lia");
      let answer = "No pude consultar a ese especialista.";
      if (target && consults < 2 && input.pregunta) {
        consults++;
        m.trace.push({ from: agent.name, to: target.name, kind: "consulta", text: String(input.pregunta) });
        const r = await call(m, chat, { model: CHEAP_MODEL, system: `${target.system}\n\n${RULES}\n\nUn colega te hace una consulta puntual. Responde en menos de 150 palabras, con criterio, sin rodeos.\n\n${context}`, messages: [{ role: "user", content: String(input.pregunta) }], maxTokens: 800, effort: "low" });
        answer = r ? text(r.content) || answer : "El presupuesto de la misión no permite más consultas.";
        m.trace.push({ from: target.name, to: agent.name, kind: "respuesta", text: answer });
      }
      results.push({ type: "tool_result", tool_use_id: u.id as string, content: answer });
    }
    messages.push({ role: "user", content: results });
  }
  return "";
}

/** Saca el bloque ```json de una respuesta. Devuelve el texto sin el bloque y los borradores. */
export function extractDrafts(t: string) {
  const fenced = t.match(/```json\s*([\s\S]*?)```/i);
  const raw = fenced ? fenced[1] : null;
  const items = raw ? parsePlan(raw) : parsePlan(t.slice(Math.max(0, t.lastIndexOf('{"items"'))));
  const clean = t.replace(/```json[\s\S]*?```/i, "").trim();
  return { clean: items ? clean : t, items: items ?? [] };
}

