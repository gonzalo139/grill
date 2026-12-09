import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { MCP_PROVIDERS, getProvider } from "@/lib/mcp/providers";
import { mcpConfigured } from "@/lib/mcp/crypto";
import { authorizeUrl, discover, newState, newVerifier, registerClient } from "@/lib/mcp/oauth";
import { appOrigin } from "@/lib/mcp/origin";
import { Logo } from "@/components/avatar";
import { ConfirmButton } from "@/components/confirm-button";
import { ADS_PROVIDERS, adsConfigured } from "@/lib/ads/providers";
import { connExpired, listAccounts, type AdAccount } from "@/lib/ads/store";
import { chooseAdsAccount, connectAds, connectOpenAI, disconnectAds } from "./ads-actions";

const ERRORS: Record<string, string> = {
  denegado: "Cancelaste la autorización. No se conectó nada.",
  config: "La conexión no está configurada en el servidor.",
  estado: "La solicitud venció o no es válida. Volvé a intentar la conexión.",
  token: "No se pudo completar la autorización. Volvé a intentar.",
  servidor: "No se pudo contactar al servicio. Probá de nuevo en unos minutos.",
  clave: "La clave no es válida o no tiene acceso de lectura. Revisala y probá de nuevo.",
  cuenta: "No se pudo seleccionar esa cuenta. Probá de nuevo.",
};

async function connect(form: FormData) {
  "use server";
  const p = getProvider(String(form.get("provider") ?? ""));
  if (!p || !mcpConfigured()) redirect("/conexiones?e=config");
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");
  let url: string;
  try {
    const origin = await appOrigin();
    const redirectUri = `${origin}/api/mcp/callback`;
    const server = await discover(p.url);
    const clientId = await registerClient(server, redirectUri, "Brío");
    const state = newState(), verifier = newVerifier();
    await db.from("mcp_oauth_states").delete().eq("user_id", user.id).lt("created_at", new Date(Date.now() - 15 * 60 * 1000).toISOString());
    await db.from("mcp_oauth_states").insert({
      state, user_id: user.id, provider: p.id, verifier, client_id: clientId, token_endpoint: server.token_endpoint, redirect_uri: redirectUri,
    });
    url = authorizeUrl({ server, clientId, redirectUri, state, verifier, resource: p.url, scopes: p.scopes });
  } catch {
    redirect("/conexiones?e=servidor");
  }
  redirect(url);
}

async function disconnect(form: FormData) {
  "use server";
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");
  await db.from("mcp_connections").delete().eq("user_id", user.id).eq("provider", String(form.get("provider") ?? ""));
  revalidatePath("/conexiones");
}

export default async function Conexiones({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const { e, ok } = await searchParams;
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");
  const { data: conns } = await db.from("mcp_connections").select("provider, created_at, expires_at, refresh_token").eq("user_id", user.id);
  const configured = mcpConfigured();
  const { data: adConns } = await db.from("ad_connections").select("provider, account_id, account_name, currency, expires_at").eq("user_id", user.id);
  const accountsToPick: Record<string, AdAccount[] | "error"> = {};
  for (const ac of adConns ?? []) {
    if (ac.account_id) continue;
    accountsToPick[ac.provider] = await listAccounts(db, user.id, ac.provider as "meta-ads").catch(() => "error" as const);
  }
  const anyProvider = (id: string) => getProvider(id) ?? ADS_PROVIDERS.find((p) => p.id === id);

  return (
    <main className="page">
      <header className="flex items-center justify-between">
        <span className="flex items-center gap-3"><Logo size={32} /><h1 className="h1">Conexiones</h1></span>
        <Link href="/projects" className="btn-secondary btn-sm">Volver a mis proyectos</Link>
      </header>
      <p className="muted">Conectá tus herramientas y tus cuentas publicitarias. Vos autorizás cada cuenta y podés desconectarla cuando quieras.</p>
      {ok && anyProvider(ok) && <p role="status" className="alert-info">Conectaste {anyProvider(ok)!.name}.</p>}
      {e && ERRORS[e] && <p role="alert" className="alert-error">{ERRORS[e]}</p>}
      {!configured && <p className="alert-info">Las conexiones todavía no están habilitadas en este servidor.</p>}
      <h2 className="pt-2 text-xl font-bold tracking-tight">Cuentas publicitarias</h2>
      <p className="muted">Para ver tus resultados en el Panel. Brío solo lee datos: no puede crear, cambiar ni pausar campañas, ni gastar presupuesto.</p>
      <ul className="space-y-3">
        {ADS_PROVIDERS.map((p) => {
          const ac = adConns?.find((x) => x.provider === p.id);
          const expired = !!ac && connExpired(ac);
          const ready = adsConfigured(p);
          const pick = accountsToPick[p.id];
          return (
            <li key={p.id} className="card space-y-3 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-semibold">{p.name}</h3>
                  <p className="muted">{p.description}</p>
                </div>
                {expired ? <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800">Vencida: reconectá</span>
                  : ac ? <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-800">{ac.account_id ? "Conectado" : "Falta elegir cuenta"}</span>
                  : <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-medium text-stone-600">Sin conectar</span>}
              </div>
              <p className="text-sm text-stone-600">{p.requirement}</p>
              {ac?.account_id && <p className="text-sm"><span className="text-stone-500">Cuenta:</span> <strong>{ac.account_name}</strong> {ac.currency && <span className="text-stone-500">({ac.currency})</span>}</p>}
              {ac && !ac.account_id && Array.isArray(pick) && pick.length > 0 && (
                <form action={chooseAdsAccount} className="flex flex-wrap items-end gap-2">
                  <input type="hidden" name="provider" value={p.id} />
                  <label><span className="label">Elegí la cuenta</span>
                    <select name="account" className="input mt-1">{pick.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}</select></label>
                  <button className="btn-primary btn-sm">Usar esta cuenta</button>
                </form>
              )}
              {ac && !ac.account_id && Array.isArray(pick) && pick.length === 0 && <p className="alert-error">No encontramos cuentas publicitarias accesibles con este usuario.</p>}
              {ac && !ac.account_id && pick === "error" && <p className="alert-error">No se pudieron leer tus cuentas. Reconectá e intentá de nuevo.</p>}
              {!ready && !ac && <p className="alert-info">Esta conexión todavía no está habilitada en este servidor.</p>}
              <div className="flex flex-wrap gap-2">
                {(!ac || expired) && p.auth === "oauth" && (
                  <form action={connectAds}><input type="hidden" name="provider" value={p.id} />
                    <button className="btn-primary btn-sm" disabled={!ready}>{expired ? "Reconectar" : "Conectar"} {p.name}</button></form>
                )}
                {!ac && p.auth === "apikey" && (
                  <form action={connectOpenAI} className="flex flex-wrap items-end gap-2">
                    <label><span className="label">Clave de la API</span>
                      <input name="api_key" type="password" autoComplete="off" required minLength={10} maxLength={400} className="input mt-1 !w-72" disabled={!configured} /></label>
                    <button className="btn-primary btn-sm" disabled={!configured}>Conectar {p.name}</button>
                  </form>
                )}
                {ac && (
                  <form action={disconnectAds}><input type="hidden" name="provider" value={p.id} />
                    <ConfirmButton message={"¿Desconectar " + p.name + "? Se borra la autorización guardada. Podés volver a conectarla cuando quieras."} className="btn-danger btn-sm">Desconectar</ConfirmButton></form>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <h2 className="pt-4 text-xl font-bold tracking-tight">Herramientas creativas</h2>
      <ul className="space-y-3">
        {MCP_PROVIDERS.map((p) => {
          const c = conns?.find((x) => x.provider === p.id);
          const expired = !!c && !c.refresh_token && !!c.expires_at && new Date(c.expires_at).getTime() < Date.now();
          return (
            <li key={p.id} className="card space-y-3 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold">{p.name}</h2>
                  <p className="muted">{p.description}</p>
                </div>
                {expired
                  ? <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800">Vencida: reconectá</span>
                  : c
                  ? <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-800">Conectado</span>
                  : <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-medium text-stone-600">Sin conectar</span>}
              </div>
              <ul className="list-disc space-y-1 pl-5 text-sm text-stone-600">
                <li>{p.requirement}</li>
                <li>{p.costNote}</li>
              </ul>
              {expired && (
                <form action={connect}>
                  <input type="hidden" name="provider" value={p.id} />
                  <button className="btn-primary btn-sm">Reconectar {p.name}</button>
                </form>
              )}
              {c ? (
                <form action={disconnect}>
                  <input type="hidden" name="provider" value={p.id} />
                  <ConfirmButton message={`¿Desconectar ${p.name}? Podés volver a conectarla cuando quieras.`} className="btn-danger btn-sm">Desconectar</ConfirmButton>
                </form>
              ) : (
                <form action={connect}>
                  <input type="hidden" name="provider" value={p.id} />
                  <button className="btn-primary btn-sm" disabled={!configured}>Conectar {p.name}</button>
                </form>
              )}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
