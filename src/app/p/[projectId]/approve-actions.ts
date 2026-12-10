"use server";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";

/** Aprobación de un clic desde las tarjetas: la pieza pasa a "aprobada" (Brío no publica solo) o se descarta. */
async function act(f: FormData, kind: "approve" | "discard") {
  const projectId = String(f.get("projectId") ?? "").slice(0, 60);
  const id = String(f.get("id") ?? "").slice(0, 60);
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user || !projectId || !id) return;
  const q = kind === "approve"
    ? db.from("content_items").update({ status: "aprobada", updated_at: new Date().toISOString() }).in("status", ["borrador", "lista"])
    : db.from("content_items").delete().in("status", ["borrador", "lista"]);
  await q.eq("id", id).eq("project_id", projectId);
  revalidatePath(`/p/${projectId}`, "layout");
}
export async function approveCard(f: FormData) { await act(f, "approve"); }
export async function discardCard(f: FormData) { await act(f, "discard"); }
