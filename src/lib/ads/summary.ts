import { getAdsProvider } from "./providers";
import { derived, type Report } from "./types";

const round = (n: number | null, d = 2) => (n === null ? null : Math.round(n * 10 ** d) / 10 ** d);

/** Versión compacta de un reporte para pasarle a un agente: solo las cifras exactas, sin series diarias. */
export function compactReport(r: Report) {
  const dv = (t: Report["totals"]) => { const x = derived(t); return { ...t, ctr: round(x.ctr, 4), cpc: round(x.cpc), cpm: round(x.cpm), cpa: round(x.cpa) }; };
  return {
    plataforma: getAdsProvider(r.provider)?.name, cuenta: r.accountName, moneda: r.currency, periodo: r.range,
    totales: dv(r.totals), periodo_anterior: r.prevTotals ? dv(r.prevTotals) : null,
    campanas: r.campaigns.slice(0, 15).map((c) => ({ nombre: c.name, ...dv(c) })),
  };
}
