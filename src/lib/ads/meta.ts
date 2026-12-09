import { AdsApiError, TIMEOUT_MS, emptyTotals, num, sumTotals, type CampaignRow, type Daily, type Http, type Range, type Report } from "./types";

export const META_VERSION = process.env.META_API_VERSION || "v25.0";
const GRAPH = (v = META_VERSION) => `https://graph.facebook.com/${v}`;

/** Acciones de Meta que cuentan como resultado, en orden de prioridad (no se suman entre sí para no duplicar). */
const CONVERSION_ACTIONS = ["omni_purchase", "purchase", "lead", "onsite_conversion.lead_grouped", "complete_registration"];

type Action = { action_type: string; value: string };
export function conversionsOf(actions: Action[] | undefined): number | null {
  if (!actions?.length) return null;
  for (const t of CONVERSION_ACTIONS) {
    const a = actions.find((x) => x.action_type === t);
    if (a) return num(a.value);
  }
  return null;
}

async function graph(http: Http, url: string): Promise<any> {
  const res = await http(url, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { accept: "application/json" } });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.error) {
    const code = j.error?.code;
    if (code === 190 || code === 102 || res.status === 401) throw new AdsApiError("La autorización de Meta venció o fue revocada", "auth");
    if (code === 4 || code === 17 || code === 32 || code === 613) throw new AdsApiError("Meta limitó temporalmente las consultas. Probá en unos minutos", "rate");
    if (code === 10 || code === 200 || code === 294 || res.status === 403) throw new AdsApiError("Tu usuario no tiene permiso para leer esa cuenta publicitaria", "auth");
    throw new AdsApiError("Meta devolvió un error al consultar los datos");
  }
  return j;
}

async function allPages(http: Http, first: string): Promise<any[]> {
  const out: any[] = [];
  let url: string | undefined = first;
  for (let i = 0; i < 10 && url; i++) { // tope de páginas: nunca un bucle sin fin
    const j = await graph(http, url);
    out.push(...(j.data ?? []));
    url = j.paging?.next;
  }
  return out;
}

const qs = (o: Record<string, string>) => new URLSearchParams(o).toString();

export async function listMetaAccounts(token: string, http: Http = fetch) {
  const rows = await allPages(http, `${GRAPH()}/me/adaccounts?${qs({ fields: "account_id,name,currency,account_status", limit: "100", access_token: token })}`);
  return rows.map((r) => ({ id: String(r.account_id), name: String(r.name ?? r.account_id), currency: String(r.currency ?? "") }));
}

export async function fetchMeta(token: string, account: { id: string; name: string; currency: string }, range: Range, prev: Range, http: Http = fetch): Promise<Report> {
  const act = `act_${account.id.replace(/^act_/, "")}`;
  const base = (r: Range, extra: Record<string, string>) =>
    `${GRAPH()}/${act}/insights?${qs({ time_range: JSON.stringify({ since: r.from, until: r.to }), limit: "500", access_token: token, ...extra })}`;
  const metrics = "spend,impressions,clicks,actions";

  const dailyOf = async (r: Range): Promise<Daily[]> =>
    (await allPages(http, base(r, { level: "account", time_increment: "1", fields: `date_start,${metrics}` })))
      .map((x) => ({ date: String(x.date_start), spend: num(x.spend), impressions: num(x.impressions), clicks: num(x.clicks), conversions: conversionsOf(x.actions) }))
      .sort((a, b) => a.date.localeCompare(b.date));

  const [daily, prevDaily, campRows] = await Promise.all([
    dailyOf(range), dailyOf(prev),
    allPages(http, base(range, { level: "campaign", fields: `campaign_id,campaign_name,${metrics}` })),
  ]);
  const campaigns: CampaignRow[] = campRows
    .map((x) => ({ id: String(x.campaign_id), name: String(x.campaign_name ?? x.campaign_id), spend: num(x.spend), impressions: num(x.impressions), clicks: num(x.clicks), conversions: conversionsOf(x.actions) }))
    .sort((a, b) => b.spend - a.spend).slice(0, 50);

  return {
    provider: "meta-ads", accountId: account.id, accountName: account.name, currency: account.currency, range,
    totals: daily.length ? sumTotals(daily) : emptyTotals(), prevTotals: prevDaily.length ? sumTotals(prevDaily) : null,
    daily, campaigns, fetchedAt: new Date().toISOString(),
  };
}

/** Intercambia el código de Facebook Login por un token de larga duración (~60 días). */
export async function metaExchange(a: { appId: string; appSecret: string; code: string; redirectUri: string }, http: Http = fetch) {
  const short = await graph(http, `${GRAPH()}/oauth/access_token?${qs({ client_id: a.appId, client_secret: a.appSecret, redirect_uri: a.redirectUri, code: a.code })}`);
  const long = await graph(http, `${GRAPH()}/oauth/access_token?${qs({ grant_type: "fb_exchange_token", client_id: a.appId, client_secret: a.appSecret, fb_exchange_token: short.access_token })}`);
  return { access_token: String(long.access_token), expires_at: typeof long.expires_in === "number" ? new Date(Date.now() + long.expires_in * 1000) : null };
}

export const metaAuthUrl = (a: { appId: string; redirectUri: string; state: string }) =>
  `https://www.facebook.com/${META_VERSION}/dialog/oauth?${qs({ client_id: a.appId, redirect_uri: a.redirectUri, state: a.state, scope: "ads_read", response_type: "code" })}`;
