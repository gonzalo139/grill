import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { adminConfigured } from "@/lib/supabase/admin";
import { getAgent } from "@/lib/agents";
import { MISSIONS } from "@/lib/missions/templates";
import { ProjectNav } from "@/components/project-nav";
import { Avatar } from "@/components/avatar";
import { MissionRunner } from "./runner";
import { setSchedule } from "./actions";

export const maxDuration = 60;
const DAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const MSG: Record<string, string> = {
  dueno: "Solo quien creó el proyecto puede programar misiones.",
  config: "La programación automática todavía no está habilitada en este servidor.",
  plan: "Las misiones programadas están disponibles en los planes pagos.",
  diaria: "Esa misión no se puede programar todos los días.",
};
const STATUS: Record<string, { t: string; c: string }> = {
  running: { t: "En marcha", c: "bg-amber-100 text-amber-800" }, done: { t: "Terminada", c: "bg-green-100 text-green-800" }, error: { t: "Con error", c: "bg-red-100 text-red-800" },
};

export default async function Misiones({ params, searchParams }: { params: Promise<{ projectId: string }>; searchParams: Promise<{ e?: string }> }) {
  const { projectId } = await params;
  const sp = await searchParams;
  const db = await supabaseServer();
  const { data: project } = await db.from("projects").select("id, name, owner_id").eq("id", projectId).maybeSingle();
  if (!project) notFound();
  const { data: { user } } = await db.auth.getUser();
  const isOwner = project.owner_id === user!.id;
  const [{ data: runs }, { data: schedules }] = await Promise.all([
    db.from("mission_runs").select("id, template, source, status, drafts, cost_usd, created_at, error").eq("project_id", projectId).order("created_at", { ascending: false }).limit(15),
    db.from("mission_schedules").select("template, weekday, frequency, last_run_at").eq("project_id", projectId),
  ]);
  const busy = !!runs?.some((r) => r.status === "running" && Date.now() - Date.parse(r.created_at) < 8 * 60_000);
  const canSchedule = adminConfigured();

  return (
    <div>
      <ProjectNav projectId={projectId} name={project.name} active="misiones" />
      <main className="page max-w-4xl">
        <div>
          <h1 className="h1">Misiones del equipo</h1>
          <p className="muted mt-1">Los agentes trabajan juntos sin que estés presente: se reparten el trabajo, se consultan entre ellos y te dejan un informe con lo que tenés que hacer vos. No publican ni gastan dinero: preparan y recomiendan, y vos decidís. Cada misión usa tu cupo de IA.</p>
        </div>
        {sp.e && MSG[sp.e] && <p role="alert" className="alert-error">{MSG[sp.e]}</p>}
        {busy && <p role="status" className="alert-info">Hay una misión en marcha en este proyecto. Mirá el historial en unos minutos.</p>}

        <ul className="space-y-3">
          {MISSIONS.map((m) => {
            const sch = schedules?.find((s) => s.template === m.id);
            return (
              <li key={m.id} className="card space-y-3 p-5">
                <div>
                  <h2 className="text-lg font-semibold">{m.name}</h2>
                  <p className="muted">{m.description}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-stone-500">Participan:</span>
                  {[m.lead, ...m.team.map((t) => t.agent)].filter((v, i, a) => a.indexOf(v) === i).map((id) => { const a = getAgent(id)!; return <span key={id} className="inline-flex items-center gap-1 rounded-full bg-stone-100 py-0.5 pl-0.5 pr-2"><Avatar id={a.id} name={a.name} size={20} />{a.name}</span>; })}
                </div>
                <div className="flex flex-wrap items-start justify-between gap-3 border-t border-stone-100 pt-3">
                  <MissionRunner projectId={projectId} template={m.id} disabled={busy} />
                  {m.schedulable && (
                    <form action={setSchedule} className="flex flex-wrap items-center gap-2 text-sm">
                      <input type="hidden" name="projectId" value={projectId} /><input type="hidden" name="template" value={m.id} />
                      {sch ? (
                        <>
                          <span>Se ejecuta solo <strong>{sch.frequency === "daily" ? "todos los días" : `los ${DAYS[sch.weekday].toLowerCase()}s`}</strong>{sch.last_run_at && <> · última vez {new Date(sch.last_run_at).toLocaleDateString("es-AR")}</>}</span>
                          {isOwner && <button name="on" value="0" className="btn-secondary btn-sm">Dejar de programar</button>}
                        </>
                      ) : isOwner ? (
                        <>
                          <label className="flex items-center gap-1"><span className="text-stone-500">Programar</span>
                            <select name="weekday" defaultValue={m.daily ? "daily" : "1"} className="input !w-auto !py-1">{m.daily && <option value="daily">todos los días</option>}{DAYS.map((d, i) => <option key={d} value={i}>cada {d.toLowerCase()}</option>)}</select></label>
                          <button name="on" value="1" className="btn-secondary btn-sm" disabled={!canSchedule}>Programar</button>
                        </>
                      ) : <span className="text-stone-500">Sin programar</span>}
                    </form>
                  )}
                </div>
                {m.schedulable && !canSchedule && isOwner && <p className="muted">La programación automática requiere configuración del servidor (todavía no está habilitada).</p>}
              </li>
            );
          })}
        </ul>

        <section className="space-y-2" aria-labelledby="h-hist">
          <h2 id="h-hist" className="text-lg font-semibold">Historial</h2>
          {!runs?.length && <p className="muted">Todavía no se ejecutó ninguna misión.</p>}
          <ul className="space-y-2">
            {runs?.map((r) => (
              <li key={r.id}>
                <Link href={`/p/${projectId}/misiones/${r.id}`} className="card flex flex-wrap items-center gap-x-3 gap-y-1 p-3 transition hover:bg-stone-50">
                  <span className="font-medium">{MISSIONS.find((m) => m.id === r.template)?.name ?? r.template}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS[r.status].c}`}>{STATUS[r.status].t}</span>
                  {r.source === "auto" && <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs text-sky-800">Programada</span>}
                  {r.drafts > 0 && <span className="text-xs text-stone-500">{r.drafts} borradores</span>}
                  <span className="ml-auto text-xs text-stone-500">{new Date(r.created_at).toLocaleString("es-AR")}</span>
                  {r.status === "error" && r.error && <span className="w-full text-xs text-red-700">{r.error}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
