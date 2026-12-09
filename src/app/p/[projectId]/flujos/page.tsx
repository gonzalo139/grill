import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { getTask } from "@/lib/tasks";
import { WORKFLOWS, getWorkflow } from "@/lib/workflows";
import { ProjectNav } from "@/components/project-nav";
import { StartFlow } from "./start";

export default async function Flujos({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const db = await supabaseServer();
  const { data: project } = await db.from("projects").select("id, name").eq("id", projectId).maybeSingle();
  if (!project) notFound();
  const { data: runs } = await db.from("workflow_runs").select("id, workflow_id, created_at")
    .eq("project_id", projectId).order("created_at", { ascending: false }).limit(10);

  return (
    <div>
      <ProjectNav projectId={projectId} name={project.name} active="flujos" />
      <main className="page">
        <div>
          <h1 className="h1">Flujos de trabajo</h1>
          <p className="muted mt-1">Varias tareas encadenadas: cada paso usa los resultados del anterior. Vos revisás cada paso antes de seguir.</p>
        </div>
        <ul className="space-y-3">
          {WORKFLOWS.map((w) => (
            <li key={w.id} className="card space-y-3 p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="block text-lg font-semibold">{w.name}</span>
                  <span className="mt-0.5 block text-sm text-stone-500">{w.description}</span>
                </div>
                <StartFlow projectId={projectId} workflowId={w.id} />
              </div>
              <ol className="list-decimal space-y-0.5 pl-5 text-sm text-stone-700">
                {w.steps.map((s) => <li key={s.taskId}>{getTask(s.taskId)?.name} <span className="text-stone-400">— {s.why}</span></li>)}
              </ol>
            </li>
          ))}
        </ul>
        {(runs ?? []).length > 0 && (
          <section className="space-y-2">
            <h2 className="text-sm font-semibold text-stone-800">Flujos en curso o terminados</h2>
            <ul className="space-y-1 text-sm">
              {runs!.map((r) => (
                <li key={r.id}>
                  <Link href={`/p/${projectId}/flujos/${r.workflow_id}?run=${r.id}`} className="font-medium text-brand-600 hover:underline">
                    {getWorkflow(r.workflow_id)?.name ?? r.workflow_id}
                  </Link>
                  <span className="text-stone-500"> · {new Date(r.created_at).toLocaleString("es")}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}
