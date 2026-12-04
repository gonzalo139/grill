import type { SupabaseClient } from "@supabase/supabase-js";
import { PLANS, type PlanId } from "./plans";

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

/** true si el usuario ya consumió el tope mensual de tokens de su plan. */
export async function overTokenLimit(db: SupabaseClient, userId: string) {
  const { data: profile } = await db.from("profiles").select("plan").eq("id", userId).single();
  const limit = PLANS[(profile?.plan ?? "free") as PlanId].tokens;
  const since = new Date(); since.setDate(1); since.setHours(0, 0, 0, 0);
  const { data: rows } = await db.from("usage_events").select("amount")
    .eq("user_id", userId).eq("kind", "tokens").gte("created_at", since.toISOString());
  return (rows ?? []).reduce((s, r) => s + r.amount, 0) >= limit;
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
