"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { adminConfigured } from "@/lib/supabase/admin";
import { getMission } from "@/lib/missions/templates";

/** Programa o desprograma una misión semanal. Solo el dueño del proyecto, y solo en planes pagos. */
export async function setSchedule(f: FormData) {
  const projectId = String(f.get("projectId") ?? ""), template = String(f.get("template") ?? "");
  const on = f.get("on") === "1";
  const weekday = Math.min(6, Math.max(0, Number(f.get("weekday") ?? 1) || 0));
  const back = (q = "") => { revalidatePath(`/p/${projectId}/misiones`); redirect(`/p/${projectId}/misiones${q}`); };
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");
  const { data: project } = await db.from("projects").select("id, owner_id").eq("id", projectId).maybeSingle();
  if (!project || project.owner_id !== user.id || !getMission(template)) back("?e=dueno");
  if (on) {
    if (!adminConfigured()) back("?e=config");
    const { data: profile } = await db.from("profiles").select("plan").eq("id", user.id).single();
    if (profile?.plan === "free") back("?e=plan");
    await db.from("mission_schedules").upsert({ project_id: projectId, template, user_id: user.id, weekday, enabled: true }, { onConflict: "project_id,template" });
  } else {
    await db.from("mission_schedules").delete().eq("project_id", projectId).eq("template", template);
  }
  back();
}
