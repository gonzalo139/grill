"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { PLANS, type PlanId } from "@/lib/plans";

const Email = z.string().trim().toLowerCase().email().max(200);

async function ctx(f: FormData) {
  const projectId = String(f.get("projectId") ?? "").slice(0, 60);
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");
  const { data: project } = await db.from("projects").select("id, owner_id").eq("id", projectId).maybeSingle();
  if (!project) redirect("/projects");
  const back = (q = "") => { revalidatePath(`/p/${projectId}/equipo`); redirect(`/p/${projectId}/equipo${q}`); };
  return { db, user, project, projectId, back, isOwner: project.owner_id === user.id };
}

export async function invite(f: FormData) {
  const { db, user, projectId, back, isOwner } = await ctx(f);
  if (!isOwner) back("?e=dueno");
  const email = Email.safeParse(f.get("email"));
  if (!email.success) back("?e=email");
  const addr = email.data!;
  if (addr === user.email?.toLowerCase()) back("?e=yo");
  const { data: profile } = await db.from("profiles").select("plan").eq("id", user.id).single();
  const max = PLANS[(profile?.plan ?? "free") as PlanId].members;
  const [{ count: m }, { count: i }, { data: dup }] = await Promise.all([
    db.from("project_members").select("user_id", { count: "exact", head: true }).eq("project_id", projectId),
    db.from("project_invites").select("id", { count: "exact", head: true }).eq("project_id", projectId),
    db.from("project_members").select("user_id").eq("project_id", projectId).eq("email", addr).limit(1),
  ]);
  if (dup?.length) back("?e=ya");
  if ((m ?? 0) + (i ?? 0) >= max) back("?e=limite");
  const { error } = await db.from("project_invites").insert({ project_id: projectId, email: addr, invited_by: user.id });
  back(error ? "?e=ya" : `?ok=${encodeURIComponent(addr)}`);
}

export async function revokeInvite(f: FormData) {
  const { db, projectId, back, isOwner } = await ctx(f);
  if (isOwner) await db.from("project_invites").delete().eq("id", String(f.get("id") ?? "")).eq("project_id", projectId);
  back();
}

/** El dueño quita a un miembro, o un miembro sale del proyecto (RLS lo permite en ambos casos). */
export async function removeMember(f: FormData) {
  const { db, user, projectId, back, isOwner } = await ctx(f);
  const target = String(f.get("userId") ?? "");
  if (!isOwner && target !== user.id) back();
  await db.from("project_members").delete().eq("project_id", projectId).eq("user_id", target);
  if (target === user.id && !isOwner) redirect("/projects");
  back();
}
