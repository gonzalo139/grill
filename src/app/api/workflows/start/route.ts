import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { getWorkflow } from "@/lib/workflows";

const Body = z.object({ projectId: z.string().uuid(), workflowId: z.string() });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return Response.json({ error: "Solicitud inválida" }, { status: 400 });
  const { projectId, workflowId } = parsed.data;
  if (!getWorkflow(workflowId)) return Response.json({ error: "Flujo desconocido" }, { status: 404 });

  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return Response.json({ error: "No autenticado" }, { status: 401 });
  const { data: project } = await db.from("projects").select("id").eq("id", projectId).maybeSingle();
  if (!project) return Response.json({ error: "Proyecto no encontrado" }, { status: 404 });

  const { data, error } = await db.from("workflow_runs").insert({ project_id: projectId, workflow_id: workflowId }).select("id").single();
  if (error || !data) return Response.json({ error: "No se pudo iniciar el flujo" }, { status: 500 });
  return Response.json({ id: data.id });
}
