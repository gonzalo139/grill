import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { ADS_PROVIDERS, getAdsProvider } from "@/lib/ads/providers";
import { connExpired } from "@/lib/ads/store";
import { derived, type Report } from "@/lib/ads/types";
import { ProjectNav } from "@/components/project-nav";
import { Markdown } from "@/components/markdown";
import { CampaignTable, Kpi, TrendChart, dailySeries, int, money, pct } from "@/components/ads-charts";
import { analyzePanel, refreshPanel } from "./actions";

// Las acciones del Panel (consultar la plataforma, pedir el análisis) corren bajo la duración de esta página
export const maxDuration = 120;

type Snap = { id: string; created_at: string; data: Report; analysis: string | null };
const RANGES = [7, 30, 90];
const ERRORS: Record<string, string> = {
  auth: "La conexión venció o fue revocada. Reconectala en Conexiones.",
  rate: "La plataforma limitó las consultas por un rato. Probá de nuevo en unos minutos.",
  config: "Falta terminar la conexión (elegir una cuenta publicitaria).",
  other: "No se pudieron traer los datos. Probá de nuevo en unos minutos.",
  limite: "Alcanzaste el límite mensual de tu plan: el análisis queda en pausa. Los datos del Panel siguen disponibles.",
  ia: "No se pudo generar el análisis. Probá de nuevo.",
};

const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 1 ? "hace instantes" : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} d`;
};

export default async function Panel({ params, searchParams }: {
  params: Promise<{ projectId: string }>; searchParams: Promise<{ p?: string; d?: string; e?: string }>;
}) {
  const { projectId } = await params;
  const sp = await searchParams;
  const db = await supabaseServer();
  const { data: project } = await db.from("projects").select("id, name").eq("id", projectId).maybeSingle();
  if (!project) notFound();
  const { data: { user } } = await db.auth.getUser();
  const { data: conns } = await db.from("ad_connections").select("provider, account_id, account_name, expires_at").eq("user_id", user!.id);
  const ready = ADS_PROVIDERS.filter((p) => conns?.some((c) => c.provider === p.id && c.account_id && !connExpired(c)));
  const current = ready.find((p) => p.id === sp.p) ?? ready[0];
  const days = RANGES.includes(Number(sp.d)) ? Number(sp.d) : 30;
  const href = (p: string, d: number) => `/p/${projectId}/panel?p=${p}&d=${d}`;

  let snap = null as Snap | null;
  if (current) {
    const { data } = await db.from("ad_snapshots").select("id, created_at, data, analysis").eq("project_id", projectId).eq("provider", current.id)
      .eq("data->>days", String(days)).order("created_at", { ascending: false }).limit(1);
    snap = (data?.[0] as Snap | undefined) ?? null;
  }
  const r = snap?.data;
  const cur = r?.currency ?? "";
  const t = r?.totals, pt = r?.prevTotals ?? null;
  const dt = t ? derived(t) : null, dp = pt ? derived(pt) : null;

  return (
    <div>
      <ProjectNav projectId={projectId} name={project.name} active="panel" />
      <main className="page max-w-5xl">
        <div>
          <h1 className="h1">Panel de publicidad</h1>
          <p className="muted mt-1">Tus resultados reales, leídos directo de la plataforma. Brío solo lee: no cambia nada en tus cuentas.</p>
        </div>

        {!current ? (
          <div className="card space-y-3 p-5">
            <h2 className="text-lg font-semibold">Conectá una cuenta publicitaria</h2>
            <p className="muted">Podés conectar Meta Ads, Google Ads u OpenAI Ads. Si ya conectaste una, revisá que tenga una cuenta elegida y que la conexión no esté vencida.</p>
            <Link href="/conexiones" className="btn-primary btn-sm w-fit">Ir a Conexiones</Link>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <nav aria-label="Plataforma" className="flex gap-1">
                {ready.map((p) => (
                  <Link key={p.id} href={href(p.id, days)} aria-current={p.id === current.id ? "page" : undefined}
                    className={`rounded-lg px-3 py-1.5 text-sm font-medium ${p.id === current.id ? "bg-brand-50 text-brand-700" : "text-stone-600 hover:bg-stone-100"}`}>{p.name}</Link>
                ))}
              </nav>
              <nav aria-label="Período" className="flex gap-1">
                {RANGES.map((d) => (
                  <Link key={d} href={href(current.id, d)} aria-current={d === days ? "page" : undefined}
                    className={`rounded-lg px-3 py-1.5 text-sm ${d === days ? "bg-stone-900 text-white" : "bg-stone-100 text-stone-700 hover:bg-stone-200"}`}>{d} días</Link>
                ))}
              </nav>
              <form action={refreshPanel} className="ml-auto flex items-center gap-2">
                <input type="hidden" name="projectId" value={projectId} /><input type="hidden" name="provider" value={current.id} /><input type="hidden" name="days" value={days} />
                {snap && <span className="text-xs text-stone-500">Actualizado {ago(snap.created_at)}</span>}
                <button className="btn-secondary btn-sm">{snap ? "Actualizar datos" : "Traer datos"}</button>
              </form>
            </div>
            {sp.e && ERRORS[sp.e] && (
              <p role="alert" className="alert-error">{ERRORS[sp.e]} {sp.e === "auth" && <Link href="/conexiones" className="font-medium underline">Ir a Conexiones</Link>}</p>
            )}

            {!snap || !r || !t || !dt ? (
              <p className="muted text-center">Todavía no hay datos de {current.name} para los últimos {days} días. Tocá “Traer datos”.</p>
            ) : (
              <>
                <p className="text-sm text-stone-600">
                  <strong>{r.accountName}</strong> · {getAdsProvider(r.provider)?.name} · del {r.range.from} al {r.range.to} · cifras en {r.currency}
                </p>
                <section aria-label="Indicadores" className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <Kpi label="Gasto" value={money(t.spend, cur)} now={t.spend} before={pt?.spend ?? null} goodWhenUp={null} />
                  <Kpi label="Impresiones" value={int(t.impressions)} now={t.impressions} before={pt?.impressions ?? null} goodWhenUp />
                  <Kpi label="Clics" value={int(t.clicks)} now={t.clicks} before={pt?.clicks ?? null} goodWhenUp />
                  <Kpi label="CTR" value={pct(dt.ctr)} now={dt.ctr} before={dp?.ctr ?? null} goodWhenUp />
                  <Kpi label="Costo por clic" value={money(dt.cpc, cur)} now={dt.cpc} before={dp?.cpc ?? null} goodWhenUp={false} />
                  <Kpi label="Costo por mil impr." value={money(dt.cpm, cur)} now={dt.cpm} before={dp?.cpm ?? null} goodWhenUp={false} />
                  <Kpi label="Conversiones" value={int(t.conversions)} now={t.conversions} before={pt?.conversions ?? null} goodWhenUp />
                  <Kpi label="Costo por conversión" value={money(dt.cpa, cur)} now={dt.cpa} before={dp?.cpa ?? null} goodWhenUp={false} />
                </section>
                {t.conversions === null && <p className="muted">Esta cuenta no informó conversiones en el período (puede faltar configurar el seguimiento).</p>}
                <section className="grid gap-3 md:grid-cols-2">
                  <TrendChart title="Gasto por día" data={dailySeries(r.daily, (d) => d.spend)} format={(n) => money(n, cur)} />
                  <TrendChart title="Clics por día" data={dailySeries(r.daily, (d) => d.clicks)} format={int} />
                </section>
                <section className="space-y-2">
                  <h2 className="text-lg font-semibold">Campañas por gasto</h2>
                  <CampaignTable rows={r.campaigns} currency={cur} />
                  <p className="muted">Las conversiones dependen del objetivo de cada campaña (compras, contactos, etc.).</p>
                </section>
                <section className="card space-y-3 p-5">
                  <h2 className="text-lg font-semibold">Análisis de Dante</h2>
                  {snap.analysis ? <Markdown>{snap.analysis}</Markdown> : (
                    <form action={analyzePanel} className="space-y-2">
                      <input type="hidden" name="projectId" value={projectId} /><input type="hidden" name="snapshotId" value={snap.id} />
                      <p className="muted">Dante lee estos números y te explica qué está funcionando, qué no y qué haría. Usa solo estas cifras y consume un poco de tu cupo mensual.</p>
                      <button className="btn-primary btn-sm">Pedir análisis a Dante</button>
                    </form>
                  )}
                </section>
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}
