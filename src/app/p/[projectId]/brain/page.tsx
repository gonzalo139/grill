import Link from "next/link";
import { ProjectNav } from "@/components/project-nav";
import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import Anthropic from "@anthropic-ai/sdk";
import { supabaseServer } from "@/lib/supabase/server";
import { CHEAP_MODEL } from "@/lib/agents";
import { addUsage, emptyUsage, overTokenLimit, recordUsage } from "@/lib/usage";
import { ConfirmButton } from "@/components/confirm-button";

export const maxDuration = 60;

const MAX_CHARS = 60000;
const MAX_DOCS = 20;
const TEXT_EXT = /.(txt|md|markdown|csv)$/i;
const PDF_EXT = /.pdf$/i;
const MAX_PDF_BYTES = 3_500_000;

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

  const { data: docs } = await db.from("brain_docs").select("id, title, summary, created_at")
    .eq("project_id", projectId).order("created_at", { ascending: false });

  async function addDoc(form: FormData) {
    "use server";
    const db = await supabaseServer();
    const { data: { user } } = await db.auth.getUser();
    if (!user) return;
    const { count } = await db.from("brain_docs").select("id", { count: "exact", head: true }).eq("project_id", projectId);
    if ((count ?? 0) >= MAX_DOCS) return;
    if (await overTokenLimit(db, user.id)) return;

    let title = String(form.get("title") ?? "").trim().slice(0, 120);
    let text = String(form.get("text") ?? "").trim();
    const file = form.get("file");
    if (file instanceof File && file.size > 0) {
      if (PDF_EXT.test(file.name)) {
        if (file.size > MAX_PDF_BYTES) return;
        try {
          const { extractText, getDocumentProxy } = await import("unpdf");
          const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
          const { text: pdfText } = await extractText(pdf, { mergePages: true });
          text = pdfText.trim();
        } catch { return; }
      } else {
        if (!TEXT_EXT.test(file.name) || file.size > 400_000) return;
        text = (await file.text()).trim();
      }
      if (!title) title = file.name.replace(/.[^.]+$/, "");
    }
    if (text.length < 20) return;
    text = text.slice(0, MAX_CHARS);

    const anthropic = new Anthropic();
    const res = await anthropic.messages.create({
      model: CHEAP_MODEL, max_tokens: 1200,
      system: "Resumes documentos de un negocio para que un equipo de marketing los use como contexto. Responde en español, en viñetas breves, máximo 1000 caracteres. Conserva datos concretos (precios, cifras, nombres, plazos, frases de clientes, tono de voz). No inventes nada que el documento no diga.",
      messages: [{ role: "user", content: `Documento "${title || "sin título"}":

${text.slice(0, 30000)}` }],
    });
    const summary = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("").trim().slice(0, 1500);
    const usage = emptyUsage();
    addUsage(usage, res.usage);
    await recordUsage(db, { userId: user.id, projectId, model: CHEAP_MODEL, usage });
    if (!summary) return;
    await db.from("brain_docs").insert({ project_id: projectId, title: title || "Documento", content: text, summary });
    revalidatePath(`/p/${projectId}/brain`);
  }

  async function removeDoc(form: FormData) {
    "use server";
    const db = await supabaseServer();
    await db.from("brain_docs").delete().eq("id", String(form.get("id"))).eq("project_id", projectId);
    revalidatePath(`/p/${projectId}/brain`);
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

      <section className="space-y-3 border-t pt-4">
        <h2 className="text-xl font-bold">Documentos</h2>
        <p className="text-sm text-gray-500">
          Sube o pega material tuyo (lista de precios, textos de tu web, testimonios, notas). Se resume una vez y todo el equipo lo usa como contexto. Archivos PDF (con texto, hasta 3,5 MB), .txt, .md o .csv; hasta 20 documentos. Los PDF escaneados como imagen no se pueden leer.
        </p>
        <form action={addDoc} className="space-y-2">
          <input name="title" placeholder="Título (opcional)" className="w-full rounded border p-2" />
          <textarea name="text" rows={4} placeholder="Pega aquí el texto…" className="w-full rounded border p-2" />
          <input type="file" name="file" accept=".pdf,.txt,.md,.markdown,.csv" className="block text-sm" />
          <button className="rounded border px-4 py-2">Agregar documento</button>
        </form>
        <ul className="space-y-2">
          {(docs ?? []).map((d) => (
            <li key={d.id} className="rounded border p-3 text-sm">
              <div className="flex items-start justify-between gap-2">
                <span className="font-medium">{d.title}</span>
                <form action={removeDoc}>
                  <input type="hidden" name="id" value={d.id} />
                  <ConfirmButton message="¿Eliminar este documento?" className="text-xs text-red-600 underline">Eliminar</ConfirmButton>
                </form>
              </div>
              <p className="mt-1 whitespace-pre-wrap text-gray-500">{d.summary}</p>
            </li>
          ))}
        </ul>
      </section>
    </main>
    </div>
  );
}
