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
  const { data: runs } = await db.from("task_runs").select("id, inputs, output, created_at")
    .eq("project_id", projectId).eq("task_id", taskId).order("created_at", { ascending: false }).limit(5);

  return (
    <div>
      <ProjectNav projectId={projectId} name={project.name} active="tareas" />
      <main className="mx-auto max-w-3xl space-y-4 p-4">
        <Link href={`/p/${projectId}/tareas`} className="text-sm underline">← Tareas</Link>
        <div>
          <h1 className="text-2xl font-bold">{task.name}</h1>
          <p className="text-sm text-gray-500">{task.description}</p>
        </div>
        <TaskHelp projectId={projectId} taskId={task.id} />
        <TaskRunner projectId={projectId} taskId={task.id} fields={task.fields}
          pastRuns={(runs ?? []).map((r) => ({ id: r.id, output: r.output, createdAt: r.created_at }))} />
      </main>
    </div>
  );
}
