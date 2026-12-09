import type { SupabaseClient } from "@supabase/supabase-js";

const MAX_DOCS_IN_CONTEXT = 8;

/** Construye el bloque de contexto del Cerebro para inyectar en el system prompt. */
export async function brainContext(db: SupabaseClient, projectId: string) {
  const { data } = await db.from("brain_profile").select("*").eq("project_id", projectId).maybeSingle();
  const { data: docs } = await db.from("brain_docs").select("title, summary")
    .eq("project_id", projectId).not("summary", "is", null)
    .order("created_at", { ascending: false }).limit(MAX_DOCS_IN_CONTEXT);

  const docsBlock = docs?.length
    ? "\n\nDOCUMENTOS DEL NEGOCIO (resúmenes; úsalos como datos reales y no inventes lo que no dicen):\n" +
      docs.map((d) => `### ${d.title || "Documento"}\n${d.summary}`).join("\n\n")
    : "";

  if (!data) {
    return "El Cerebro de este proyecto está vacío. Pide al usuario datos de su oferta, cliente y voz de marca." + docsBlock;
  }
  const f = (k: string, v?: string | null) => `- ${k}: ${v?.trim() || "(sin completar)"}`;
  return [
    "CONTEXTO DEL NEGOCIO (Cerebro):",
    f("Oferta", data.offer), f("Cliente", data.audience), f("Voz de marca", data.brand_voice),
    f("Competencia", data.competitors), f("Objetivos", data.goals),
  ].join("\n") + docsBlock;
}
