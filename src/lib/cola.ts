import { z } from "zod";

export const STATUSES = [
  { id: "borrador", label: "Borradores", hint: "Ideas por trabajar" },
  { id: "lista", label: "Listas para aprobar", hint: "Con epígrafe y hashtags" },
  { id: "aprobada", label: "Aprobadas", hint: "Esperando su fecha" },
  { id: "publicada", label: "Publicadas", hint: "Ya salieron" },
] as const;
export type Status = (typeof STATUSES)[number]["id"];

export const NETWORKS = [
  { id: "instagram", label: "Instagram" }, { id: "facebook", label: "Facebook" }, { id: "tiktok", label: "TikTok" },
  { id: "linkedin", label: "LinkedIn" }, { id: "youtube", label: "YouTube" }, { id: "x", label: "X" }, { id: "otra", label: "Otra" },
] as const;
export const FORMATS = [
  { id: "post", label: "Publicación" }, { id: "carrusel", label: "Carrusel" }, { id: "reel", label: "Reel / video corto" },
  { id: "historia", label: "Historia" }, { id: "articulo", label: "Artículo" },
] as const;

/** La cola trabaja en hora de Argentina (UTC-3, sin horario de verano). */
export const TZ = "America/Argentina/Buenos_Aires";
export const fromLocalInput = (v: string): string | null => {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return null;
  const d = new Date(`${v}:00-03:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};
export const toLocalInput = (iso: string | null): string => {
  if (!iso) return "";
  const d = new Date(new Date(iso).getTime() - 3 * 3600_000);
  return d.toISOString().slice(0, 16);
};
export const fmtWhen = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("es-AR", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "Sin fecha";

const oneOf = <T extends readonly { id: string; label: string }[]>(list: T, fallback: string) => z.string().transform((v) => {
  const t = v.toLowerCase();
  return list.find((x) => x.id === t)?.id ?? list.find((x) => t.includes(x.id) || t.includes(x.label.toLowerCase().split(" ")[0]))?.id ?? fallback; // "Carrusel (6 láminas)" -> carrusel
});

/** Pieza propuesta por Noa al armar la cola desde un calendario o una lista de ideas. */
/** El modelo a veces entrega listas donde esperamos texto (p. ej. hashtags): se unen. */
const txt = (max: number) => z.preprocess((v) => (Array.isArray(v) ? v.join(" ") : v), z.string().transform((x) => x.trim().slice(0, max))).optional().default("");

export const PlanItem = z.object({
  title: z.string().transform((x) => x.trim().slice(0, 120)).pipe(z.string().min(1)),
  network: oneOf(NETWORKS, "instagram").optional().default("instagram"),
  format: oneOf(FORMATS, "post").optional().default("post"),
  caption: txt(3000),
  hashtags: txt(500),
  notes: txt(1500),
});
export const Plan = z.object({ items: z.array(PlanItem).min(1).max(20) });

/** Extrae el JSON de una respuesta del modelo (puede venir con ```json … ```). */
export function parsePlan(text: string) {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const raw = JSON.parse(m[0]);
    if (!Array.isArray(raw?.items)) return null;
    // Pieza por pieza: una mal formada no tira abajo las demás
    const items = (raw.items as unknown[]).slice(0, 20).flatMap((i) => { const r = PlanItem.safeParse(i); return r.success ? [r.data] : []; });
    return items.length ? items : null;
  } catch { return null; }
}

export const Prepared = z.object({
  caption: z.string().trim().min(1).max(3000),
  hashtags: z.string().trim().max(500).optional().default(""),
  best_time: z.string().trim().max(300).optional().default(""),
  alt_text: z.string().trim().max(500).optional().default(""),
  missing: z.string().trim().max(500).optional().default(""),
});
export function parsePrepared(text: string) {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try { const r = Prepared.safeParse(JSON.parse(m[0])); return r.success ? r.data : null; } catch { return null; }
}
