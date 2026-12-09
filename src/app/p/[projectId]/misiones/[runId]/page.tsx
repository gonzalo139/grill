import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { MISSIONS } from "@/lib/missions/templates";
import { AGENTS } from "@/lib/agents";
import { ProjectNav } from "@/components/project-nav";
import { Markdown } from "@/components/markdown";
import { Avatar } from "@/components/avatar";

type Entry = { from: string; to?: string; kind: string; text: string };
const KIND: Record<string, string> = { tarea: "Encarga", consulta: "Consulta a", respuesta: "Responde a", aporte: "Entrega su aporte", informe: "Informe final", aviso: "Aviso" };

export default async function MissionRun({ params }: { params: Promise<{ projectId: string; runId: string }> }) {
  const { projectId, runId } = await params;
  const db = await supabaseServer();
  const { data: project } = await db.from("projects").select("id, name").eq("id", projectId).maybeSingle();
  const { data: run } = await db.from("mission_runs").select("*").eq("id", runId).eq("project_id", projectId).maybeSingle();
  if (!project || !run) notFound();
  const def = MISSIONS.find((m) => m.id === run.template);
  const trace = (run.trace ?? []) as Entry[];
  const agentOf = (name: string) => AGENTS.find((a) => a.name === name);

  return (
    <div>
      <ProjectNav projectId={projectId} name={project.name} active="misiones" />
      <main className="page max-w-3xl">
        <Link href={`/p/${projectId}/misiones`} className="text-sm text-brand-700 underline">← Misiones</Link>
        <div>
          <h1 className="h1">{def?.name ?? run.template}</h1>
          <p className="muted mt-1">{new Date(run.created_at).toLocaleString("es-AR")} · {run.source === "auto" ? "Programada" : "A pedido"} · Costo de IA: US$ {Number(run.cost_usd).toFixed(2)}{run.drafts > 0 && <> · <Link href={`/p/${projectId}/cola`} className="underline">{run.drafts} borradores en la cola</Link></>}</p>
        </div>
        {run.status === "running" && <p role="status" className="alert-info">El equipo está trabajando: {run.step || "…"}. Recargá en un minuto.</p>}
        {run.status === "error" && <p role="alert" className="alert-error">{run.error ?? "La misión no pudo terminar."} El consumo hasta ese punto se descontó de tu cupo.</p>}
        {run.report && <section className="card p-5"><Markdown>{run.report}</Markdown></section>}
        {trace.length > 0 && (
          <details className="card p-5">
            <summary className="cursor-pointer text-lg font-semibold">Conversación del equipo ({trace.length} mensajes)</summary>
            <p className="muted mt-1">Así trabajaron: quién le encargó qué a quién y cuándo se consultaron entre ellos.</p>
            <ol className="mt-3 space-y-3">
              {trace.filter((t) => t.kind !== "informe").map((t, i) => {
                const a = agentOf(t.from);
                return (
                  <li key={i} className="flex gap-3">
                    {a ? <Avatar id={a.id} name={a.name} size={28} /> : <span aria-hidden className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">B</span>}
                    <div className="min-w-0 text-sm">
                      <p className="font-medium">{t.from} <span className="font-normal text-stone-500">{KIND[t.kind] ?? t.kind}{t.to ? ` ${t.to}` : ""}</span></p>
                      <p className="mt-0.5 whitespace-pre-wrap text-stone-700">{t.text.length > 1500 ? t.text.slice(0, 1500) + "…" : t.text}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </details>
        )}
      </main>
    </div>
  );
}
