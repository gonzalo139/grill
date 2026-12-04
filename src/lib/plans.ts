export const PLANS = {
  free:       { projects: 1,  tokens: 100_000,   credits: 0 },
  pro:        { projects: 2,  tokens: 2_000_000, credits: 50 },
  max:        { projects: 10, tokens: 4_000_000, credits: 100 },
  max_annual: { projects: Infinity, tokens: 4_000_000, credits: 100 },
} as const;
export type PlanId = keyof typeof PLANS;
