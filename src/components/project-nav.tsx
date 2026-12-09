import Link from "next/link";
import { Logo } from "@/components/avatar";

const LINKS = [
  { key: "chat", label: "Chat", href: (id: string) => `/p/${id}` },
  { key: "tareas", label: "Tareas", href: (id: string) => `/p/${id}/tareas` },
  { key: "flujos", label: "Flujos", href: (id: string) => `/p/${id}/flujos` },
  { key: "estudio", label: "Estudio", href: (id: string) => `/p/${id}/estudio` },
  { key: "reportes", label: "Reportes", href: (id: string) => `/p/${id}/reportes` },
  { key: "biblioteca", label: "Biblioteca", href: (id: string) => `/p/${id}/biblioteca` },
  { key: "cerebro", label: "Cerebro", href: (id: string) => `/p/${id}/brain` },
] as const;

export function ProjectNav({ projectId, name, active }: { projectId: string; name: string; active: "chat" | "tareas" | "flujos" | "estudio" | "reportes" | "biblioteca" | "cerebro" }) {
  return (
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
  );
}
