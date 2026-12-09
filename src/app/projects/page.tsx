import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { PLANS, type PlanId } from "@/lib/plans";
import { signOut } from "../login/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { Logo } from "@/components/avatar";
import { acceptInvites } from "@/lib/team";

async function createProject(form: FormData) {
  "use server";
  const name = String(form.get("name") ?? "").trim().slice(0, 80);
  if (!name) return;
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await db.from("profiles").select("plan").eq("id", user.id).single();
  const { count } = await db.from("projects").select("id", { count: "exact", head: true }).eq("owner_id", user.id);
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
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");
  const joined = await acceptInvites(db, user);
  const { data: projects } = await db.from("projects").select("id, name, owner_id").order("created_at", { ascending: false });
  return (
    <main className="page">
      <header className="flex items-center justify-between">
        <span className="flex items-center gap-3"><Logo size={32} /><h1 className="h1">Tus proyectos</h1></span>
        <span className="flex gap-2">
          <Link href="/conexiones" className="btn-secondary btn-sm">Conexiones</Link>
          <Link href="/plan" className="btn-secondary btn-sm">Mi plan</Link>
          <form action={signOut}><button className="btn-secondary btn-sm">Salir</button></form>
        </span>
      </header>
      {joined > 0 && <p role="status" className="alert-info">Te sumaron a {joined} {joined === 1 ? "proyecto compartido" : "proyectos compartidos"}.</p>}
      {error === "limit" && <p role="alert" className="alert-error">Llegaste al límite de proyectos de tu plan.</p>}
      <form action={createProject} className="card flex gap-2 p-3">
        <input name="name" required placeholder="Nombre del nuevo proyecto" className="input flex-1" />
        <button className="btn-primary">Crear proyecto</button>
      </form>
      {!projects?.length && <p className="muted text-center">Todavía no tienes proyectos. Crea el primero para armar su Cerebro.</p>}
      <ul className="space-y-3">
        {projects?.map((p) => (
          <li key={p.id} className="card space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-lg font-semibold">{p.name}{p.owner_id !== user.id && <span className="ml-2 rounded-full bg-sky-100 px-2 py-0.5 align-middle text-xs font-medium text-sky-800">Compartido contigo</span>}</span>
              <span className="flex gap-2">
                <Link href={`/p/${p.id}`} className="btn-primary btn-sm">Chat</Link>
                <Link href={`/p/${p.id}/tareas`} className="btn-secondary btn-sm">Tareas</Link>
                <Link href={`/p/${p.id}/flujos`} className="btn-secondary btn-sm">Flujos</Link>
                <Link href={`/p/${p.id}/brain`} className="btn-secondary btn-sm">Cerebro</Link>
                <Link href={`/p/${p.id}/equipo`} className="btn-secondary btn-sm">Equipo</Link>
              </span>
            </div>
            {p.owner_id === user.id && <div className="flex flex-wrap items-center gap-3 border-t border-stone-100 pt-3">
              <form action={renameProject} className="flex gap-2">
                <input type="hidden" name="id" value={p.id} />
                <input name="name" defaultValue={p.name} required className="input !w-48 !py-1.5" />
                <button className="btn-secondary btn-sm">Renombrar</button>
              </form>
              <form action={deleteProject}>
                <input type="hidden" name="id" value={p.id} />
                <ConfirmButton message={`¿Borrar "${p.name}"? Se eliminan su Cerebro, conversaciones y resultados. No se puede deshacer.`}
                  className="btn-danger btn-sm">Borrar</ConfirmButton>
              </form>
            </div>}
          </li>
        ))}
      </ul>
    </main>
  );
}
