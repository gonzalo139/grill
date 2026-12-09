import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { AGENTS } from "@/lib/agents";
import { TASKS } from "@/lib/tasks";
import { ProjectNav } from "@/components/project-nav";
import { Avatar } from "@/components/avatar";

export default async function Tareas({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const db = await supabaseServer();
  const { data: project } = await db.from("projects").select("id, name").eq("id", projectId).maybeSingle();
  if (!project) notFound();
  return (
    <div>
      <ProjectNav projectId={projectId} name={project.name} active="tareas" />
      <main className="page max-w-4xl">
        <div>
          <h1 className="h1">Tareas inteligentes</h1>
          <p className="muted mt-1">Completa unos pocos datos y el agente genera el entregable usando el Cerebro de tu proyecto.</p>
        </div>
        {AGENTS.filter((a) => TASKS.some((t) => t.agent === a.id)).map((a) => (
          <section key={a.id} className="space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-stone-800"><Avatar id={a.id} name={a.name} size={24} />{a.name} <span className="font-normal text-stone-500">· {a.role}</span></h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {TASKS.filter((t) => t.agent === a.id).map((t) => (
                <li key={t.id}>
                  <Link href={`/p/${projectId}/tareas/${t.id}`} className="card-link h-full">
                    <span className="block font-semibold text-stone-900">{t.name}</span>
                    <span className="mt-1 block text-sm text-stone-500">{t.description}</span>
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
