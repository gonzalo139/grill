import type { SupabaseClient } from "@supabase/supabase-js";
import { PLANS } from "./plans";
import { monthUsage } from "./usage";

/** Créditos del mes (imágenes y video comparten el mismo cupo del plan). */
export async function monthCredits(db: SupabaseClient, userId: string) {
  const plan = (await monthUsage(db, userId)).plan;
  const since = new Date(); since.setDate(1); since.setHours(0, 0, 0, 0);
  const { data } = await db.from("usage_events").select("amount").eq("user_id", userId).eq("kind", "credits").gte("created_at", since.toISOString()).limit(5000);
  const used = (data ?? []).reduce((s, r) => s + r.amount, 0), max = PLANS[plan].credits;
  return { plan, used, max, remaining: Math.max(0, max - used) };
}
