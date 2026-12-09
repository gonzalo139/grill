import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { AGENTS } from "@/lib/agents";
import { ProjectNav } from "@/components/project-nav";
import { Onboarding } from "@/components/onboarding";
import { Chat, type Msg } from "./chat";

export default async function ChatPage({ params, searchParams }: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ agent?: string; c?: string }>;
}) {
  const { projectId } = await params;
  const { agent, c } = await searchParams;
  const db = await supabaseServer();

  const { data: project } = await db.from("projects").select("id, name").eq("id", projectId).maybeSingle();
  if (!project) notFound();

  const { data: convs } = await db.from("conversations").select("id, agent, title")
    .eq("project_id", projectId).order("created_at", { ascending: false }).limit(50);
  const { data: brain } = await db.from("brain_profile").select("offer, audience, brand_voice, competitors, goals").eq("project_id", projectId).maybeSingle();
  const gaps = ["offer", "audience", "brand_voice", "competitors", "goals"].filter((k) => {
    const v = (brain as Record<string, string | null> | null)?.[k]?.trim();
    return !v || /\[[^\]]+\]/.test(v); // vacío, o plantilla con [corchetes] sin reemplazar
  }).length;
  const dayAgo = Date.now() - 24 * 3600 * 1000;
  const interviewedToday = (await db.from("conversations").select("id").eq("project_id", projectId).eq("agent", "lia")
    .gte("created_at", new Date(dayAgo).toISOString()).limit(1)).data?.length;
  const hasRun = !!(await db.from("task_runs").select("id").eq("project_id", projectId).limit(1)).data?.length;
  const hasFlow = !!(await db.from("workflow_runs").select("id").eq("project_id", projectId).limit(1)).data?.length;
  const showOnboarding = !c && agent !== "lia" && !(hasRun && hasFlow);
  const showDaily = !c && agent !== "lia" && !interviewedToday;
  const current = c ? convs?.find((x) => x.id === c) : undefined;

  let initialMessages: Msg[] = [];
  if (current) {
    const { data } = await db.from("messages").select("role, content").eq("conversation_id", current.id).order("created_at");
    initialMessages = (data ?? []) as Msg[];
  }
  // Conversaciones viejas pueden tener un agente que ya no existe: se pasa a Brío
  const known = (id?: string) => (id && AGENTS.some((a) => a.id === id) ? id : "brio");
  const agentId = known(current?.agent ?? agent);

  return (
    <div className="flex h-screen flex-col">
      <ProjectNav projectId={projectId} name={project.name} active="chat" />
      <div className="flex min-h-0 flex-1">
        <aside className="hidden w-64 shrink-0 flex-col gap-1 overflow-y-auto border-r border-stone-200 bg-white p-3 md:flex">
          <Link href={`/p/${projectId}`} className="btn-primary mb-2">+ Nueva conversación</Link>
          {convs?.map((cv) => (
            <Link key={cv.id} href={`/p/${projectId}?c=${cv.id}`}
              className={`rounded-lg px-3 py-2 text-sm transition-colors ${cv.id === current?.id ? "bg-brand-50 text-brand-900" : "hover:bg-stone-100"}`}>
              <span className="block truncate">{cv.title || "Conversación"}</span>
              <span className="text-xs text-stone-500">{AGENTS.find((a) => a.id === cv.agent)?.name ?? "Brío"}</span>
            </Link>
          ))}
          {!convs?.length && <p className="muted px-1">Todavía no hay conversaciones.</p>}
        </aside>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <details className="shrink-0 border-b border-stone-200 bg-white md:hidden">
            <summary className="cursor-pointer px-4 py-2 text-sm font-medium">
              {current ? `Conversación: ${current.title || "Sin título"}` : "Conversaciones"} ({convs?.length ?? 0})
            </summary>
            <div className="flex max-h-64 flex-col gap-1 overflow-y-auto p-2">
              <Link href={`/p/${projectId}`} className="btn-primary">+ Nueva conversación</Link>
              {convs?.map((cv) => (
                <Link key={cv.id} href={`/p/${projectId}?c=${cv.id}`}
                  className={`rounded-lg px-3 py-2 text-sm ${cv.id === current?.id ? "bg-brand-50 text-brand-900" : "hover:bg-stone-100"}`}>
                  <span className="block truncate">{cv.title || "Conversación"}</span>
                  <span className="text-xs text-stone-500">{AGENTS.find((a) => a.id === cv.agent)?.name ?? "Brío"}</span>
                </Link>
              ))}
              {!convs?.length && <p className="muted px-1">Todavía no hay conversaciones.</p>}
            </div>
          </details>
          {showOnboarding && <Onboarding projectId={projectId} brainFilled={5 - gaps} hasRun={hasRun} hasFlow={hasFlow} />}
          {showDaily && !showOnboarding && (
            <Link href={`/p/${projectId}?agent=lia`} className="alert-info m-3 mb-0 block transition-colors hover:bg-amber-100">
              <span className="font-medium">Entrevista del día:</span>{" "}
              {gaps > 0 ? `al Cerebro le faltan ${gaps} de 5 datos. ` : "tu Cerebro está completo; puedes afinarlo. "}
              <span className="underline">Responde una pregunta con Alma</span> (1 minuto).
            </Link>
          )}
        <Chat key={current?.id ?? `new-${agentId}`} projectId={projectId} agentId={agentId}
          conversationId={current?.id} initialMessages={initialMessages} />
        </div>
      </div>
    </div>
  );
}
