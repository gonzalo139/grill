import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptToken, encryptToken } from "@/lib/mcp/crypto";
import { AdsApiError, lastDays, previousRange, type Report } from "./types";
import { fetchMeta, listMetaAccounts } from "./meta";
import { fetchGoogle, googleRefresh, listGoogleAccounts, type GoogleEnv } from "./google";
import { fetchOpenAI, openaiAccount } from "./openai";
import { getAdsProvider, type AdsProviderId } from "./providers";

export type AdAccount = { id: string; name: string; currency: string };
type Conn = { account_id: string | null; account_name: string | null; currency: string | null; secret: string; expires_at: string | null };

export async function loadConn(db: SupabaseClient, userId: string, provider: string): Promise<Conn | null> {
  const { data } = await db.from("ad_connections").select("account_id, account_name, currency, secret, expires_at").eq("user_id", userId).eq("provider", provider).maybeSingle();
  return data as Conn | null;
}

/** Guarda (cifrado) el secreto de una conexión nueva. Reinicia la cuenta elegida. */
export async function saveConn(db: SupabaseClient, userId: string, provider: AdsProviderId, secret: object, opts: { expiresAt?: Date | null; account?: AdAccount & { timezone?: string } } = {}) {
  await db.from("ad_connections").upsert({
    user_id: userId, provider, secret: encryptToken(JSON.stringify({ ...secret, ...(opts.account?.timezone && { timezone: opts.account.timezone }) })),
    expires_at: opts.expiresAt?.toISOString() ?? null,
    account_id: opts.account?.id ?? null, account_name: opts.account?.name ?? null, currency: opts.account?.currency ?? null,
  });
}

const googleEnv = (): GoogleEnv => ({ developerToken: process.env.GOOGLE_ADS_DEVELOPER_TOKEN ?? "", loginCustomerId: process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID });

/** Un access token de Google vigente a partir del refresh token guardado. */
async function googleAccessToken(secret: { refresh_token: string }) {
  const t = await googleRefresh({ clientId: process.env.GOOGLE_CLIENT_ID ?? "", clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "", refreshToken: secret.refresh_token });
  return t.access_token;
}

export const connExpired = (c: Pick<Conn, "expires_at">) => !!c.expires_at && new Date(c.expires_at).getTime() < Date.now();

/** Cuentas publicitarias disponibles para elegir (consulta en vivo a la plataforma). */
export async function listAccounts(db: SupabaseClient, userId: string, provider: AdsProviderId): Promise<AdAccount[]> {
  const c = await loadConn(db, userId, provider);
  if (!c) return [];
  const s = JSON.parse(decryptToken(c.secret));
  if (provider === "meta-ads") return listMetaAccounts(s.access_token);
  if (provider === "google-ads") return listGoogleAccounts(await googleAccessToken(s), googleEnv());
  return c.account_id ? [{ id: c.account_id, name: c.account_name ?? c.account_id, currency: c.currency ?? "" }] : [];
}

export async function selectAccount(db: SupabaseClient, userId: string, provider: AdsProviderId, accountId: string): Promise<boolean> {
  const acc = (await listAccounts(db, userId, provider)).find((a) => a.id === accountId); // se valida contra la lista real: no se acepta un id arbitrario
  if (!acc) return false;
  await db.from("ad_connections").update({ account_id: acc.id, account_name: acc.name, currency: acc.currency }).eq("user_id", userId).eq("provider", provider);
  return true;
}

/** Trae el reporte (período actual + anterior) de la cuenta elegida. */
export async function fetchReport(db: SupabaseClient, userId: string, provider: AdsProviderId, days: number): Promise<Report> {
  const c = await loadConn(db, userId, provider);
  if (!c) throw new AdsApiError("No hay una cuenta conectada", "config");
  if (!c.account_id) throw new AdsApiError("Elegí una cuenta publicitaria en Conexiones", "config");
  if (connExpired(c)) throw new AdsApiError("La conexión venció: reconectala en Conexiones", "auth");
  const s = JSON.parse(decryptToken(c.secret));
  const account = { id: c.account_id, name: c.account_name ?? c.account_id, currency: c.currency ?? "" };
  const range = lastDays(days), prev = previousRange(range);
  if (provider === "meta-ads") return fetchMeta(s.access_token, account, range, prev);
  if (provider === "google-ads") return fetchGoogle(await googleAccessToken(s), googleEnv(), account, range, prev);
  return fetchOpenAI(s.api_key, { ...account, timezone: s.timezone ?? "UTC" }, range, prev);
}

export const providerName = (id: string) => getAdsProvider(id)?.name ?? id;
