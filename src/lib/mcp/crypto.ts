import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/** Clave de 32 bytes en base64 (variable MCP_TOKEN_KEY). Generar: node -e "console.log(require('crypto').randomBytes(32).toString('base64'))" */
function key(): Buffer | null {
  const raw = process.env.MCP_TOKEN_KEY;
  if (!raw) return null;
  const k = Buffer.from(raw, "base64");
  return k.length === 32 ? k : null;
}

export const mcpConfigured = () => key() !== null;

/** AES-256-GCM. Formato: v1.<iv>.<tag>.<datos> en base64url. */
export function encryptToken(plain: string): string {
  const k = key();
  if (!k) throw new Error("MCP_TOKEN_KEY no configurada");
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", k, iv);
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return ["v1", iv.toString("base64url"), c.getAuthTag().toString("base64url"), data.toString("base64url")].join(".");
}

export function decryptToken(stored: string): string {
  const k = key();
  if (!k) throw new Error("MCP_TOKEN_KEY no configurada");
  const [v, iv, tag, data] = stored.split(".");
  if (v !== "v1" || !iv || !tag || !data) throw new Error("Token con formato inválido");
  const d = createDecipheriv("aes-256-gcm", k, Buffer.from(iv, "base64url"));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([d.update(Buffer.from(data, "base64url")), d.final()]).toString("utf8");
}
