import Link from "next/link";

/** Lista de primeros pasos para un proyecto nuevo: Cerebro → primera tarea → primer flujo. */
export function Onboarding({ projectId, brainFilled, hasRun, hasFlow }: {
  projectId: string; brainFilled: number; hasRun: boolean; hasFlow: boolean;
}) {
  const steps = [
    { done: brainFilled >= 3, title: "Completá el Cerebro", text: "Contale al equipo qué vendés y a quién. Podés usar una plantilla o dejar que Alma te entreviste.", href: `/p/${projectId}/brain`, cta: "Ir al Cerebro" },
    { done: hasRun, title: "Generá tu primer resultado", text: "Empezá por \"Cliente ideal\": en 2 minutos tenés una base para todo lo demás.", href: `/p/${projectId}/tareas/cliente-ideal`, cta: "Probar la tarea" },
    { done: hasFlow, title: "Probá un flujo completo", text: "\"Lanzar una oferta\" encadena 4 tareas y te deja una oferta lista para vender.", href: `/p/${projectId}/flujos`, cta: "Ver flujos" },
  ];
  const next = steps.findIndex((s) => !s.done);
  const doneCount = steps.filter((s) => s.done).length;
  return (
    <section className="card m-3 mb-0 space-y-3 p-4" aria-label="Primeros pasos">
      <div className="flex items-baseline justify-between">
        <h2 className="font-semibold">Primeros pasos</h2>
        <span className="text-xs text-stone-500">{doneCount} de {steps.length}</span>
      </div>
      <ol className="grid gap-2 md:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.title} className={`rounded-xl border p-3 text-sm ${s.done ? "border-green-200 bg-green-50" : i === next ? "border-brand-300 bg-brand-50" : "border-stone-200"}`}>
            <p className="font-medium">{s.done ? "✓ " : `${i + 1}. `}{s.title}</p>
            <p className="mt-0.5 text-stone-600">{s.text}</p>
            {!s.done && <Link href={s.href} className={`${i === next ? "btn-primary" : "btn-secondary"} btn-sm mt-2`}>{s.cta}</Link>}
          </li>
        ))}
      </ol>
    </section>
  );
}
