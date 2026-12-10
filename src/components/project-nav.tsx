import Link from "next/link";
import { Logo } from "@/components/avatar";
import { supabaseServer } from "@/lib/supabase/server";
import { monthUsage } from "@/lib/usage";
import { AlertsNotice } from "@/components/alerts-notice";
import { ApprovalsNotice } from "@/components/approvals-notice";

/** Aviso cuando el cupo mensual de IA está por agotarse (80 %) o agotado. No bloquea nada. */
async function QuotaNotice() {
  try {
    const db = await supabaseServer();
    const { data: { user } } = await db.auth.getUser();
    if (!user) return null;
    const u = await monthUsage(db, user.id);
    const pct = Math.round((u.costUsd / u.budgetUsd) * 100);
    if (pct < 80) return null;
    const over = pct >= 100;
    return (
      <p role={over ? "alert" : "status"} className={`px-4 py-2 text-center text-sm ${over ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-900"}`}>
        {over ? "Llegaste al límite de IA de este mes: el equipo queda en pausa hasta que se reinicie." : `Usaste el ${pct}% del cupo de IA de este mes.`}{" "}
        <Link href="/plan" className="font-medium underline">Ver mi plan</Link>
      </p>
    );
  } catch { return null; }
}

const LINKS = [
  { key: "chat", label: "Chat", href: (id: string) => `/p/${id}` },
  { key: "tareas", label: "Tareas", href: (id: string) => `/p/${id}/tareas` },
  { key: "flujos", label: "Flujos", href: (id: string) => `/p/${id}/flujos` },
  { key: "misiones", label: "Misiones", href: (id: string) => `/p/${id}/misiones` },
  { key: "cola", label: "Cola", href: (id: string) => `/p/${id}/cola` },
  { key: "estudio", label: "Estudio", href: (id: string) => `/p/${id}/estudio` },
  { key: "panel", label: "Panel", href: (id: string) => `/p/${id}/panel` },
  { key: "biblioteca", label: "Biblioteca", href: (id: string) => `/p/${id}/biblioteca` },
  { key: "cerebro", label: "Cerebro", href: (id: string) => `/p/${id}/brain` },
  { key: "equipo", label: "Equipo", href: (id: string) => `/p/${id}/equipo` },
] as const;

export async function ProjectNav({ projectId, name, active }: { projectId: string; name: string; active: "chat" | "tareas" | "flujos" | "misiones" | "cola" | "estudio" | "panel" | "biblioteca" | "cerebro" | "equipo" }) {
  return (
    <>
    <header className="sticky top-0 z-10 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-stone-200 bg-white/90 px-4 py-2.5 backdrop-blur">
      <Link href="/projects" className="flex items-center gap-2" aria-label="Volver a tus proyectos">
        <Logo size={26} />
      </Link>
      <span className="text-stone-300">/</span>
      <span className="max-w-[40vw] truncate text-sm font-semibold text-stone-900">{name}</span>
      <nav className="ml-auto flex max-w-full gap-1 overflow-x-auto text-sm">
        {LINKS.map((l) => (
          <Link key={l.key} href={l.href(projectId)} aria-current={active === l.key ? "page" : undefined}
            className={`rounded-lg px-3 py-1.5 font-medium transition-colors ${active === l.key ? "bg-brand-50 text-brand-700" : "text-stone-600 hover:bg-stone-100"}`}>
            {l.label}
          </Link>
        ))}
        <Link href="/plan" className="rounded-lg px-3 py-1.5 font-medium text-stone-500 transition-colors hover:bg-stone-100">Mi plan</Link>
      </nav>
    </header>
    <QuotaNotice />
    {(active === "chat" || active === "misiones") && <AlertsNotice projectId={projectId} />}
    {(active === "chat" || active === "misiones") && <ApprovalsNotice projectId={projectId} />}
    </>
  );
}
