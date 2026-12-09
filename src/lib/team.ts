import type { SupabaseClient, User } from "@supabase/supabase-js";

/** Convierte en membresías las invitaciones pendientes dirigidas al correo de esta persona. Devuelve cuántas aceptó. */
export async function acceptInvites(db: SupabaseClient, user: User): Promise<number> {
  const email = user.email?.toLowerCase();
  if (!email) return 0;
  const { data: invites } = await db.from("project_invites").select("id, project_id").eq("email", email);
  let n = 0;
  for (const inv of invites ?? []) {
    const { error } = await db.from("project_members").upsert({ project_id: inv.project_id, user_id: user.id, email }, { onConflict: "project_id,user_id", ignoreDuplicates: true });
    if (!error) { await db.from("project_invites").delete().eq("id", inv.id); n++; }
  }
  return n;
}
