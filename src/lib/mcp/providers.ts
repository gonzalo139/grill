/** Servidores MCP remotos que Brío sabe conectar. Agregar uno nuevo = agregar una entrada. */
export type McpProvider = {
  id: string;
  name: string;
  /** URL del servidor MCP remoto (HTTPS). */
  url: string;
  description: string;
  /** Aviso de costo o riesgo que el usuario debe aceptar antes de usarlo. */
  costNote: string;
  /** Qué hay que tener en la cuenta del proveedor. */
  requirement: string;
  /** "studio": genera contenido y puede gastar créditos (pide confirmación). "reports": solo lectura. */
  kind: "studio" | "reports";
  /** Permisos OAuth que se piden. En "reports" solo de lectura: el token no puede modificar nada aunque haya un error. */
  scopes: string[];
  /** false si el servidor no entrega refresh token: al vencer, hay que reconectar. */
  refresh: boolean;
};

export const MCP_PROVIDERS: McpProvider[] = [
  {
    id: "higgsfield",
    name: "Higgsfield",
    url: "https://mcp.higgsfield.ai/mcp",
    description: "Genera imágenes y videos con IA desde Brío.",
    costNote: "Cada generación consume créditos de tu cuenta de Higgsfield, no de tu plan de Brío.",
    requirement: "Necesitás una cuenta de Higgsfield con suscripción paga.",
    kind: "studio",
    scopes: ["openid", "email", "offline_access"],
    refresh: true,
  },
  {
    id: "meta-ads",
    name: "Meta Ads",
    url: "https://mcp.facebook.com/ads",
    description: "Lee los resultados de tus campañas de Facebook e Instagram y Dante te explica qué hacer.",
    costNote: "Solo lectura: Brío no puede crear, cambiar ni pausar campañas, ni gastar presupuesto.",
    requirement: "Necesitás una cuenta publicitaria de Meta con acceso de tu usuario de Facebook.",
    kind: "reports",
    scopes: ["ads_read"],
    refresh: false,
  },
];

export const getProvider = (id: string) => MCP_PROVIDERS.find((p) => p.id === id);
