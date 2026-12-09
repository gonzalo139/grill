import type { CampaignRow, Daily } from "@/lib/ads/types";
import { derived } from "@/lib/ads/types";

export const money = (n: number | null, currency: string) => {
  if (n === null) return "—";
  try { return new Intl.NumberFormat("es-AR", { style: "currency", currency: currency || "USD", maximumFractionDigits: n >= 100 ? 0 : 2 }).format(n); }
  catch { return `${n.toFixed(2)} ${currency}`; }
};
export const int = (n: number | null) => (n === null ? "—" : new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 }).format(n));
export const pct = (n: number | null) => (n === null ? "—" : new Intl.NumberFormat("es-AR", { style: "percent", maximumFractionDigits: 2 }).format(n));

/** Tarjeta de indicador con variación contra el período anterior. `goodWhenUp`: null = neutral (p. ej. el gasto). */
export function Kpi({ label, value, now, before, goodWhenUp }: { label: string; value: string; now: number | null; before: number | null; goodWhenUp: boolean | null }) {
  const change = now !== null && before !== null && before > 0 ? (now - before) / before : null;
  const good = change === null || goodWhenUp === null || Math.abs(change) < 0.005 ? null : (change > 0) === goodWhenUp;
  return (
    <div className="card p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-stone-500">{label}</p>
      <p className="mt-1 text-2xl font-bold tracking-tight">{value}</p>
      <p className={`mt-1 text-xs ${good === null ? "text-stone-500" : good ? "text-green-700" : "text-red-700"}`}>
        {change === null ? "Sin período anterior" : `${change > 0 ? "▲" : change < 0 ? "▼" : "="} ${Math.abs(change * 100).toFixed(1)}% vs. período anterior`}
      </p>
    </div>
  );
}

const W = 640, H = 180, PAD = { l: 8, r: 8, t: 12, b: 22 };

/** Gráfico de líneas de una serie diaria, sin librerías. Incluye una tabla alternativa para lectores de pantalla. */
export function TrendChart({ title, data, format }: { title: string; data: { date: string; value: number }[]; format: (n: number) => string }) {
  if (data.length < 2) return <div className="card p-4"><h3 className="text-sm font-semibold">{title}</h3><p className="muted mt-2">No hay suficientes días para dibujar el gráfico.</p></div>;
  const max = Math.max(...data.map((d) => d.value), 0) || 1;
  const x = (i: number) => PAD.l + (i / (data.length - 1)) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - v / max) * (H - PAD.t - PAD.b);
  const line = data.map((d, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join(" ");
  const area = `${line} L${x(data.length - 1).toFixed(1)},${(H - PAD.b).toFixed(1)} L${x(0).toFixed(1)},${(H - PAD.b).toFixed(1)} Z`;
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <div className="card p-4">
      <div className="flex items-baseline justify-between gap-2"><h3 className="text-sm font-semibold">{title}</h3><span className="text-xs text-stone-500">Máx. por día: {format(max)}</span></div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label={`${title}: total ${format(total)} entre ${data[0].date} y ${data.at(-1)!.date}`}>
        <line x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} stroke="#e7e5e4" />
        <path d={area} fill="#4f46e5" opacity="0.12" />
        <path d={line} fill="none" stroke="#4f46e5" strokeWidth="2" strokeLinejoin="round" />
        {data.length <= 31 && data.map((d, i) => <circle key={d.date} cx={x(i)} cy={y(d.value)} r="2.5" fill="#4f46e5"><title>{`${d.date}: ${format(d.value)}`}</title></circle>)}
        <text x={PAD.l} y={H - 6} fontSize="11" fill="#78716c">{data[0].date}</text>
        <text x={W - PAD.r} y={H - 6} fontSize="11" fill="#78716c" textAnchor="end">{data.at(-1)!.date}</text>
      </svg>
      <details className="mt-1"><summary className="cursor-pointer text-xs text-stone-500">Ver datos como tabla</summary>
        <table className="mt-2 w-full text-xs"><tbody>{data.map((d) => <tr key={d.date}><td className="py-0.5 text-stone-500">{d.date}</td><td className="py-0.5 text-right">{format(d.value)}</td></tr>)}</tbody></table>
      </details>
    </div>
  );
}

export function CampaignTable({ rows, currency }: { rows: CampaignRow[]; currency: string }) {
  if (!rows.length) return <p className="muted">No hubo campañas con actividad en este período.</p>;
  const maxSpend = Math.max(...rows.map((r) => r.spend), 0) || 1;
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead><tr className="border-b border-stone-200 text-left text-xs uppercase tracking-wide text-stone-500">
          <th className="p-3">Campaña</th><th className="p-3 text-right">Gasto</th><th className="p-3 text-right">Clics</th><th className="p-3 text-right">CTR</th><th className="p-3 text-right">CPC</th><th className="p-3 text-right">Conv.</th><th className="p-3 text-right">CPA</th>
        </tr></thead>
        <tbody>
          {rows.map((r) => { const d = derived(r); return (
            <tr key={r.id} className="border-b border-stone-100 last:border-0">
              <td className="max-w-[18rem] p-3"><span className="block truncate font-medium" title={r.name}>{r.name}</span>
                <span aria-hidden className="mt-1 block h-1 rounded-full bg-brand-100"><span className="block h-1 rounded-full bg-brand-500" style={{ width: `${(r.spend / maxSpend) * 100}%` }} /></span></td>
              <td className="p-3 text-right">{money(r.spend, currency)}</td><td className="p-3 text-right">{int(r.clicks)}</td><td className="p-3 text-right">{pct(d.ctr)}</td>
              <td className="p-3 text-right">{money(d.cpc, currency)}</td><td className="p-3 text-right">{int(r.conversions)}</td><td className="p-3 text-right">{money(d.cpa, currency)}</td>
            </tr>); })}
        </tbody>
      </table>
    </div>
  );
}

export const dailySeries = (daily: Daily[], pick: (d: Daily) => number) => daily.map((d) => ({ date: d.date, value: pick(d) }));
