/**
 * `budgetUsd` = tope mensual de costo REAL de la API de Anthropic por usuario (ver pricing.ts).
 * El precio al público de cada plan debe ser mayor que este tope: precio ≥ budgetUsd / (1 − margen) + comisión de la pasarela.
 * `credits` = créditos por mes de imágenes (1 c/u, ~US$ 0,03-0,05) y video (1,5 por segundo, 720p, ~US$ 0,07/s); los paga la clave de Gemini de Brío.
 * `members` = personas que el dueño puede sumar a cada proyecto (el consumo de IA de cada persona cuenta en SU propio plan).
 * Así, aunque un usuario consuma todo su cupo, el plan no da pérdida. Valores propuestos; se ajustan al definir precios.
 */
export const PLANS = {
  free:       { projects: 1,  members: 0,  budgetUsd: 0.3, credits: 3 },
  pro:        { projects: 2,  members: 2,  budgetUsd: 6,   credits: 50 },
  max:        { projects: 10, members: 10, budgetUsd: 15,  credits: 100 },
  max_annual: { projects: Infinity, members: 10, budgetUsd: 15, credits: 100 },
} as const;
export type PlanId = keyof typeof PLANS;

export const PLAN_NAMES: Record<PlanId, string> = { free: "Gratis", pro: "Pro", max: "Max", max_annual: "Max anual" };
