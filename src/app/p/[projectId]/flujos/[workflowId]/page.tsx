import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { getTask } from "@/lib/tasks";
import { getWorkflow } from "@/lib/workflows";
import { ProjectNav } from "@/components/project-nav";
import { ResultCard } from "@/components/result-card";
import { TaskRunner } from "../../tareas/[taskId]/runner";
import { TaskHelp } from "../../tareas/[taskId]/help";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function FlowPage({ params, searchParams }: {
  params: Promise<{ projectId: string; workflowId: string }>;
  searchParams: Promise<{ run?: string }>;
}) {
  const { projectId, workflowId } = await params;
  const { run } = await searchParams;
  const wf = getWorkflow(workflowId);
  if (!wf || !run || !UUID.test(run)) notFound();
  const db = await supabaseServer();
  const { data: project } = await db.from("projects").select("id, name").eq("id", projectId).maybeSingle();
  if (!project) notFound();
  const { data: wr } = await db.from("workflow_runs").select("id")
    .eq("id", run).eq("project_id", projectId).eq("workflow_id", workflowId).maybeSingle();
  if (!wr) notFound();

  const { data: runs } = await db.from("task_runs").select("id, step, output, created_at, edited_at")
    .eq("workflow_run_id", run).order("created_at");
  const done = new Map<number, { id: string; output: string; edited: boolean }>(); // por paso, queda el último resultado
  for (const r of runs ?? []) done.set(r.step as number, { id: r.id, output: r.output, edited: !!r.edited_at });
  let current = wf.steps.findIndex((_, i) => !done.has(i));
  const finished = current === -1;
  if (finished) current = wf.steps.length - 1;
  const task = getTask(wf.steps[current].taskId)!;

  return (
    <div>
      <ProjectNav projectId={projectId} name={project.name} active="flujos" />
      <main className="page">
        <Link href={`/p/${projectId}/flujos`} className="muted hover:text-brand-600">← Flujos</Link>
        <div>
          <h1 className="h1">{wf.name}</h1>
          <p className="muted mt-1">{finished ? "Flujo terminado." : `Paso ${current + 1} de ${wf.steps.length}`}</p>
        </div>

        <ol className="flex flex-wrap gap-2 text-xs">
          {wf.steps.map((s, i) => (
            <li key={i} className={`rounded-full px-3 py-1 font-medium ${done.has(i) ? "bg-green-100 text-green-800" : i === current && !finished ? "bg-brand-600 text-white" : "bg-stone-100 text-stone-600"}`}>
              {i + 1}. {getTask(s.taskId)?.name}
            </li>
          ))}
        </ol>

        {!finished && (
          <section className="card space-y-4 p-5">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">Paso {current + 1}: {task.name}</h2>
              <p className="muted mt-0.5">{wf.steps[current].why}. {current > 0 && "Usa los resultados de los pasos anteriores."}</p>
            </div>
            <TaskHelp projectId={projectId} taskId={task.id} />
            <TaskRunner key={current} projectId={projectId} taskId={task.id} taskName={task.name} fields={task.fields} pastRuns={[]}
              workflow={{ runId: run, step: current }} />
          </section>
        )}
        {done.size > 0 && <h2 className="pt-2 text-sm font-semibold text-stone-800">Resultados de los pasos hechos</h2>}
        {wf.steps.map((s, i) => done.has(i) && (
          <details key={i} open={i === (finished ? wf.steps.length - 1 : current - 1)} className="card p-4">
            <summary className="cursor-pointer text-sm font-medium">Paso {i + 1}: {getTask(s.taskId)?.name}</summary>
            <div className="mt-3"><ResultCard projectId={projectId} runId={done.get(i)!.id} text={done.get(i)!.output} title={getTask(s.taskId)?.name ?? "resultado"} edited={done.get(i)!.edited} /></div>
          </details>
        ))}

      </main>
    </div>
  );
}
