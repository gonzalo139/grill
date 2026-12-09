import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { mcpConfigured } from "@/lib/mcp/crypto";
import { appOrigin } from "@/lib/mcp/origin";
import { metaExchange } from "@/lib/ads/meta";
import { googleExchange } from "@/lib/ads/google";
import { saveConn } from "@/lib/ads/store";

const STATE_TTL_MS = 15 * 60 * 1000;

/** Retorno del login de Meta o Google: valida el state, canjea el código y guarda los tokens cifrados. */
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

  const { data: st } = await db.from("mcp_oauth_states").select("provider, verifier, redirect_uri, created_at").eq("state", state).eq("user_id", user.id).maybeSingle();
  await db.from("mcp_oauth_states").delete().eq("state", state).eq("user_id", user.id); // un solo uso
  if (!st || Date.now() - new Date(st.created_at).getTime() > STATE_TTL_MS) return back("e=estado");

  try {
    if (st.provider === "meta-ads") {
      const t = await metaExchange({ appId: process.env.META_APP_ID ?? "", appSecret: process.env.META_APP_SECRET ?? "", code, redirectUri: st.redirect_uri });
      await saveConn(db, user.id, "meta-ads", { access_token: t.access_token }, { expiresAt: t.expires_at });
    } else if (st.provider === "google-ads") {
      const t = await googleExchange({ clientId: process.env.GOOGLE_CLIENT_ID ?? "", clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "", code, redirectUri: st.redirect_uri, verifier: st.verifier });
      if (!t.refresh_token) return back("e=token");
      await saveConn(db, user.id, "google-ads", { refresh_token: t.refresh_token });
    } else return back("e=estado");
  } catch {
    return back("e=token");
  }
  return back(`ok=${st.provider}`);
}
