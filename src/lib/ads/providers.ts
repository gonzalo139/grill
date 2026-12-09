import { mcpConfigured } from "@/lib/mcp/crypto";

export type AdsProviderId = "meta-ads" | "google-ads" | "openai-ads";
export type AdsProvider = {
  id: AdsProviderId;
  name: string;
  description: string;
  auth: "oauth" | "apikey";
  /** Qué hay que tener en la cuenta del proveedor. */
  requirement: string;
  /** Variables de entorno del servidor necesarias (credenciales de la app de Brío ante esa plataforma). */
  env: string[];
};

export const ADS_PROVIDERS: AdsProvider[] = [
  {
    id: "meta-ads", name: "Meta Ads", auth: "oauth",
    description: "Campañas de Facebook e Instagram.",
    requirement: "Una cuenta publicitaria de Meta a la que tu usuario de Facebook tenga acceso.",
    env: ["META_APP_ID", "META_APP_SECRET"],
  },
  {
    id: "google-ads", name: "Google Ads", auth: "oauth",
    description: "Campañas de búsqueda, Display, YouTube y más.",
    requirement: "Una cuenta de Google Ads a la que tu usuario de Google tenga acceso.",
    env: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_ADS_DEVELOPER_TOKEN"],
  },
  {
    id: "openai-ads", name: "OpenAI Ads", auth: "apikey",
    description: "Anuncios en ChatGPT.",
    requirement: "Una clave de la API de Ads (Ads Manager > Configuración). Cada clave pertenece a una sola cuenta publicitaria.",
    env: [],
  },
];

export const getAdsProvider = (id: string) => ADS_PROVIDERS.find((p) => p.id === id);
/** Lista para usar en este servidor: hay clave de cifrado y están las credenciales de la plataforma. */
export const adsConfigured = (p: AdsProvider) => mcpConfigured() && p.env.every((v) => !!process.env[v]);
