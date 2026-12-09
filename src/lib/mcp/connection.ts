import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptToken, encryptToken } from "./crypto";
import { refreshTokens } from "./oauth";
import { getProvider } from "./providers";

const SKEW_MS = 60_000;

export async function isConnected(db: SupabaseClient, userId: string, provider: string) {
  const { data } = await db.from("mcp_connections").select("provider").eq("user_id", userId).eq("provider", provider).maybeSingle();
  return !!data;
}

/** Devuelve un access token vigente, renovándolo si venció. null si no hay conexión o no se pudo renovar. */
export async function getValidToken(db: SupabaseClient, userId: string, provider: string): Promise<string | null> {
  const p = getProvider(provider);
  if (!p) return null;
  const { data: c } = await db.from("mcp_connections")
    .select("client_id, token_endpoint, access_token, refresh_token, expires_at").eq("user_id", userId).eq("provider", provider).maybeSingle();
  if (!c) return null;
  const fresh = !c.expires_at || new Date(c.expires_at).getTime() - Date.now() > SKEW_MS;
  if (fresh) return decryptToken(c.access_token);
  if (!c.refresh_token) return null;
  try {
    const t = await refreshTokens({ tokenEndpoint: c.token_endpoint, clientId: c.client_id, refreshToken: decryptToken(c.refresh_token), resource: p.url });
    await db.from("mcp_connections").update({
      access_token: encryptToken(t.access_token),
      refresh_token: t.refresh_token ? encryptToken(t.refresh_token) : c.refresh_token,
      expires_at: t.expires_at?.toISOString() ?? null,
    }).eq("user_id", userId).eq("provider", provider);
    return t.access_token;
  } catch {
    return null; // el usuario tendrá que reconectar
  }
}
