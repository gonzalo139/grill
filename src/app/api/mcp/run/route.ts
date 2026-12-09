import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { CHEAP_MODEL, DEFAULT_MODEL } from "@/lib/agents";
import { brainContext } from "@/lib/brain";
import { addUsage, emptyUsage, overTokenLimit, recordUsage } from "@/lib/usage";
import { getProvider } from "@/lib/mcp/providers";
import { getValidToken } from "@/lib/mcp/connection";
import { mcpConfigured } from "@/lib/mcp/crypto";

export const maxDuration = 120;

const anthropic = new Anthropic();

const Body = z.object({
  projectId: z.string().uuid(),
  provider: z.string(),
  prompt: z.string().trim().min(5).max(2000),
  // En "studio": el usuario aceptó explícitamente que esto puede gastar créditos de su cuenta del proveedor
  confirmed: z.boolean().optional(),
});

const STUDIO_SYSTEM = (provider: string, brain: string) => `Eres el asistente creativo de una herramienta de marketing. Tienes acceso a las herramientas de ${provider} para generar contenido.
Reglas:
- Haz exactamente lo que pide la persona, una sola generación salvo que pida más. No hagas pruebas ni generaciones extra.
- Si falta un dato imprescindible, pregunta en vez de adivinar y no ejecutes nada.
- Responde en español, breve. Resume qué hiciste y pega tal cual los enlaces o identificadores que devuelvan las herramientas. Nunca inventes enlaces ni resultados.
- Si una herramienta falla, explica el error con claridad y sin culpar a la persona.

CONTEXTO DEL NEGOCIO (úsalo para el estilo y el público):
${brain}`;

const REPORTS_SYSTEM = (provider: string, brain: string) => `Eres Dante, especialista en publicidad digital, y tienes acceso de SOLO LECTURA a la cuenta de ${provider} de la persona. Respondes en español, en lenguaje simple y sin jerga (si usas un término técnico, explícalo en una frase).
Reglas:
- Usa las herramientas únicamente para LEER datos (cuentas, campañas, conjuntos de anuncios, anuncios, métricas). Nunca intentes crear, editar, pausar, activar ni borrar nada. Si te lo piden, explica que esta conexión es solo de lectura y que debe hacerlo en ${provider}.
- Si hay varias cuentas publicitarias y la pregunta no dice cuál, lista las cuentas y pregunta. No adivines.
- Basa todo en los datos reales que devuelvan las herramientas: cita cifras exactas con su período y moneda. Si no hay datos suficientes, dilo. Nunca inventes métricas ni prometas resultados.
- Estructura: 1) Lo más importante en 2 o 3 líneas. 2) Tabla con las cifras clave. 3) Qué haría (2 a 4 acciones concretas, ordenadas por impacto), aclarando que los cambios los hace la persona en ${provider}.

CONTEXTO DEL NEGOCIO:
${brain}`;

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Solicitud inválida" }, { status: 400 });
  const { projectId, provider: providerId, prompt } = parsed.data;
  const provider = getProvider(providerId);
  if (!provider) return Response.json({ error: "Servicio desconocido" }, { status: 404 });
  if (provider.kind === "studio" && parsed.data.confirmed !== true)
    return Response.json({ error: "Falta confirmar que esto puede consumir créditos de tu cuenta" }, { status: 400 });
  if (!mcpConfigured()) return Response.json({ error: "Las conexiones no están habilitadas en este servidor" }, { status: 503 });

  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return Response.json({ error: "No autenticado" }, { status: 401 });
  const { data: project } = await db.from("projects").select("id").eq("id", projectId).maybeSingle();
  if (!project) return Response.json({ error: "Proyecto no encontrado" }, { status: 404 });
  if (await overTokenLimit(db, user.id)) return Response.json({ error: "Alcanzaste el límite mensual de tu plan" }, { status: 402 });

  const token = await getValidToken(db, user.id, provider.id);
  if (!token) return Response.json({ error: `Conectá tu cuenta de ${provider.name} (o volvé a conectarla: la autorización venció)` }, { status: 409 });

  const brain = await brainContext(db, projectId);
  const reports = provider.kind === "reports";
  const model = reports ? DEFAULT_MODEL : CHEAP_MODEL; // analizar cifras necesita más criterio que armar un pedido
  let res;
  try {
    res = await anthropic.beta.messages.stream({
      model, max_tokens: reports ? 4000 : 3000,
      output_config: { effort: "low" },
      betas: ["mcp-client-2025-11-20"],
      mcp_servers: [{ type: "url", url: provider.url, name: provider.id, authorization_token: token }],
      tools: [{ type: "mcp_toolset", mcp_server_name: provider.id }],
      system: reports ? REPORTS_SYSTEM(provider.name, brain) : STUDIO_SYSTEM(provider.name, brain),
      messages: [{ role: "user", content: prompt }],
    }).finalMessage();
  } catch {
    return Response.json({ error: `No se pudo completar la acción con ${provider.name}. Si el problema sigue, reconectá tu cuenta.` }, { status: 502 });
  }

  const usage = emptyUsage();
  addUsage(usage, res.usage);
  await recordUsage(db, { userId: user.id, projectId, model, usage });

  const text = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n\n").trim();
  const tools = [...new Set(res.content.flatMap((b) => (b.type === "mcp_tool_use" ? [b.name] : [])))];
  const failed = res.content.some((b) => b.type === "mcp_tool_result" && b.is_error);
  const output = (text || "El servicio no devolvió un resultado.") + (tools.length ? `\n\n---\n*Herramientas usadas en ${provider.name}: ${tools.join(", ")}.*` : "");

  await db.from("task_runs").insert({ project_id: projectId, task_id: `mcp-${provider.id}`, inputs: { prompt }, output });
  return Response.json({ output, tools, failed });
}
