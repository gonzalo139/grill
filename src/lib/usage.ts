import type { SupabaseClient } from "@supabase/supabase-js";
import { PLANS, type PlanId } from "./plans";
import { costUsd } from "./pricing";

export type Usage = { input: number; output: number; cacheWrite: number; cacheRead: number };
export const emptyUsage = (): Usage => ({ input: 0, output: 0, cacheWrite: 0, cacheRead: 0 });

type ApiUsage = {
  input_tokens: number; output_tokens: number;
  cache_creation_input_tokens?: number | null; cache_read_input_tokens?: number | null;
};

/** input_tokens NO incluye los tokens de caché: se informan aparte. */
export function addUsage(u: Usage, api: ApiUsage) {
  u.input += api.input_tokens;
  u.output += api.output_tokens;
  u.cacheWrite += api.cache_creation_input_tokens ?? 0;
  u.cacheRead += api.cache_read_input_tokens ?? 0;
}

export type MonthUsage = {
  plan: PlanId; budgetUsd: number; costUsd: number; tokens: number;
  byModel: Record<string, { costUsd: number; tokens: number }>;
  /** Costo por día del mes en curso (clave AAAA-MM-DD, hora local del servidor). */
  byDay: Record<string, number>;
};

/** Consumo del mes en curso: costo real (USD) y tokens, total y por modelo, junto con el tope del plan. */
export async function monthUsage(db: SupabaseClient, userId: string): Promise<MonthUsage> {
  const { data: profile } = await db.from("profiles").select("plan").eq("id", userId).single();
  const plan = (profile?.plan && profile.plan in PLANS ? profile.plan : "free") as PlanId;
  const since = new Date(); since.setDate(1); since.setHours(0, 0, 0, 0);
  const { data: rows } = await db.from("usage_events")
    .select("model, created_at, input_tokens, output_tokens, cache_write_tokens, cache_read_tokens")
    .eq("user_id", userId).eq("kind", "tokens").gte("created_at", since.toISOString()).limit(10000);
  const out: MonthUsage = { plan, budgetUsd: PLANS[plan].budgetUsd, costUsd: 0, tokens: 0, byModel: {}, byDay: {} };
  for (const r of rows ?? []) {
    const t = { input: r.input_tokens ?? 0, output: r.output_tokens ?? 0, cacheWrite: r.cache_write_tokens ?? 0, cacheRead: r.cache_read_tokens ?? 0 };
    const c = costUsd(r.model, t), n = t.input + t.output + t.cacheWrite + t.cacheRead;
    out.costUsd += c; out.tokens += n;
    const day = String(r.created_at).slice(0, 10);
    out.byDay[day] = (out.byDay[day] ?? 0) + c;
    const m = (out.byModel[r.model ?? "otro"] ??= { costUsd: 0, tokens: 0 });
    m.costUsd += c; m.tokens += n;
  }
  return out;
}

/** true si el usuario ya consumió el tope mensual (en costo real) de su plan. */
export async function overTokenLimit(db: SupabaseClient, userId: string) {
  const u = await monthUsage(db, userId);
  return u.costUsd >= u.budgetUsd;
}

export async function recordUsage(
  db: SupabaseClient,
  a: { userId: string; projectId: string; model: string; usage: Usage },
) {
  const { usage: u } = a;
  await db.from("usage_events").insert({
    user_id: a.userId, project_id: a.projectId, kind: "tokens", model: a.model,
    amount: u.input + u.output + u.cacheWrite + u.cacheRead, // total crudo: base del límite de plan
    input_tokens: u.input, output_tokens: u.output,
    cache_write_tokens: u.cacheWrite, cache_read_tokens: u.cacheRead,
  });
}
