import type { SupabaseClient } from "@supabase/supabase-js";

/** Construye el bloque de contexto del Cerebro para inyectar en el system prompt. */
export async function brainContext(db: SupabaseClient, projectId: string) {
  const { data } = await db.from("brain_profile").select("*").eq("project_id", projectId).maybeSingle();
  if (!data) return "El Cerebro de este proyecto está vacío. Pide al usuario datos de su oferta, cliente y voz de marca.";
  const f = (k: string, v?: string | null) => `- ${k}: ${v?.trim() || "(sin completar)"}`;
  return [
    "CONTEXTO DEL NEGOCIO (Cerebro):",
    f("Oferta", data.offer), f("Cliente", data.audience), f("Voz de marca", data.brand_voice),
    f("Competencia", data.competitors), f("Objetivos", data.goals),
  ].join("\n");
}
