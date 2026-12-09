import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { encryptToken, mcpConfigured } from "@/lib/mcp/crypto";
import { exchangeCode } from "@/lib/mcp/oauth";
import { getProvider } from "@/lib/mcp/providers";
import { appOrigin } from "@/lib/mcp/origin";

const STATE_TTL_MS = 15 * 60 * 1000;

/** Retorno del OAuth: valida el state, canjea el código y guarda los tokens cifrados. */
export async function GET(req: NextRequest) {
  const origin = await appOrigin();
  const back = (q: string) => NextResponse.redirect(`${origin}/conexiones?${q}`);
  const sp = req.nextUrl.searchParams;
  if (sp.get("error")) return back("e=denegado");
  const code = sp.get("code"), state = sp.get("state");
  if (!code || !state || !mcpConfigured()) return back("e=config");

  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.redirect(`${origin}/login`);

  const { data: st } = await db.from("mcp_oauth_states")
    .select("state, provider, verifier, client_id, token_endpoint, redirect_uri, created_at")
    .eq("state", state).eq("user_id", user.id).maybeSingle();
  await db.from("mcp_oauth_states").delete().eq("state", state).eq("user_id", user.id); // un solo uso
  const provider = st && getProvider(st.provider);
  if (!st || !provider || Date.now() - new Date(st.created_at).getTime() > STATE_TTL_MS) return back("e=estado");

  try {
    const t = await exchangeCode({ tokenEndpoint: st.token_endpoint, clientId: st.client_id, code, redirectUri: st.redirect_uri, verifier: st.verifier, resource: provider.url });
    await db.from("mcp_connections").upsert({
      user_id: user.id, provider: provider.id, client_id: st.client_id, token_endpoint: st.token_endpoint,
      access_token: encryptToken(t.access_token),
      refresh_token: t.refresh_token ? encryptToken(t.refresh_token) : null,
      expires_at: t.expires_at?.toISOString() ?? null,
    });
  } catch {
    return back("e=token");
  }
  return back(`ok=${provider.id}`);
}
