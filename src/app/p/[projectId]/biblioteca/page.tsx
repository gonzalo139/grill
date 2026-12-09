import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { AGENTS } from "@/lib/agents";
import { TASKS, getTask } from "@/lib/tasks";
import { MISSIONS } from "@/lib/missions/templates";
import { ProjectNav } from "@/components/project-nav";
import { Avatar } from "@/components/avatar";
import { ResultCard } from "@/components/result-card";
import { getProvider } from "@/lib/mcp/providers";

// Los resultados del Estudio se guardan con task_id "mcp-<servicio>"
const runName = (taskId: string) => {
  const t = getTask(taskId);
  if (t) return t.name;
  if (taskId.startsWith("mision-")) return `Misión · ${MISSIONS.find((m) => m.id === taskId.slice(7))?.name ?? taskId.slice(7)}`;
  if (!taskId.startsWith("mcp-")) return taskId;
  const p = getProvider(taskId.slice(4));
  return `Estudio · ${p?.name ?? taskId.slice(4)}`;
};

const LIMIT = 60;

export default async function Biblioteca({ params, searchParams }: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ q?: string; agent?: string; fav?: string }>;
}) {
  const { projectId } = await params;
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const agent = AGENTS.some((a) => a.id === sp.agent) ? sp.agent : undefined;
  const fav = sp.fav === "1";

  const db = await supabaseServer();
  const { data: project } = await db.from("projects").select("id, name").eq("id", projectId).maybeSingle();
  if (!project) notFound();

  let query = db.from("task_runs").select("id, task_id, output, created_at, favorite, edited_at, workflow_run_id")
    .eq("project_id", projectId).order("created_at", { ascending: false }).limit(LIMIT);
  if (q) query = query.ilike("output", `%${q.replace(/[%_\\]/g, "\\$&")}%`);
  if (fav) query = query.eq("favorite", true);
  if (agent) query = query.in("task_id", TASKS.filter((t) => t.agent === agent).map((t) => t.id));
  const { data: runs } = await query;

  const agentOf = (taskId: string) => AGENTS.find((a) => a.id === getTask(taskId)?.agent);
  const filtered = !!(q || agent || fav);

  return (
    <div>
      <ProjectNav projectId={projectId} name={project.name} active="biblioteca" />
      <main className="page max-w-4xl">
        <div>
          <h1 className="h1">Biblioteca</h1>
          <p className="muted mt-1">Todo lo que generó tu equipo en este proyecto. Buscá, marcá favoritos, editá y descargá.</p>
        </div>

        <form className="card flex flex-wrap items-end gap-3 p-4">
          <label className="min-w-48 flex-1">
            <span className="label">Buscar</span>
            <input name="q" defaultValue={q} placeholder="Una palabra del resultado…" className="input mt-1" />
          </label>
          <label>
            <span className="label">Agente</span>
            <select name="agent" defaultValue={agent ?? ""} className="input mt-1">
              <option value="">Todos</option>
              {AGENTS.filter((a) => TASKS.some((t) => t.agent === a.id)).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 pb-2 text-sm">
            <input type="checkbox" name="fav" value="1" defaultChecked={fav} /> Solo favoritos
          </label>
          <button className="btn-primary">Filtrar</button>
          {filtered && <Link href={`/p/${projectId}/biblioteca`} className="btn-secondary pb-0">Limpiar</Link>}
        </form>

        {!runs?.length && (
          <p className="muted text-center">
            {filtered ? "No hay resultados con esos filtros." : "Todavía no generaste nada."}{" "}
            {!filtered && <Link href={`/p/${projectId}/tareas`} className="font-medium text-brand-600 underline">Probá una tarea</Link>}
          </p>
        )}
        <ul className="space-y-3">
          {runs?.map((r) => {
            const t = getTask(r.task_id); const a = agentOf(r.task_id);
            return (
              <li key={r.id}>
                <details className="card p-4">
                  <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1">
                    {a && <Avatar id={a.id} name={a.name} size={24} />}
                    <span className="font-semibold">{runName(r.task_id)}</span>
                    {r.favorite && <span aria-label="Favorito" className="text-amber-500">★</span>}
                    {r.workflow_run_id && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs text-brand-700">Flujo</span>}
                    <span className="ml-auto text-xs text-stone-500">{new Date(r.created_at).toLocaleString("es-AR")}</span>
                    <span className="line-clamp-2 w-full text-sm text-stone-500">{r.output.replace(/[#*>`|_-]+/g, " ").replace(/\s+/g, " ").slice(0, 220)}</span>
                  </summary>
                  <div className="mt-4 border-t border-stone-100 pt-4">
                    <ResultCard projectId={projectId} runId={r.id} text={r.output} title={runName(r.task_id)}
                      favorite={r.favorite} edited={!!r.edited_at} showFavorite />
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
        {runs?.length === LIMIT && <p className="muted text-center">Se muestran los {LIMIT} más recientes. Usá el buscador para afinar.</p>}
      </main>
    </div>
  );
}
