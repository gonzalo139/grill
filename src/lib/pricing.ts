/** Precios de la API de Anthropic en USD por millón de tokens (cache de modelos 5.5: lectura según tabla oficial;
 *  escritura de caché = 1,25× entrada, estimada). Si Anthropic cambia precios, se actualiza solo este archivo. */
type Rates = { input: number; output: number; cacheWrite: number; cacheRead: number };

export const RATES: Record<string, Rates> = {
  "claude-sonnet-5-5": { input: 2, output: 10, cacheWrite: 2.5, cacheRead: 0.1 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheWrite: 0.125, cacheRead: 0.01 },
};
/** Modelo desconocido: se asume el más caro conocido, para no subestimar el gasto. */
const FALLBACK = RATES["claude-sonnet-5-5"];

export type Tokens = { input: number; output: number; cacheWrite: number; cacheRead: number };

/** Costo real en USD de un evento de uso. */
export function costUsd(model: string | null | undefined, t: Tokens): number {
  const r = (model && RATES[model]) || FALLBACK;
  return (t.input * r.input + t.output * r.output + t.cacheWrite * r.cacheWrite + t.cacheRead * r.cacheRead) / 1_000_000;
}
