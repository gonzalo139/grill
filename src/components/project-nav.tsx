import Link from "next/link";

const LINKS = [
  { key: "chat", label: "Chat", href: (id: string) => `/p/${id}` },
  { key: "tareas", label: "Tareas", href: (id: string) => `/p/${id}/tareas` },
  { key: "flujos", label: "Flujos", href: (id: string) => `/p/${id}/flujos` },
  { key: "cerebro", label: "Cerebro", href: (id: string) => `/p/${id}/brain` },
] as const;

export function ProjectNav({ projectId, name, active }: { projectId: string; name: string; active: "chat" | "tareas" | "flujos" | "cerebro" }) {
  return (
    <header className="flex items-center gap-4 border-b px-4 py-3">
      <Link href="/projects" className="text-sm text-gray-500 underline">Proyectos</Link>
      <span className="font-semibold">{name}</span>
      <nav className="ml-auto flex gap-1 text-sm">
        {LINKS.map((l) => (
          <Link key={l.key} href={l.href(projectId)}
            className={`rounded px-3 py-1 ${active === l.key ? "bg-black text-white" : "hover:bg-gray-100"}`}>
            {l.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
