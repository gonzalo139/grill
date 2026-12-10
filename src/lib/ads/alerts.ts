import { derived, type Report } from "./types";

const NAMES: Record<string, string> = { "meta-ads": "Meta Ads", "google-ads": "Google Ads", "openai-ads": "OpenAI Ads" };
export type Alert = { level: "alta" | "media"; provider: string; text: string };

const money = (n: number, cur: string) => new Intl.NumberFormat("es-AR", { style: "currency", currency: cur, maximumFractionDigits: n < 100 ? 2 : 0 }).format(n);
const pct = (n: number) => `${Math.round(n * 100)} %`;

/** Reglas simples y explicables sobre los datos del Panel (sin IA, sin costo). Solo avisa de lo que se ve en los números. */
export function reportAlerts(r: Report, platform = r.provider): Alert[] {
  const out: Alert[] = [];
  const t = r.totals, p = r.prevTotals, cur = r.currency;
  if (t.spend <= 0) return out;
  const cpa = derived(t).cpa;

  // 1) Campañas que gastan sin convertir (solo si la plataforma reporta conversiones)
  for (const c of r.campaigns) {
    if (c.conversions === 0 && c.spend >= t.spend * 0.1 && c.clicks >= 50)
      out.push({ level: "alta", provider: platform, text: `«${c.name}» gastó ${money(c.spend, cur)} (${pct(c.spend / t.spend)} del gasto) y no tuvo conversiones.` });
  }
  // 2) Campañas con costo por conversión mucho peor que el promedio de la cuenta
  if (cpa) for (const c of r.campaigns) {
    const ccpa = derived(c).cpa;
    if (ccpa && c.spend >= t.spend * 0.1 && ccpa > cpa * 2)
      out.push({ level: "media", provider: platform, text: `«${c.name}» cuesta ${money(ccpa, cur)} por conversión, más del doble del promedio de la cuenta (${money(cpa, cur)}).` });
  }
  // 3) Empeoró contra el período anterior
  if (p && p.spend > 0) {
    const pcpa = derived(p).cpa;
    if (cpa && pcpa && (t.conversions ?? 0) >= 10 && cpa >= pcpa * 1.25)
      out.push({ level: "media", provider: platform, text: `El costo por conversión subió ${pct(cpa / pcpa - 1)} frente al período anterior (de ${money(pcpa, cur)} a ${money(cpa, cur)}).` });
    if (t.conversions !== null && p.conversions !== null && t.spend >= p.spend * 1.2 && t.conversions < p.conversions)
      out.push({ level: "alta", provider: platform, text: `Gastás ${pct(t.spend / p.spend - 1)} más que antes pero conseguís menos conversiones (${t.conversions} vs ${p.conversions}).` });
  }
  return out;
}

export function allAlerts(reports: Report[]): Alert[] {
  const list = reports.flatMap((r) => reportAlerts(r, NAMES[r.provider] ?? r.provider));
  return list.sort((a, b) => (a.level === b.level ? 0 : a.level === "alta" ? -1 : 1));
}
