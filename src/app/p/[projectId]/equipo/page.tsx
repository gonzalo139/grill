import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { PLANS, PLAN_NAMES, type PlanId } from "@/lib/plans";
import { ProjectNav } from "@/components/project-nav";
import { ConfirmButton } from "@/components/confirm-button";
import { invite, removeMember, revokeInvite } from "./actions";

const MSG: Record<string, string> = {
  dueno: "Solo quien creó el proyecto puede invitar personas.",
  email: "Ese correo no parece válido.",
  yo: "Ese es tu propio correo: ya sos parte del proyecto.",
  ya: "Esa persona ya está en el proyecto o ya tiene una invitación pendiente.",
  limite: "Llegaste al máximo de personas que permite tu plan para este proyecto.",
};

export default async function Equipo({ params, searchParams }: { params: Promise<{ projectId: string }>; searchParams: Promise<{ e?: string; ok?: string }> }) {
  const { projectId } = await params;
  const sp = await searchParams;
  const db = await supabaseServer();
  const { data: project } = await db.from("projects").select("id, name, owner_id").eq("id", projectId).maybeSingle();
  if (!project) notFound();
  const { data: { user } } = await db.auth.getUser();
  const isOwner = project.owner_id === user!.id;
  const [{ data: members }, { data: invites }, { data: ownerProfile }] = await Promise.all([
    db.from("project_members").select("user_id, email, created_at").eq("project_id", projectId).order("created_at"),
    db.from("project_invites").select("id, email, created_at").eq("project_id", projectId).order("created_at"),
    isOwner ? db.from("profiles").select("plan").eq("id", user!.id).single() : Promise.resolve({ data: null }),
  ]);
  const plan = (ownerProfile?.plan ?? "free") as PlanId;
  const max = PLANS[plan].members, used = (members?.length ?? 0) + (invites?.length ?? 0);

  return (
    <div>
      <ProjectNav projectId={projectId} name={project.name} active="equipo" />
      <main className="page max-w-3xl">
        <div>
          <h1 className="h1">Equipo</h1>
          <p className="muted mt-1">Sumá a otras personas para trabajar juntas en este proyecto: comparten el Cerebro, el chat, los resultados, la cola de contenido y el Panel. Cada persona usa su propia cuenta y su propio cupo de IA. Solo quien creó el proyecto puede invitar, quitar personas o borrarlo.</p>
        </div>
        {sp.e && MSG[sp.e] && <p role="alert" className="alert-error">{MSG[sp.e]}</p>}
        {sp.ok && <p role="status" className="alert-info">Invitación creada para {sp.ok}. Pedile que se registre en Brío (o inicie sesión) con ese mismo correo: al entrar a “Tus proyectos” va a ver este proyecto. No enviamos correos automáticos.</p>}

        <section className="card space-y-3 p-5">
          <h2 className="text-lg font-semibold">Personas</h2>
          <ul className="divide-y divide-stone-100 text-sm">
            <li className="flex items-center justify-between py-2"><span>{isOwner ? "Vos" : "Dueño del proyecto"}</span><span className="rounded-full bg-brand-100 px-2 py-0.5 text-xs font-medium text-brand-800">Dueño</span></li>
            {members?.map((m) => (
              <li key={m.user_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>{m.email}{m.user_id === user!.id && " (vos)"}</span>
                {(isOwner || m.user_id === user!.id) && (
                  <form action={removeMember}><input type="hidden" name="projectId" value={projectId} /><input type="hidden" name="userId" value={m.user_id} />
                    <ConfirmButton message={isOwner ? `¿Quitar a ${m.email} del proyecto?` : "¿Salir de este proyecto? Vas a perder el acceso."} className="btn-danger btn-sm">{isOwner ? "Quitar" : "Salir del proyecto"}</ConfirmButton></form>
                )}
              </li>
            ))}
            {invites?.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>{i.email} <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">Invitación pendiente</span></span>
                {isOwner && <form action={revokeInvite}><input type="hidden" name="projectId" value={projectId} /><input type="hidden" name="id" value={i.id} /><button className="btn-secondary btn-sm">Cancelar</button></form>}
              </li>
            ))}
          </ul>
        </section>

        {isOwner && (
          <section className="card space-y-3 p-5">
            <h2 className="text-lg font-semibold">Invitar a alguien</h2>
            {max === 0 ? (
              <p className="muted">Tu plan {PLAN_NAMES[plan]} no incluye personas adicionales. Con un plan superior podés sumar equipo.</p>
            ) : (
              <form action={invite} className="flex flex-wrap items-end gap-2">
                <input type="hidden" name="projectId" value={projectId} />
                <label className="flex-1"><span className="label">Correo de la persona</span><input type="email" name="email" required maxLength={200} className="input mt-1" placeholder="nombre@empresa.com" /></label>
                <button className="btn-primary btn-sm" disabled={used >= max}>Invitar</button>
              </form>
            )}
            <p className="muted">Plan {PLAN_NAMES[plan]}: {used} de {max} lugares usados. Quien se suma puede ver y editar todo el proyecto, pero no borrarlo ni invitar a otras personas.</p>
          </section>
        )}
      </main>
    </div>
  );
}
