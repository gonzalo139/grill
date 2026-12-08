import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { AGENTS } from "@/lib/agents";
import { TASKS } from "@/lib/tasks";
import { ProjectNav } from "@/components/project-nav";

export default async function Tareas({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const db = await supabaseServer();
  const { data: project } = await db.from("projects").select("id, name").eq("id", projectId).maybeSingle();
  if (!project) notFound();
  return (
    <div>
      <ProjectNav projectId={projectId} name={project.name} active="tareas" />
      <main className="mx-auto max-w-3xl space-y-4 p-4">
        <div>
          <h1 className="text-2xl font-bold">Tareas inteligentes</h1>
          <p className="text-sm text-gray-500">Completa unos pocos datos y el agente genera el entregable usando el Cerebro de tu proyecto.</p>
        </div>
        {AGENTS.filter((a) => TASKS.some((t) => t.agent === a.id)).map((a) => (
          <section key={a.id} className="space-y-2">
            <h2 className="text-sm font-semibold text-gray-700">{a.name} · {a.role}</h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {TASKS.filter((t) => t.agent === a.id).map((t) => (
                <li key={t.id}>
                  <Link href={`/p/${projectId}/tareas/${t.id}`} className="block h-full rounded border p-4 hover:bg-gray-50">
                    <span className="block font-medium">{t.name}</span>
                    <span className="block text-sm text-gray-600">{t.description}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>
    </div>
  );
}
