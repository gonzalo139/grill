import { supabaseAdmin, adminConfigured } from "@/lib/supabase/admin";
import { runMission } from "@/lib/missions/engine";
import { getMission } from "@/lib/missions/templates";

export const maxDuration = 300;
const AR_OFFSET = 3 * 3600_000;

/**
 * Cron diario (vercel.json). Corre las misiones programadas que toquen hoy. Usa la clave de servicio, así que
 * valida a mano: el dueño del proyecto es quien programó, y su plan debe permitirlo. Procesa de a una y corta antes del límite.
 */
export async function GET(req: Request) {
  if (!adminConfigured()) return Response.json({ error: "No configurado" }, { status: 503 });
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return Response.json({ error: "No autorizado" }, { status: 401 });
  const db = supabaseAdmin();
  const started = Date.now();
  const weekday = new Date(Date.now() - AR_OFFSET).getUTCDay();
  const sixDays = new Date(Date.now() - 6 * 86_400_000).toISOString();
  const { data: due } = await db.from("mission_schedules").select("project_id, template, user_id, last_run_at").eq("enabled", true).eq("weekday", weekday).limit(50);
  const ran: string[] = [], skipped: string[] = [];
  for (const s of due ?? []) {
    if (Date.now() - started > 150_000) { skipped.push(`${s.project_id}:${s.template}:tiempo`); continue; } // una misión puede tardar ~2 min: el resto, mañana o al próximo ciclo
    if (s.last_run_at && s.last_run_at > sixDays) continue;
    if (!getMission(s.template)) continue;
    const { data: project } = await db.from("projects").select("id, owner_id").eq("id", s.project_id).maybeSingle();
    const { data: profile } = await db.from("profiles").select("plan").eq("id", s.user_id).maybeSingle();
    if (!project || project.owner_id !== s.user_id || !profile || profile.plan === "free") { skipped.push(`${s.project_id}:${s.template}:no permitido`); continue; }
    await db.from("mission_schedules").update({ last_run_at: new Date().toISOString() }).eq("project_id", s.project_id).eq("template", s.template); // antes de correr: evita duplicados si el cron reintenta
    const r = await runMission({ db, userId: s.user_id, projectId: s.project_id, templateId: s.template, source: "auto" });
    (r.ok ? ran : skipped).push(`${s.project_id}:${s.template}:${r.ok ? "ok" : r.error}`);
  }
  return Response.json({ weekday, ran: ran.length, skipped });
}
