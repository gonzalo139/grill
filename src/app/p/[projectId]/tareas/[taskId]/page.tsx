import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { getTask } from "@/lib/tasks";
import { ProjectNav } from "@/components/project-nav";
import { TaskRunner } from "./runner";
import { TaskHelp } from "./help";

export default async function TaskPage({ params }: { params: Promise<{ projectId: string; taskId: string }> }) {
  const { projectId, taskId } = await params;
  const task = getTask(taskId);
  if (!task) notFound();
  const db = await supabaseServer();
  const { data: project } = await db.from("projects").select("id, name").eq("id", projectId).maybeSingle();
  if (!project) notFound();
  const { data: runs } = await db.from("task_runs").select("id, inputs, output, created_at, favorite, edited_at")
    .eq("project_id", projectId).eq("task_id", taskId).order("created_at", { ascending: false }).limit(5);

  return (
    <div>
      <ProjectNav projectId={projectId} name={project.name} active="tareas" />
      <main className="page">
        <Link href={`/p/${projectId}/tareas`} className="muted hover:text-brand-600">← Tareas</Link>
        <div>
          <h1 className="h1">{task.name}</h1>
          <p className="muted mt-1">{task.description}</p>
        </div>
        <TaskHelp projectId={projectId} taskId={task.id} />
        <TaskRunner projectId={projectId} taskId={task.id} taskName={task.name} fields={task.fields}
          pastRuns={(runs ?? []).map((r) => ({ id: r.id, output: r.output, createdAt: r.created_at, favorite: r.favorite, edited: !!r.edited_at }))} />
      </main>
    </div>
  );
}
