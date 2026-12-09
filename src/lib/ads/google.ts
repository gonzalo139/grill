import { AdsApiError, TIMEOUT_MS, emptyTotals, num, sumTotals, type CampaignRow, type Daily, type Http, type Range, type Report } from "./types";

export const GOOGLE_ADS_VERSION = process.env.GOOGLE_ADS_API_VERSION || "v26";
const API = `https://googleads.googleapis.com/${GOOGLE_ADS_VERSION}`;
export const GOOGLE_SCOPE = "https://www.googleapis.com/auth/adwords";

export type GoogleEnv = { developerToken: string; loginCustomerId?: string };

function headers(token: string, env: GoogleEnv, loginCustomerId?: string): Record<string, string> {
  const h: Record<string, string> = { authorization: `Bearer ${token}`, "developer-token": env.developerToken, "content-type": "application/json", accept: "application/json" };
  const lc = loginCustomerId ?? env.loginCustomerId;
  if (lc) h["login-customer-id"] = lc.replace(/-/g, "");
  return h;
}

async function call(http: Http, url: string, init: RequestInit): Promise<any> {
  const res = await http(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) throw new AdsApiError("La autorización de Google venció o fue revocada", "auth");
    if (res.status === 403) throw new AdsApiError("Google no permitió leer esa cuenta (revisá el acceso de tu usuario o el developer token)", "auth");
    if (res.status === 429) throw new AdsApiError("Google limitó temporalmente las consultas. Probá en unos minutos", "rate");
    throw new AdsApiError("Google Ads devolvió un error al consultar los datos");
  }
  return j;
}

async function gaql(http: Http, token: string, env: GoogleEnv, customerId: string, query: string, loginCustomerId?: string): Promise<any[]> {
  const out: any[] = [];
  let pageToken: string | undefined;
  for (let i = 0; i < 10; i++) {
    const j = await call(http, `${API}/customers/${customerId}/googleAds:search`, {
      method: "POST", headers: headers(token, env, loginCustomerId), body: JSON.stringify({ query, ...(pageToken && { pageToken }) }),
    });
    out.push(...(j.results ?? []));
    pageToken = j.nextPageToken;
    if (!pageToken) break;
  }
  return out;
}

export async function listGoogleAccounts(token: string, env: GoogleEnv, http: Http = fetch) {
  const j = await call(http, `${API}/customers:listAccessibleCustomers`, { method: "GET", headers: headers(token, env) });
  const ids: string[] = (j.resourceNames ?? []).map((n: string) => n.replace("customers/", ""));
  const out: { id: string; name: string; currency: string }[] = [];
  for (const id of ids.slice(0, 25)) {
    try {
      const rows = await gaql(http, token, env, id, "SELECT customer.descriptive_name, customer.currency_code, customer.manager FROM customer LIMIT 1", id);
      const c = rows[0]?.customer;
      if (c && !c.manager) out.push({ id, name: String(c.descriptiveName ?? id), currency: String(c.currencyCode ?? "") }); // los gerentes (MCC) no tienen métricas propias
    } catch { /* cuenta sin acceso de lectura: se omite */ }
  }
  return out;
}

const micros = (v: unknown) => Math.round((num(v) / 1_000_000) * 100) / 100;
const dateClause = (r: Range) => `segments.date BETWEEN '${r.from}' AND '${r.to}'`;

export async function fetchGoogle(token: string, env: GoogleEnv, account: { id: string; name: string; currency: string }, range: Range, prev: Range, http: Http = fetch): Promise<Report> {
  const dailyOf = async (r: Range): Promise<Daily[]> =>
    (await gaql(http, token, env, account.id, `SELECT segments.date, metrics.cost_micros, metrics.impressions, metrics.clicks, metrics.conversions FROM customer WHERE ${dateClause(r)} ORDER BY segments.date`, account.id))
      .map((x) => ({ date: String(x.segments?.date), spend: micros(x.metrics?.costMicros), impressions: num(x.metrics?.impressions), clicks: num(x.metrics?.clicks), conversions: x.metrics?.conversions === undefined ? null : num(x.metrics.conversions) }));

  const [daily, prevDaily, campRows] = await Promise.all([
    dailyOf(range), dailyOf(prev),
    gaql(http, token, env, account.id, `SELECT campaign.id, campaign.name, metrics.cost_micros, metrics.impressions, metrics.clicks, metrics.conversions FROM campaign WHERE ${dateClause(range)} AND campaign.status != 'REMOVED' ORDER BY metrics.cost_micros DESC LIMIT 50`, account.id),
  ]);
  const campaigns: CampaignRow[] = campRows.map((x) => ({
    id: String(x.campaign?.id), name: String(x.campaign?.name ?? x.campaign?.id), spend: micros(x.metrics?.costMicros),
    impressions: num(x.metrics?.impressions), clicks: num(x.metrics?.clicks), conversions: x.metrics?.conversions === undefined ? null : num(x.metrics.conversions),
  }));
  return {
    provider: "google-ads", accountId: account.id, accountName: account.name, currency: account.currency, range,
    totals: daily.length ? sumTotals(daily) : emptyTotals(), prevTotals: prevDaily.length ? sumTotals(prevDaily) : null,
    daily, campaigns, fetchedAt: new Date().toISOString(),
  };
}

export const googleAuthUrl = (a: { clientId: string; redirectUri: string; state: string; challenge: string }) =>
  `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: a.clientId, redirect_uri: a.redirectUri, response_type: "code", scope: GOOGLE_SCOPE, state: a.state,
    access_type: "offline", prompt: "consent", code_challenge: a.challenge, code_challenge_method: "S256",
  })}`;

async function tokenCall(http: Http, body: Record<string, string>) {
  const res = await http("https://oauth2.googleapis.com/token", {
    method: "POST", signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(body).toString(),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || typeof j.access_token !== "string") throw new AdsApiError("Google rechazó la autorización", "auth");
  return j as { access_token: string; refresh_token?: string; expires_in?: number };
}

export const googleExchange = (a: { clientId: string; clientSecret: string; code: string; redirectUri: string; verifier: string }, http: Http = fetch) =>
  tokenCall(http, { grant_type: "authorization_code", client_id: a.clientId, client_secret: a.clientSecret, code: a.code, redirect_uri: a.redirectUri, code_verifier: a.verifier });

export const googleRefresh = (a: { clientId: string; clientSecret: string; refreshToken: string }, http: Http = fetch) =>
  tokenCall(http, { grant_type: "refresh_token", client_id: a.clientId, client_secret: a.clientSecret, refresh_token: a.refreshToken });
