import { createHash, randomBytes } from "node:crypto";

/** Cliente OAuth 2.1 para servidores MCP: descubrimiento, registro dinámico, PKCE (S256) y renovación. */

const TIMEOUT_MS = 10_000;
const get = (url: string) => fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { accept: "application/json" } });

export type OAuthServer = { authorization_endpoint: string; token_endpoint: string; registration_endpoint?: string };

const isHttps = (u: unknown): u is string => typeof u === "string" && u.startsWith("https://");

/** Descubre el servidor de autorización de un recurso MCP (RFC 9728 + RFC 8414). */
export async function discover(mcpUrl: string): Promise<OAuthServer> {
  const u = new URL(mcpUrl);
  const candidates = [
    `${u.origin}/.well-known/oauth-protected-resource${u.pathname === "/" ? "" : u.pathname}`,
    `${u.origin}/.well-known/oauth-protected-resource`,
  ];
  let issuer: string | undefined;
  for (const c of candidates) {
    const r = await get(c).catch(() => null);
    if (r?.ok) { issuer = (await r.json())?.authorization_servers?.[0]; if (issuer) break; }
  }
  if (!isHttps(issuer)) throw new Error("El servidor no publica su autorización");
  const iu = new URL(issuer);
  const metaUrls = [
    `${iu.origin}/.well-known/oauth-authorization-server${iu.pathname === "/" ? "" : iu.pathname}`,
    `${issuer.replace(/\/$/, "")}/.well-known/oauth-authorization-server`,
    `${iu.origin}/.well-known/openid-configuration${iu.pathname === "/" ? "" : iu.pathname}`,
  ];
  for (const m of metaUrls) {
    const r = await get(m).catch(() => null);
    if (!r?.ok) continue;
    const j = await r.json();
    if (isHttps(j.authorization_endpoint) && isHttps(j.token_endpoint)) {
      if (!(j.code_challenge_methods_supported ?? []).includes("S256")) throw new Error("El servidor no soporta PKCE S256");
      return { authorization_endpoint: j.authorization_endpoint, token_endpoint: j.token_endpoint, registration_endpoint: j.registration_endpoint };
    }
  }
  throw new Error("No se pudo leer la configuración de autorización");
}

/** Registro dinámico de cliente público (sin secreto). */
export async function registerClient(server: OAuthServer, redirectUri: string, name: string): Promise<string> {
  if (!server.registration_endpoint) throw new Error("El servidor no permite registrar clientes");
  const r = await fetch(server.registration_endpoint, {
    method: "POST", signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      client_name: name, redirect_uris: [redirectUri], grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"], token_endpoint_auth_method: "none",
    }),
  });
  if (!r.ok) throw new Error(`Registro rechazado (${r.status})`);
  const j = await r.json();
  if (typeof j.client_id !== "string") throw new Error("Registro sin client_id");
  return j.client_id;
}

export const newState = () => randomBytes(24).toString("base64url");
export const newVerifier = () => randomBytes(32).toString("base64url");
export const challengeOf = (verifier: string) => createHash("sha256").update(verifier).digest("base64url");

export function authorizeUrl(a: { server: OAuthServer; clientId: string; redirectUri: string; state: string; verifier: string; resource: string; scopes: string[] }) {
  const u = new URL(a.server.authorization_endpoint);
  u.search = new URLSearchParams({
    response_type: "code", client_id: a.clientId, redirect_uri: a.redirectUri, state: a.state,
    code_challenge: challengeOf(a.verifier), code_challenge_method: "S256",
    scope: a.scopes.join(" "), resource: a.resource,
  }).toString();
  return u.toString();
}

export type Tokens = { access_token: string; refresh_token?: string; expires_at: Date | null };

async function tokenRequest(tokenEndpoint: string, body: Record<string, string>): Promise<Tokens> {
  const r = await fetch(tokenEndpoint, {
    method: "POST", signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
    body: new URLSearchParams(body).toString(),
  });
  if (!r.ok) throw new Error(`Token rechazado (${r.status})`);
  const j = await r.json();
  if (typeof j.access_token !== "string") throw new Error("Respuesta sin access_token");
  return {
    access_token: j.access_token,
    refresh_token: typeof j.refresh_token === "string" ? j.refresh_token : undefined,
    expires_at: typeof j.expires_in === "number" ? new Date(Date.now() + j.expires_in * 1000) : null,
  };
}

export const exchangeCode = (a: { tokenEndpoint: string; clientId: string; code: string; redirectUri: string; verifier: string; resource: string }) =>
  tokenRequest(a.tokenEndpoint, {
    grant_type: "authorization_code", code: a.code, redirect_uri: a.redirectUri,
    client_id: a.clientId, code_verifier: a.verifier, resource: a.resource,
  });

export const refreshTokens = (a: { tokenEndpoint: string; clientId: string; refreshToken: string; resource: string }) =>
  tokenRequest(a.tokenEndpoint, { grant_type: "refresh_token", refresh_token: a.refreshToken, client_id: a.clientId, resource: a.resource });
