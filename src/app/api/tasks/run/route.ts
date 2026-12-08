import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { DEFAULT_MODEL, getAgent } from "@/lib/agents";
import { brainContext } from "@/lib/brain";
import { getTask, renderPrompt } from "@/lib/tasks";
import { getWorkflow } from "@/lib/workflows";
import { addUsage, emptyUsage, overTokenLimit, recordUsage } from "@/lib/usage";

export const maxDuration = 60;

const anthropic = new Anthropic();

const Body = z.object({
  projectId: z.string().uuid(),
  taskId: z.string(),
  inputs: z.record(z.string(), z.string().max(2000)),
  workflowRunId: z.string().uuid().optional(),
  step: z.number().int().min(0).max(20).optional(),
}).refine((b) => (b.workflowRunId === undefined) === (b.step === undefined), { message: "Flujo incompleto" });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return Response.json({ error: "Solicitud inválida" }, { status: 400 });
  const { projectId, taskId, inputs, workflowRunId, step } = parsed.data;

  const task = getTask(taskId);
  const agent = task && getAgent(task.agent);
  if (!task || !agent) return Response.json({ error: "Tarea desconocida" }, { status: 404 });

  // Solo se aceptan los campos de la tarea, y los obligatorios deben venir completos
  const clean: Record<string, string> = {};
  for (const f of task.fields) {
    const v = (inputs[f.key] ?? "").trim();
    if (!v && !f.optional) return Response.json({ error: `Falta completar: ${f.label}` }, { status: 400 });
    if (f.type === "select" && v && !f.options?.includes(v)) return Response.json({ error: `Valor inválido en: ${f.label}` }, { status: 400 });
    clean[f.key] = v;
  }

  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return Response.json({ error: "No autenticado" }, { status: 401 });
  const { data: project } = await db.from("projects").select("id").eq("id", projectId).maybeSingle();
  if (!project) return Response.json({ error: "Proyecto no encontrado" }, { status: 404 });
  if (await overTokenLimit(db, user.id)) return Response.json({ error: "Alcanzaste el límite mensual de tu plan" }, { status: 402 });

  // Si es un paso de un flujo: debe ser el paso que corresponde, y se usan los resultados anteriores como contexto
  let previous = "";
  if (workflowRunId !== undefined && step !== undefined) {
    const { data: wr } = await db.from("workflow_runs").select("workflow_id")
      .eq("id", workflowRunId).eq("project_id", projectId).maybeSingle();
    const wf = wr && getWorkflow(wr.workflow_id);
    if (!wf || wf.steps[step]?.taskId !== taskId) return Response.json({ error: "Paso de flujo inválido" }, { status: 400 });
    const { data: prev } = await db.from("task_runs").select("task_id, step, output")
      .eq("workflow_run_id", workflowRunId).lt("step", step).order("created_at");
    const latest = new Map<number, { task_id: string; output: string }>();
    for (const r of prev ?? []) latest.set(r.step as number, r); // si un paso se repitió, queda el último
    previous = [...latest.entries()].sort((a, b) => a[0] - b[0])
      .map(([, r]) => `### ${getTask(r.task_id)?.name ?? r.task_id}\n${r.output.slice(0, 5000)}`).join("\n\n");
  }

  const model = task.model ?? agent.model ?? DEFAULT_MODEL;
  const system = `${agent.system}\n\n${await brainContext(db, projectId)}\n\nEntrega directamente el resultado final en Markdown, sin preámbulos ni preguntas. Si falta información, haz supuestos razonables y márcalos.`;
  const encoder = new TextEncoder();

  const body = new ReadableStream({
    async start(controller) {
      let text = "";
      const usage = emptyUsage();
      try {
        const stream = anthropic.messages.stream({
          model, max_tokens: 8000,
          cache_control: { type: "ephemeral" },
          output_config: { effort: "low" },
          system,
          messages: [{ role: "user", content: previous
            ? `${renderPrompt(task, clean)}\n\nRESULTADOS DE LOS PASOS ANTERIORES DE ESTE FLUJO (úsalos como base y mantén coherencia con ellos):\n${previous}`
            : renderPrompt(task, clean) }],
        });
        for await (const ev of stream) {
          if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
            text += ev.delta.text;
            controller.enqueue(encoder.encode(ev.delta.text));
          }
        }
        const final = await stream.finalMessage();
        addUsage(usage, final.usage);
        if (final.stop_reason === "max_tokens") {
          const note = "\n\n[El resultado se cortó por longitud. Vuelve a generar o pide menos variantes.]";
          text += note;
          controller.enqueue(encoder.encode(note));
        }
        await db.from("task_runs").insert({ project_id: projectId, task_id: taskId, inputs: clean, output: text,
          ...(workflowRunId !== undefined && { workflow_run_id: workflowRunId, step }) });
        await recordUsage(db, { userId: user.id, projectId, model, usage });
      } catch {
        controller.enqueue(encoder.encode("\n\n[Error al generar el resultado]"));
      } finally { controller.close(); }
    },
  });
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
