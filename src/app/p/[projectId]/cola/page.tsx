import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { TASKS } from "@/lib/tasks";
import { FORMATS, NETWORKS, STATUSES, TZ, fmtWhen, toLocalInput } from "@/lib/cola";
import { ProjectNav } from "@/components/project-nav";
import { ConfirmButton } from "@/components/confirm-button";
import { addItem, importRun, prepareItem, removeItem, saveItem, setStatus } from "./actions";

const MSG: Record<string, string> = {
  titulo: "Poné un título para la pieza.",
  limite: "Alcanzaste el límite mensual de tu plan: Noa queda en pausa. Podés seguir editando a mano.",
  ia: "Noa no pudo completar el pedido. Probá de nuevo.",
  resultado: "No se encontró ese resultado.",
};
const IMPORTABLE = ["calendario-editorial", "ideas-reels", "carrusel-instagram", "plan-contenidos", "ideas-contenido"];
const label = (list: readonly { id: string; label: string }[], id: string) => list.find((x) => x.id === id)?.label ?? id;
const NEXT: Record<string, { to: string; text: string }[]> = {
  borrador: [{ to: "lista", text: "Marcar lista" }],
  lista: [{ to: "aprobada", text: "Aprobar" }, { to: "borrador", text: "Volver a borrador" }],
  aprobada: [{ to: "publicada", text: "Ya la publiqué" }, { to: "lista", text: "Quitar aprobación" }],
  publicada: [{ to: "aprobada", text: "Reabrir" }],
};

export default async function Cola({ params, searchParams }: { params: Promise<{ projectId: string }>; searchParams: Promise<{ e?: string; ok?: string; m?: string }> }) {
  const { projectId } = await params;
  const sp = await searchParams;
  const db = await supabaseServer();
  const { data: project } = await db.from("projects").select("id, name").eq("id", projectId).maybeSingle();
  if (!project) notFound();
  const [{ data: items }, { data: creatives }, { data: runs }] = await Promise.all([
    db.from("content_items").select("*").eq("project_id", projectId).order("scheduled_at", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false }).limit(300),
    db.from("creatives").select("id, kind, prompt, path").eq("project_id", projectId).order("created_at", { ascending: false }).limit(40),
    db.from("task_runs").select("id, task_id, created_at").eq("project_id", projectId).in("task_id", IMPORTABLE).order("created_at", { ascending: false }).limit(15),
  ]);
  const { data: signed } = creatives?.length ? await db.storage.from("creativos").createSignedUrls(creatives.map((c) => c.path), 3600) : { data: [] };
  const kindOf = new Map((creatives ?? []).map((c) => [c.id, c.kind]));
  const urlOf = new Map((creatives ?? []).map((c) => [c.id, (signed ?? []).find((s) => s.path === c.path)?.signedUrl ?? ""]));
  const now = Date.now();
  const due = (items ?? []).filter((i) => i.status === "aprobada" && i.scheduled_at && new Date(i.scheduled_at).getTime() <= now);
  // Calendario mensual (hora de Argentina)
  const today = new Date(now - 3 * 3600_000);
  const ym = /^d{4}-(0[1-9]|1[0-2])$/.test(sp.m ?? "") ? sp.m! : today.toISOString().slice(0, 7);
  const [cy, cm] = ym.split("-").map(Number);
  const first = new Date(Date.UTC(cy, cm - 1, 1)), daysIn = new Date(Date.UTC(cy, cm, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7; // semana desde el lunes
  const shift = (d: number) => { const x = new Date(Date.UTC(cy, cm - 1 + d, 1)); return x.toISOString().slice(0, 7); };
  const byDay = new Map<string, typeof items>();
  for (const i of items ?? []) if (i.scheduled_at) { const k = new Date(new Date(i.scheduled_at).getTime() - 3 * 3600_000).toISOString().slice(0, 10); byDay.set(k, [...(byDay.get(k) ?? []), i]); }
  const todayKey = today.toISOString().slice(0, 10);
  const chip: Record<string, string> = { borrador: "bg-stone-100 text-stone-700", lista: "bg-sky-100 text-sky-800", aprobada: "bg-brand-100 text-brand-800", publicada: "bg-green-100 text-green-800" };
  const taskName = (id: string) => TASKS.find((t) => t.id === id)?.name ?? id;

  return (
    <div>
      <ProjectNav projectId={projectId} name={project.name} active="cola" />
      <main className="page max-w-4xl">
        <div>
          <h1 className="h1">Cola de contenido</h1>
          <p className="muted mt-1">Ideas, piezas y fechas en un solo lugar. Noa, la community manager, deja cada pieza lista; vos aprobás y la publicás. Brío no publica solo ni sin tu aprobación. Las fechas son en hora de Argentina.</p>
        </div>
        {sp.e && MSG[sp.e] && <p role="alert" className="alert-error">{MSG[sp.e]}</p>}
        {sp.ok && <p role="status" className="alert-info">Noa agregó {sp.ok} borradores. Revisalos abajo.</p>}
        {!!due.length && (
          <section role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4">
            <h2 className="font-semibold text-amber-900">Para publicar ahora ({due.length})</h2>
            <ul className="mt-1 list-disc pl-5 text-sm text-amber-900">{due.map((i) => <li key={i.id}>{i.title} · {label(NETWORKS, i.network)} · estaba para {fmtWhen(i.scheduled_at)}</li>)}</ul>
            <p className="mt-1 text-sm text-amber-900">Abrí cada pieza, copiá el texto, descargá la imagen y publicala; después tocá “Ya la publiqué”.</p>
          </section>
        )}

        <div className="grid gap-3 md:grid-cols-2">
          <details className="card p-4" open={!items?.length}>
            <summary className="cursor-pointer font-semibold">Agregar una pieza</summary>
            <form action={addItem} className="mt-3 space-y-2">
              <input type="hidden" name="projectId" value={projectId} />
              <label className="block"><span className="label">Título o idea</span><input name="title" required maxLength={120} className="input mt-1" placeholder="Ej.: 3 errores al elegir un seguro" /></label>
              <div className="flex gap-2">
                <label className="flex-1"><span className="label">Red</span><select name="network" className="input mt-1">{NETWORKS.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}</select></label>
                <label className="flex-1"><span className="label">Formato</span><select name="format" className="input mt-1">{FORMATS.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}</select></label>
              </div>
              <label className="block"><span className="label">Texto (opcional)</span><textarea name="caption" rows={3} maxLength={3000} className="input mt-1" /></label>
              <button className="btn-primary btn-sm">Agregar</button>
            </form>
          </details>
          <details className="card p-4" open={!items?.length && !!runs?.length}>
            <summary className="cursor-pointer font-semibold">Armar la cola desde un resultado</summary>
            {runs?.length ? (
              <form action={importRun} className="mt-3 space-y-2">
                <input type="hidden" name="projectId" value={projectId} />
                <p className="muted">Noa lee un calendario, ideas de reels o un carrusel que ya generaste y crea un borrador por cada idea.</p>
                <select name="runId" className="input">{runs.map((r) => <option key={r.id} value={r.id}>{taskName(r.task_id)} · {new Date(r.created_at).toLocaleDateString("es-AR", { timeZone: "America/Argentina/Buenos_Aires" })}</option>)}</select>
                <button className="btn-secondary btn-sm">Crear borradores</button>
              </form>
            ) : <p className="muted mt-3">Todavía no generaste calendarios ni ideas de reels. Hacelo desde Tareas o el flujo “Contenido del mes” y volvé acá.</p>}
          </details>
        </div>

        <section className="space-y-2" aria-labelledby="h-cal">
          <div className="flex items-center justify-between">
            <h2 id="h-cal" className="text-lg font-semibold capitalize">{first.toLocaleDateString("es-AR", { month: "long", year: "numeric", timeZone: "UTC" })}</h2>
            <nav aria-label="Mes" className="flex gap-1">
              <a href={`?m=${shift(-1)}`} className="btn-secondary btn-sm">← Anterior</a>
              <a href="?" className="btn-secondary btn-sm">Hoy</a>
              <a href={`?m=${shift(1)}`} className="btn-secondary btn-sm">Siguiente →</a>
            </nav>
          </div>
          <div className="overflow-x-auto"><div className="grid min-w-[640px] grid-cols-7 gap-px rounded-xl border border-stone-200 bg-stone-200 text-xs">
            {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => <div key={d} className="bg-stone-50 p-1.5 text-center font-medium text-stone-500">{d}</div>)}
            {Array.from({ length: lead }, (_, k) => <div key={"b" + k} className="min-h-20 bg-stone-50" />)}
            {Array.from({ length: daysIn }, (_, k) => {
              const key = `${ym}-${String(k + 1).padStart(2, "0")}`, day = byDay.get(key) ?? [];
              return (
                <div key={key} className={`min-h-20 space-y-1 bg-white p-1.5 ${key === todayKey ? "ring-2 ring-inset ring-brand-400" : ""}`}>
                  <span className={key === todayKey ? "font-bold text-brand-700" : "text-stone-500"}>{k + 1}</span>
                  {day.map((i) => <a key={i.id} href={`#i-${i.id}`} title={`${i.title} · ${label(STATUSES, i.status)}`} className={`block truncate rounded px-1 py-0.5 ${chip[i.status]}`}>{new Date(i.scheduled_at!).toLocaleTimeString("es-AR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" })} {i.title}</a>)}
                </div>
              );
            })}
          </div></div>
          <p className="muted">Gris: borrador · Celeste: lista · Violeta: aprobada · Verde: publicada. Solo aparecen las piezas con fecha.</p>
        </section>

        {STATUSES.map((s) => {
          const list = (items ?? []).filter((i) => i.status === s.id);
          return (
            <section key={s.id} className="space-y-2" aria-labelledby={`h-${s.id}`}>
              <h2 id={`h-${s.id}`} className="text-lg font-semibold">{s.label} <span className="text-sm font-normal text-stone-500">({list.length}) · {s.hint}</span></h2>
              {!list.length && <p className="muted">Nada por acá.</p>}
              <ul className="space-y-2">
                {list.map((i) => {
                  const overdue = i.status === "aprobada" && i.scheduled_at && new Date(i.scheduled_at).getTime() <= now;
                  const img = i.creative_id ? urlOf.get(i.creative_id) : "";
                  return (
                    <li key={i.id} id={`i-${i.id}`} className="card scroll-mt-20 p-3">
                      <details>
                        <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1">
                          {img && (kindOf.get(i.creative_id!) === "video" ? <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded bg-stone-800 text-white">▶</span> : <img src={img} alt="" className="h-10 w-10 rounded object-cover" />)}
                          <span className="font-medium">{i.title}</span>
                          <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-600">{label(NETWORKS, i.network)} · {label(FORMATS, i.format)}</span>
                          <span className={`ml-auto text-xs ${overdue ? "font-semibold text-amber-700" : "text-stone-500"}`}>{i.status === "publicada" ? `Publicada ${fmtWhen(i.published_at)}` : fmtWhen(i.scheduled_at)}</span>
                        </summary>
                        <form action={saveItem} className="mt-3 space-y-2">
                          <input type="hidden" name="projectId" value={projectId} /><input type="hidden" name="id" value={i.id} />
                          <label className="block"><span className="label">Título</span><input name="title" defaultValue={i.title} maxLength={120} className="input mt-1" /></label>
                          <div className="flex flex-wrap gap-2">
                            <label className="flex-1"><span className="label">Red</span><select name="network" defaultValue={i.network} className="input mt-1">{NETWORKS.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}</select></label>
                            <label className="flex-1"><span className="label">Formato</span><select name="format" defaultValue={i.format} className="input mt-1">{FORMATS.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}</select></label>
                            <label className="flex-1"><span className="label">Fecha y hora</span><input type="datetime-local" name="scheduled" defaultValue={toLocalInput(i.scheduled_at)} className="input mt-1" /></label>
                          </div>
                          <label className="block"><span className="label">Texto de la publicación</span><textarea name="caption" defaultValue={i.caption} rows={6} maxLength={3000} className="input mt-1" /></label>
                          <label className="block"><span className="label">Hashtags</span><input name="hashtags" defaultValue={i.hashtags} maxLength={500} className="input mt-1" /></label>
                          <label className="block"><span className="label">Notas (guion, mejor horario, qué falta)</span><textarea name="notes" defaultValue={i.notes} rows={3} maxLength={1500} className="input mt-1" /></label>
                          <label className="block"><span className="label">Imagen o video de Estudio</span>
                            <select name="creative_id" defaultValue={i.creative_id ?? ""} className="input mt-1"><option value="">Sin imagen</option>{creatives?.map((c) => <option key={c.id} value={c.id}>{c.kind === "video" ? "▶ " : ""}{c.prompt.slice(0, 70)}</option>)}</select></label>
                          {img && <a href={img} download className="inline-block text-sm font-medium text-brand-700 underline">Descargar {kindOf.get(i.creative_id!) === "video" ? "el video" : "la imagen"}</a>}
                          <div><button className="btn-secondary btn-sm">Guardar cambios</button></div>
                        </form>
                        <div className="mt-3 flex flex-wrap gap-2 border-t border-stone-100 pt-3">
                          {(i.status === "borrador" || i.status === "lista") && (
                            <form action={prepareItem}><input type="hidden" name="projectId" value={projectId} /><input type="hidden" name="id" value={i.id} />
                              <button className="btn-primary btn-sm">{i.status === "lista" ? "Que Noa lo rehaga" : "Que Noa lo deje listo"}</button></form>
                          )}
                          {NEXT[i.status].map((n) => (
                            <form key={n.to} action={setStatus}><input type="hidden" name="projectId" value={projectId} /><input type="hidden" name="id" value={i.id} /><input type="hidden" name="status" value={n.to} />
                              <button className="btn-secondary btn-sm">{n.text}</button></form>
                          ))}
                          <form action={removeItem} className="ml-auto"><input type="hidden" name="projectId" value={projectId} /><input type="hidden" name="id" value={i.id} />
                            <ConfirmButton message="¿Borrar esta pieza? No se puede deshacer." className="btn-danger btn-sm">Borrar</ConfirmButton></form>
                        </div>
                      </details>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </main>
    </div>
  );
}
