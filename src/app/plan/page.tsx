import Link from "next/link";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { PLANS, PLAN_NAMES } from "@/lib/plans";
import { monthUsage } from "@/lib/usage";
import { Logo } from "@/components/avatar";

const MODEL_LABEL: Record<string, string> = {
  "claude-sonnet-5-5": "Respuestas largas y de calidad (agentes, tareas)",
  "claude-haiku-5-5": "Tareas rápidas (resúmenes, mapa)",
};

export default async function PlanPage() {
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");
  const u = await monthUsage(db, user.id);
  const { count } = await db.from("projects").select("id", { count: "exact", head: true }).eq("owner_id", user.id);
  const plan = PLANS[u.plan];
  const pct = Math.min(100, Math.round((u.costUsd / u.budgetUsd) * 100));
  const over = u.costUsd >= u.budgetUsd;
  const resets = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toLocaleDateString("es-AR", { day: "numeric", month: "long" });
  const projectsMax = plan.projects === Infinity ? "ilimitados" : String(plan.projects);

  return (
    <main className="page">
      <header className="flex items-center justify-between">
        <span className="flex items-center gap-3"><Logo size={32} /><h1 className="h1">Mi plan</h1></span>
        <Link href="/projects" className="btn-secondary btn-sm">Volver a mis proyectos</Link>
      </header>

      <section className="card space-y-4 p-5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-semibold">Plan {PLAN_NAMES[u.plan]}</h2>
          <span className="muted">Se reinicia el {resets}</span>
        </div>
        <div>
          <div className="mb-1 flex justify-between text-sm">
            <span className="font-medium">Uso del mes</span>
            <span className={over ? "font-semibold text-red-600" : "text-stone-600"}>{pct}%</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-stone-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Uso del mes">
            <div className={`h-full rounded-full ${over ? "bg-red-500" : pct >= 80 ? "bg-amber-500" : "bg-brand-500"}`} style={{ width: `${pct}%` }} />
          </div>
        </div>
        {over && (
          <p role="alert" className="alert-error">
            Llegaste al límite de este mes: el equipo de IA queda en pausa hasta el {resets}. Tus proyectos, Cerebro y conversaciones siguen disponibles para leer.
          </p>
        )}
        {!over && pct >= 80 && <p className="alert-info">Te queda poco cupo este mes. Conviene dejar los pedidos largos para lo importante.</p>}
        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          <div><dt className="muted">Proyectos</dt><dd className="font-medium">{count ?? 0} de {projectsMax}</dd></div>
          <div><dt className="muted">Texto procesado</dt><dd className="font-medium">{u.tokens.toLocaleString("es-AR")} tokens</dd></div>
          <div><dt className="muted">Costo de IA del mes</dt><dd className="font-medium">US$ {u.costUsd.toFixed(2)} de {u.budgetUsd.toFixed(2)}</dd></div>
        </dl>
      </section>

      {Object.keys(u.byDay).length > 0 && (() => {
        const now = new Date(), last = now.getDate();
        const days = Array.from({ length: last }, (_, i) => {
          const k = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`;
          return { d: i + 1, v: u.byDay[k] ?? 0 };
        });
        const max = Math.max(...days.map((x) => x.v), 0.01);
        return (
          <section className="card space-y-2 p-5">
            <h2 className="text-lg font-semibold">Consumo por día</h2>
            <svg viewBox={`0 0 ${days.length * 12} 80`} className="w-full" role="img" aria-label={`Costo de IA por día este mes. Día de mayor uso: US$ ${max.toFixed(2)}`}>
              {days.map((x, i) => <rect key={x.d} x={i * 12 + 1} y={74 - (x.v / max) * 70} width="10" height={Math.max(1, (x.v / max) * 70)} rx="2" fill={x.v ? "#4f46e5" : "#e7e5e4"}><title>{`Día ${x.d}: US$ ${x.v.toFixed(2)}`}</title></rect>)}
            </svg>
            <p className="muted">Día de mayor uso: US$ {max.toFixed(2)}. Las fechas se cuentan en hora UTC.</p>
          </section>
        );
      })()}

      {Object.keys(u.byModel).length > 0 && (
        <section className="card space-y-2 p-5">
          <h2 className="text-lg font-semibold">En qué se usó</h2>
          <ul className="divide-y divide-stone-100 text-sm">
            {Object.entries(u.byModel).sort((a, b) => b[1].costUsd - a[1].costUsd).map(([m, v]) => (
              <li key={m} className="flex justify-between gap-3 py-2">
                <span>{MODEL_LABEL[m] ?? m}</span>
                <span className="text-stone-500">{Math.round((v.costUsd / Math.max(u.costUsd, 1e-9)) * 100)}% · {v.tokens.toLocaleString("es-AR")} tokens</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card space-y-2 p-5">
        <h2 className="text-lg font-semibold">Cambiar de plan</h2>
        <p className="muted">Los pagos todavía no están habilitados. Cuando lo estén, podrás subir de plan desde aquí.</p>
      </section>
    </main>
  );
}
