"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { mcpConfigured } from "@/lib/mcp/crypto";
import { appOrigin } from "@/lib/mcp/origin";
import { challengeOf, newState, newVerifier } from "@/lib/mcp/oauth";
import { metaAuthUrl } from "@/lib/ads/meta";
import { googleAuthUrl } from "@/lib/ads/google";
import { openaiAccount } from "@/lib/ads/openai";
import { adsConfigured, getAdsProvider } from "@/lib/ads/providers";
import { saveConn, selectAccount } from "@/lib/ads/store";

async function me() {
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");
  return { db, user };
}

/** Inicia el login de Meta o Google (OAuth con PKCE). */
export async function connectAds(form: FormData) {
  const p = getAdsProvider(String(form.get("provider") ?? ""));
  if (!p || p.auth !== "oauth" || !adsConfigured(p)) redirect("/conexiones?e=config");
  const { db, user } = await me();
  const origin = await appOrigin();
  const redirectUri = `${origin}/api/ads/callback`;
  const state = newState(), verifier = newVerifier();
  await db.from("mcp_oauth_states").delete().eq("user_id", user.id).lt("created_at", new Date(Date.now() - 15 * 60 * 1000).toISOString());
  await db.from("mcp_oauth_states").insert({ state, user_id: user.id, provider: p.id, verifier, client_id: "-", token_endpoint: "-", redirect_uri: redirectUri });
  redirect(p.id === "meta-ads"
    ? metaAuthUrl({ appId: process.env.META_APP_ID ?? "", redirectUri, state })
    : googleAuthUrl({ clientId: process.env.GOOGLE_CLIENT_ID ?? "", redirectUri, state, challenge: challengeOf(verifier) }));
}

/** OpenAI Ads: se pega la clave de la API; se verifica y se guarda cifrada. */
export async function connectOpenAI(form: FormData) {
  const key = String(form.get("api_key") ?? "").trim();
  if (!mcpConfigured()) redirect("/conexiones?e=config");
  if (key.length < 10 || key.length > 400) redirect("/conexiones?e=clave");
  const { db, user } = await me();
  let acc;
  try { acc = await openaiAccount(key); } catch { redirect("/conexiones?e=clave"); }
  await saveConn(db, user.id, "openai-ads", { api_key: key }, { account: acc });
  revalidatePath("/conexiones");
  redirect("/conexiones?ok=openai-ads");
}

export async function chooseAdsAccount(form: FormData) {
  const p = getAdsProvider(String(form.get("provider") ?? ""));
  if (!p) return;
  const { db, user } = await me();
  const ok = await selectAccount(db, user.id, p.id, String(form.get("account") ?? "")).catch(() => false);
  revalidatePath("/conexiones");
  if (!ok) redirect("/conexiones?e=cuenta");
}

export async function disconnectAds(form: FormData) {
  const p = getAdsProvider(String(form.get("provider") ?? ""));
  if (!p) return;
  const { db, user } = await me();
  await db.from("ad_connections").delete().eq("user_id", user.id).eq("provider", p.id);
  revalidatePath("/conexiones");
}
