import { AdsApiError, TIMEOUT_MS, emptyTotals, num, sumTotals, type CampaignRow, type Daily, type Http, type Range, type Report } from "./types";

const API = "https://api.ads.openai.com/v1";

async function call(http: Http, key: string, path: string, params: [string, string][] = []): Promise<any> {
  const u = new URL(API + path);
  for (const [k, v] of params) u.searchParams.append(k, v);
  const res = await http(u, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { authorization: `Bearer ${key}`, accept: "application/json" } });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) throw new AdsApiError("La clave de OpenAI Ads no es válida o fue revocada", "auth");
    if (res.status === 403) throw new AdsApiError("La clave no tiene permiso de lectura sobre la cuenta", "auth");
    if (res.status === 429) throw new AdsApiError("OpenAI Ads limitó temporalmente las consultas. Probá en unos minutos", "rate");
    const e = new AdsApiError("OpenAI Ads devolvió un error al consultar los datos"); (e as any).status = res.status; throw e;
  }
  return j;
}

/** Verifica la clave y devuelve la cuenta publicitaria a la que pertenece (cada clave es de una sola cuenta). */
export async function openaiAccount(key: string, http: Http = fetch) {
  const j = await call(http, key, "/ad_account");
  return { id: String(j.id), name: String(j.name ?? j.id), currency: String(j.currency_code ?? "USD"), timezone: String(j.timezone ?? "UTC") };
}

const rangeParam = (r: Range, tz: string) => JSON.stringify({ type: "date_range", since: r.from, until: r.to, timezone: tz });

async function insights(http: Http, key: string, level: "ad_account" | "campaign", granularity: "daily" | "none", r: Range, tz: string, withConversions: boolean) {
  const fields = [...(level === "campaign" ? ["campaign_id", "campaign_name"] : []), ...(granularity === "daily" ? ["readable_time"] : []), "impressions", "clicks", "spend", ...(withConversions ? ["conversions"] : [])];
  const out: any[] = [];
  let after: string | undefined;
  for (let i = 0; i < 10; i++) { // tope de páginas
    const params: [string, string][] = [
      ["aggregation_level", level], ["time_granularity", granularity], ["time_ranges[]", rangeParam(r, tz)], ["limit", "500"],
      ...fields.map((f): [string, string] => ["fields[]", f]), ...(after ? [["after", after] as [string, string]] : []),
    ];
    const j = await call(http, key, "/ad_account/insights", params);
    out.push(...(j.data ?? []));
    if (!j.has_more || !j.last_id) break;
    after = String(j.last_id);
  }
  return out;
}

// Las filas pueden venir con la clave plana (spend) o prefijada por entidad (campaign_spend): se aceptan ambas.
const pick = (row: any, name: string, prefix: string) => row[name] ?? row[`${prefix}_${name}`];
const dateOf = (row: any): string => {
  const t = String(row.readable_time ?? "");
  if (/^\d{4}-\d{2}-\d{2}/.test(t)) return t.slice(0, 10);
  return typeof row.start_time === "number" ? new Date(row.start_time * 1000).toISOString().slice(0, 10) : t;
};

export async function fetchOpenAI(key: string, account: { id: string; name: string; currency: string; timezone: string }, range: Range, prev: Range, http: Http = fetch): Promise<Report> {
  // Las métricas de conversión exigen un píxel configurado: si la cuenta no lo soporta (400), se reintenta sin ellas
  const run = async <T,>(fn: (conv: boolean) => Promise<T>): Promise<T> => {
    try { return await fn(true); } catch (e) { if ((e as any)?.status === 400) return fn(false); throw e; }
  };
  const dailyOf = (r: Range) => run(async (conv) =>
    (await insights(http, key, "ad_account", "daily", r, account.timezone, conv)).map((x): Daily => ({
      date: dateOf(x), spend: num(pick(x, "spend", "ad_account")), impressions: num(pick(x, "impressions", "ad_account")), clicks: num(pick(x, "clicks", "ad_account")),
      conversions: pick(x, "conversions", "ad_account") == null ? null : num(pick(x, "conversions", "ad_account")),
    })).sort((a, b) => a.date.localeCompare(b.date)));

  const [daily, prevDaily, campRows] = await Promise.all([
    dailyOf(range), dailyOf(prev),
    run((conv) => insights(http, key, "campaign", "none", range, account.timezone, conv)),
  ]);
  const campaigns: CampaignRow[] = campRows.map((x) => ({
    id: String(x.campaign_id), name: String(x.campaign_name ?? x.campaign_id), spend: num(pick(x, "spend", "campaign")),
    impressions: num(pick(x, "impressions", "campaign")), clicks: num(pick(x, "clicks", "campaign")),
    conversions: pick(x, "conversions", "campaign") == null ? null : num(pick(x, "conversions", "campaign")),
  })).sort((a, b) => b.spend - a.spend).slice(0, 50);

  return {
    provider: "openai-ads", accountId: account.id, accountName: account.name, currency: account.currency, range,
    totals: daily.length ? sumTotals(daily) : emptyTotals(), prevTotals: prevDaily.length ? sumTotals(prevDaily) : null,
    daily, campaigns, fetchedAt: new Date().toISOString(),
  };
}
