import { supabaseAdmin, adminConfigured } from "@/lib/supabase/admin";
import { runMission } from "@/lib/missions/engine";
import { getMission } from "@/lib/missions/templates";
import { PLANS, type PlanId } from "@/lib/plans";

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
  const now = Date.now();
  const { data: all } = await db.from("mission_schedules").select("project_id, template, user_id, last_run_at, weekday, frequency").eq("enabled", true).limit(100);
  // Diarias: si pasaron ~20 h desde la última. Semanales: el día elegido y si pasaron 6 días.
  const due = (all ?? []).filter((s) => s.frequency === "daily"
    ? !s.last_run_at || now - Date.parse(s.last_run_at) > 20 * 3600_000
    : s.weekday === weekday && (!s.last_run_at || now - Date.parse(s.last_run_at) > 6 * 86_400_000));
  const monthStart = new Date(Date.UTC(new Date(now - AR_OFFSET).getUTCFullYear(), new Date(now - AR_OFFSET).getUTCMonth(), 1) + AR_OFFSET).toISOString();
  const ran: string[] = [], skipped: string[] = [];
  for (const s of due) {
    if (Date.now() - started > 150_000) { skipped.push(`${s.project_id}:${s.template}:tiempo`); continue; } // una misión puede tardar ~2 min: el resto, mañana o al próximo ciclo
    if (!getMission(s.template)) continue;
    const { data: project } = await db.from("projects").select("id, owner_id").eq("id", s.project_id).maybeSingle();
    const { data: profile } = await db.from("profiles").select("plan").eq("id", s.user_id).maybeSingle();
    if (!project || project.owner_id !== s.user_id || !profile || profile.plan === "free") { skipped.push(`${s.project_id}:${s.template}:no permitido`); continue; }
    // Tope del trabajo automático: hasta la mitad del cupo de IA del mes, para que el uso a pedido siempre tenga lugar
    const { data: autoRuns } = await db.from("mission_runs").select("cost_usd").eq("user_id", s.user_id).eq("source", "auto").gte("created_at", monthStart);
    const autoSpent = (autoRuns ?? []).reduce((a, r) => a + Number(r.cost_usd), 0);
    if (autoSpent >= PLANS[profile.plan as PlanId].budgetUsd * 0.5) { skipped.push(`${s.project_id}:${s.template}:tope mensual automático`); continue; }
    // Sin datos de anuncios no hay nada que revisar: no se gasta
    if (s.template === "anuncios") {
      const { count } = await db.from("ad_snapshots").select("id", { count: "exact", head: true }).eq("project_id", s.project_id);
      if (!count) { skipped.push(`${s.project_id}:${s.template}:sin datos de anuncios`); continue; }
    }
    await db.from("mission_schedules").update({ last_run_at: new Date().toISOString() }).eq("project_id", s.project_id).eq("template", s.template); // antes de correr: evita duplicados si el cron reintenta
    const r = await runMission({ db, userId: s.user_id, projectId: s.project_id, templateId: s.template, source: "auto" });
    (r.ok ? ran : skipped).push(`${s.project_id}:${s.template}:${r.ok ? "ok" : r.error}`);
  }
  return Response.json({ weekday, ran: ran.length, skipped });
}
