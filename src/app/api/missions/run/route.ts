import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { runMission } from "@/lib/missions/engine";
import { getMission } from "@/lib/missions/templates";

export const maxDuration = 300;
const Body = z.object({ projectId: z.string().uuid(), template: z.string() });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !getMission(parsed.data.template)) return Response.json({ error: "Solicitud inválida" }, { status: 400 });
  const { projectId, template } = parsed.data;
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return Response.json({ error: "No autenticado" }, { status: 401 });
  const { data: project } = await db.from("projects").select("id").eq("id", projectId).maybeSingle();
  if (!project) return Response.json({ error: "Proyecto no encontrado" }, { status: 404 });
  // Una misión a la vez por proyecto (las que llevan más de 8 minutos se consideran caídas)
  const { data: running } = await db.from("mission_runs").select("id").eq("project_id", projectId).eq("status", "running").gte("created_at", new Date(Date.now() - 8 * 60_000).toISOString()).limit(1);
  if (running?.length) return Response.json({ error: "Ya hay una misión en marcha en este proyecto. Esperá a que termine." }, { status: 409 });
  const r = await runMission({ db, userId: user.id, projectId, templateId: template, source: "manual" });
  return r.ok ? Response.json({ runId: r.runId }) : Response.json({ error: r.error, runId: r.runId }, { status: 422 });
}
