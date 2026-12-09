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
  /** Permisos OAuth que se piden. */
  scopes: string[];
};

export const MCP_PROVIDERS: McpProvider[] = [
  {
    id: "higgsfield",
    name: "Higgsfield",
    url: "https://mcp.higgsfield.ai/mcp",
    description: "Genera imágenes y videos con IA desde Brío.",
    costNote: "Cada generación consume créditos de tu cuenta de Higgsfield, no de tu plan de Brío.",
    requirement: "Necesitás una cuenta de Higgsfield con suscripción paga.",
    scopes: ["openid", "email", "offline_access"],
  },
];

export const getProvider = (id: string) => MCP_PROVIDERS.find((p) => p.id === id);
