"use server";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";

const MAX_OUTPUT = 100_000;

/** Guarda la versión editada a mano de un resultado. RLS limita a proyectos propios. */
export async function updateRun(projectId: string, runId: string, output: string): Promise<{ ok: boolean }> {
  const text = output.trim().slice(0, MAX_OUTPUT);
  if (!text) return { ok: false };
  const db = await supabaseServer();
  const { data } = await db.from("task_runs")
    .update({ output: text, edited_at: new Date().toISOString() })
    .eq("id", runId).eq("project_id", projectId).select("id");
  if (!data?.length) return { ok: false };
  revalidatePath(`/p/${projectId}`, "layout");
  return { ok: true };
}

export async function setFavorite(projectId: string, runId: string, favorite: boolean): Promise<{ ok: boolean }> {
  const db = await supabaseServer();
  const { data } = await db.from("task_runs").update({ favorite })
    .eq("id", runId).eq("project_id", projectId).select("id");
  if (!data?.length) return { ok: false };
  revalidatePath(`/p/${projectId}/biblioteca`);
  return { ok: true };
}
