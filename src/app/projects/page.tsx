import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { PLANS, type PlanId } from "@/lib/plans";
import { signOut } from "../login/actions";
import { ConfirmButton } from "@/components/confirm-button";

async function createProject(form: FormData) {
  "use server";
  const name = String(form.get("name") ?? "").trim().slice(0, 80);
  if (!name) return;
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await db.from("profiles").select("plan").eq("id", user.id).single();
  const { count } = await db.from("projects").select("id", { count: "exact", head: true });
  if ((count ?? 0) >= PLANS[(profile?.plan ?? "free") as PlanId].projects) redirect("/projects?error=limit");
  const { data } = await db.from("projects").insert({ name, owner_id: user.id }).select("id").single();
  revalidatePath("/projects");
  redirect(`/p/${data!.id}/brain`);
}

async function renameProject(form: FormData) {
  "use server";
  const id = String(form.get("id") ?? "");
  const name = String(form.get("name") ?? "").trim().slice(0, 80);
  if (!id || !name) return;
  const db = await supabaseServer();
  await db.from("projects").update({ name }).eq("id", id); // RLS: solo proyectos propios
  revalidatePath("/projects");
}

async function deleteProject(form: FormData) {
  "use server";
  const id = String(form.get("id") ?? "");
  if (!id) return;
  const db = await supabaseServer();
  await db.from("projects").delete().eq("id", id); // RLS: solo propios; borra en cascada Cerebro, chats y tareas
  revalidatePath("/projects");
}

export default async function Projects({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const db = await supabaseServer();
  const { data: projects } = await db.from("projects").select("id, name").order("created_at", { ascending: false });
  return (
    <main className="mx-auto max-w-2xl space-y-6 p-4">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Tus proyectos</h1>
        <form action={signOut}><button className="text-sm underline">Salir</button></form>
      </header>
      {error === "limit" && <p className="text-red-600">Llegaste al límite de proyectos de tu plan.</p>}
      <form action={createProject} className="flex gap-2">
        <input name="name" required placeholder="Nombre del proyecto" className="flex-1 rounded border p-2" />
        <button className="rounded bg-black px-4 text-white">Crear</button>
      </form>
      <ul className="space-y-2">
        {projects?.map((p) => (
          <li key={p.id} className="space-y-2 rounded border p-3">
            <div className="flex items-center justify-between">
              <span className="font-medium">{p.name}</span>
              <span className="flex gap-3 text-sm">
                <Link href={`/p/${p.id}`} className="underline">Chat</Link>
                <Link href={`/p/${p.id}/tareas`} className="underline">Tareas</Link>
                <Link href={`/p/${p.id}/brain`} className="underline">Cerebro</Link>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <form action={renameProject} className="flex gap-2">
                <input type="hidden" name="id" value={p.id} />
                <input name="name" defaultValue={p.name} required className="rounded border px-2 py-1" />
                <button className="rounded border px-2 py-1">Renombrar</button>
              </form>
              <form action={deleteProject}>
                <input type="hidden" name="id" value={p.id} />
                <ConfirmButton message={`¿Borrar "${p.name}"? Se eliminan su Cerebro, conversaciones y resultados. No se puede deshacer.`}
                  className="rounded border border-red-300 px-2 py-1 text-red-700">Borrar</ConfirmButton>
              </form>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
