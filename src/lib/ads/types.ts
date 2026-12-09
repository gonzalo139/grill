/** Formato común de los reportes publicitarios, sin importar de qué plataforma vengan. */
export type Totals = { spend: number; impressions: number; clicks: number; conversions: number | null };
export type Daily = Totals & { date: string }; // YYYY-MM-DD
export type CampaignRow = Totals & { id: string; name: string };
export type Range = { from: string; to: string }; // YYYY-MM-DD, ambos inclusive

export type Report = {
  provider: string;
  accountId: string;
  accountName: string;
  currency: string;
  range: Range;
  totals: Totals;
  prevTotals: Totals | null; // período anterior de igual largo, para comparar
  daily: Daily[];
  campaigns: CampaignRow[];
  fetchedAt: string;
};

export class AdsApiError extends Error {
  constructor(message: string, public kind: "auth" | "rate" | "config" | "other" = "other") { super(message); }
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
/** Últimos `days` días completos (termina ayer, para no mostrar un día a medias). */
export function lastDays(days: number, now = new Date()): Range {
  const to = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1));
  const from = new Date(to); from.setUTCDate(from.getUTCDate() - (days - 1));
  return { from: iso(from), to: iso(to) };
}
/** Período inmediatamente anterior y de igual duración. */
export function previousRange(r: Range): Range {
  const from = new Date(r.from + "T00:00:00Z"), to = new Date(r.to + "T00:00:00Z");
  const days = Math.round((to.getTime() - from.getTime()) / 86_400_000) + 1;
  const pTo = new Date(from); pTo.setUTCDate(pTo.getUTCDate() - 1);
  const pFrom = new Date(pTo); pFrom.setUTCDate(pFrom.getUTCDate() - (days - 1));
  return { from: iso(pFrom), to: iso(pTo) };
}

export const emptyTotals = (): Totals => ({ spend: 0, impressions: 0, clicks: 0, conversions: null });
export function sumTotals(rows: Totals[]): Totals {
  const t = emptyTotals();
  for (const r of rows) {
    t.spend += r.spend; t.impressions += r.impressions; t.clicks += r.clicks;
    if (r.conversions !== null) t.conversions = (t.conversions ?? 0) + r.conversions;
  }
  t.spend = Math.round(t.spend * 100) / 100;
  return t;
}

/** Métricas derivadas, calculadas siempre a partir de las sumas (nunca promediando promedios). */
export function derived(t: Totals) {
  return {
    ctr: t.impressions > 0 ? t.clicks / t.impressions : null,
    cpc: t.clicks > 0 ? t.spend / t.clicks : null,
    cpm: t.impressions > 0 ? (t.spend / t.impressions) * 1000 : null,
    cpa: t.conversions && t.conversions > 0 ? t.spend / t.conversions : null,
  };
}

export const num = (v: unknown): number => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : 0;
};

export type Http = typeof fetch;
export const TIMEOUT_MS = 20_000;
