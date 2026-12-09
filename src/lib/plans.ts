/**
 * `budgetUsd` = tope mensual de costo REAL de la API de Anthropic por usuario (ver pricing.ts).
 * El precio al público de cada plan debe ser mayor que este tope: precio ≥ budgetUsd / (1 − margen) + comisión de la pasarela.
 * Así, aunque un usuario consuma todo su cupo, el plan no da pérdida. Valores propuestos; se ajustan al definir precios.
 */
export const PLANS = {
  free:       { projects: 1,  budgetUsd: 0.3, credits: 0 },
  pro:        { projects: 2,  budgetUsd: 6,   credits: 50 },
  max:        { projects: 10, budgetUsd: 15,  credits: 100 },
  max_annual: { projects: Infinity, budgetUsd: 15, credits: 100 },
} as const;
export type PlanId = keyof typeof PLANS;

export const PLAN_NAMES: Record<PlanId, string> = { free: "Gratis", pro: "Pro", max: "Max", max_annual: "Max anual" };
