/**
 * Generación de imágenes con Nano Banana (Gemini API, "Interactions API").
 * Se llama con la clave del servidor (GEMINI_API_KEY): el costo lo paga Brío, por eso se limita por plan (PLANS.credits).
 * Formato tomado de la documentación oficial; sin probar contra la API real (hacía falta una clave).
 */
export const IMAGE_MODEL = () => process.env.GEMINI_IMAGE_MODEL || "gemini-nano-banana-3";
export const geminiConfigured = () => !!process.env.GEMINI_API_KEY;

import { ASPECTS, type Aspect, type VideoAspect } from "./gemini-shared";
export { ASPECTS };
export type { Aspect };

export class GeminiError extends Error {
  constructor(public kind: "config" | "auth" | "rate" | "blocked" | "other", message: string) { super(message); }
}

type Step = { type?: string; content?: { type?: string; data?: string; mime_type?: string }[] };

export async function generateImage(
  prompt: string, aspect: Aspect, fetcher: typeof fetch = fetch,
): Promise<{ bytes: Buffer; mime: string; model: string }> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new GeminiError("config", "Falta GEMINI_API_KEY");
  const model = IMAGE_MODEL();
  let res: Response;
  try {
    res = await fetcher("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key, "Api-Revision": process.env.GEMINI_API_REVISION || "2026-05-20" },
      body: JSON.stringify({ model, input: [{ type: "text", text: prompt }], response_format: { type: "image", mime_type: "image/png", aspect_ratio: aspect, image_size: "1K" } }),
      signal: AbortSignal.timeout(100_000),
    });
  } catch { throw new GeminiError("other", "No se pudo contactar al servicio de imágenes"); }
  if (res.status === 401 || res.status === 403) throw new GeminiError("auth", "La clave de Gemini no es válida o no tiene acceso");
  if (res.status === 429) throw new GeminiError("rate", "El servicio de imágenes está saturado");
  if (!res.ok) throw new GeminiError("other", `El servicio de imágenes respondió ${res.status}`);
  const j = (await res.json().catch(() => null)) as { steps?: Step[] } | null;
  const img = (j?.steps ?? []).filter((s) => s.type === "model_output").flatMap((s) => s.content ?? []).find((c) => c.type === "image" && c.data);
  if (!img?.data) throw new GeminiError("blocked", "No se generó la imagen (el pedido pudo ser rechazado por las políticas de contenido). Probá describirlo distinto.");
  return { bytes: Buffer.from(img.data, "base64"), mime: img.mime_type || "image/png", model };
}

export const VIDEO_MODEL = () => process.env.GEMINI_VIDEO_MODEL || "gemini-omni-1.2-flash";

/**
 * Video con Gemini Omni (Interactions API). La llamada es síncrona y devuelve el mp4 en base64.
 * Sin probar contra la API real. Google avisa que los videos de más de ~4 MB conviene pedirlos por URI; aquí se recibe en línea.
 */
export async function generateVideo(
  prompt: string, aspect: VideoAspect, seconds: number, fetcher: typeof fetch = fetch,
): Promise<{ bytes: Buffer; mime: string; model: string }> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new GeminiError("config", "Falta GEMINI_API_KEY");
  const model = VIDEO_MODEL();
  let res: Response;
  try {
    res = await fetcher("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ model, input: prompt, response_format: { type: "video", aspect_ratio: aspect, duration: `${seconds}s`, resolution: "720p" } }),
      signal: AbortSignal.timeout(280_000),
    });
  } catch { throw new GeminiError("other", "No se pudo contactar al servicio de video (puede haber tardado demasiado)"); }
  if (res.status === 401 || res.status === 403) throw new GeminiError("auth", "La clave de Gemini no es válida o no tiene acceso");
  if (res.status === 429) throw new GeminiError("rate", "El servicio de video está saturado");
  if (!res.ok) throw new GeminiError("other", `El servicio de video respondió ${res.status}`);
  const j = (await res.json().catch(() => null)) as { steps?: Step[] } | null;
  const vid = (j?.steps ?? []).filter((s) => s.type === "model_output").flatMap((s) => s.content ?? []).find((c) => c.type === "video" && c.data);
  if (!vid?.data) throw new GeminiError("blocked", "No se generó el video (el pedido pudo ser rechazado por las políticas de contenido). Probá describirlo distinto.");
  return { bytes: Buffer.from(vid.data, "base64"), mime: vid.mime_type || "video/mp4", model };
}
