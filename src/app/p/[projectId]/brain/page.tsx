import Link from "next/link";
import { ProjectNav } from "@/components/project-nav";
import { notFound, redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";

const FIELDS = [
  ["offer", "Oferta", "¿Qué vendes y qué resultado obtiene el cliente?"],
  ["audience", "Cliente ideal", "¿Quién es, qué problema tiene, qué ha probado?"],
  ["brand_voice", "Voz de marca", "Tono, palabras que usas y que evitas"],
  ["competitors", "Competencia", "Quiénes son y en qué te diferencias"],
  ["goals", "Objetivos", "Qué quieres lograr en los próximos 90 días"],
] as const;

export default async function Brain({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const db = await supabaseServer();
  const { data: project } = await db.from("projects").select("id, name").eq("id", projectId).maybeSingle();
  if (!project) notFound();
  const { data: brain } = await db.from("brain_profile").select("*").eq("project_id", projectId).maybeSingle();

  async function save(form: FormData) {
    "use server";
    const db = await supabaseServer();
    const row: Record<string, string> = { project_id: projectId };
    for (const [k] of FIELDS) row[k] = String(form.get(k) ?? "").slice(0, 4000);
    await db.from("brain_profile").upsert({ ...row, updated_at: new Date().toISOString() });
    redirect(`/p/${projectId}`);
  }

  return (
    <div>
    <ProjectNav projectId={projectId} name={project.name} active="cerebro" />
    <main className="mx-auto max-w-2xl space-y-4 p-4">
      <h1 className="text-2xl font-bold">Cerebro · {project.name}</h1>
      <Link href={`/p/${projectId}?agent=lia`} className="block rounded border border-dashed p-3 text-sm">
        ¿No sabes qué poner? <span className="font-medium underline">Deja que Alma te entreviste</span> y complete el Cerebro por ti.
      </Link>
      <form action={save} className="space-y-4">
        {FIELDS.map(([key, label, hint]) => (
          <label key={key} className="block">
            <span className="font-medium">{label}</span>
            <span className="block text-sm text-gray-500">{hint}</span>
            <textarea name={key} rows={3} defaultValue={brain?.[key] ?? ""} className="mt-1 w-full rounded border p-2" />
          </label>
        ))}
        <button className="rounded bg-black px-4 py-2 text-white">Guardar y abrir chat</button>
      </form>
    </main>
    </div>
  );
}
