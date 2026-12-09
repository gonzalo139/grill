import type { SupabaseClient } from "@supabase/supabase-js";
import { MISSIONS } from "./templates";

/** Lo que el equipo hizo últimamente, para que Brío en el chat pueda hablar de ello. Vacío si no hubo nada. */
export async function recentWorkContext(db: SupabaseClient, projectId: string) {
  const [{ data: missions }, { data: items }] = await Promise.all([
    db.from("mission_runs").select("template, source, report, created_at").eq("project_id", projectId).eq("status", "done").order("created_at", { ascending: false }).limit(2),
    db.from("content_items").select("status").eq("project_id", projectId),
  ]);
  const parts: string[] = [];
  for (const r of missions ?? []) {
    const name = MISSIONS.find((m) => m.id === r.template)?.name ?? r.template;
    const when = new Date(r.created_at).toLocaleDateString("es-AR", { timeZone: "America/Argentina/Buenos_Aires" });
    parts.push(`- ${name} (${when}, ${r.source === "auto" ? "programada" : "a pedido"}):\n${String(r.report).slice(0, 1800)}`);
  }
  const n = (s: string) => (items ?? []).filter((i) => i.status === s).length;
  const cola = items?.length ? `Cola de contenido: ${n("borrador")} borradores, ${n("lista")} listas, ${n("aprobada")} aprobadas, ${n("publicada")} publicadas.` : "";
  if (!parts.length && !cola) return "";
  return `\n\nTRABAJO RECIENTE DEL EQUIPO (misiones ya ejecutadas; el detalle completo está en la pestaña Misiones. Si te preguntan qué hizo el equipo, basa tu respuesta en esto y no inventes nada más):\n${parts.join("\n\n") || "Todavía no se ejecutó ninguna misión."}\n${cola}`;
}
