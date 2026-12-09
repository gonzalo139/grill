import Link from "next/link";
import { ProjectNav } from "@/components/project-nav";
import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import Anthropic from "@anthropic-ai/sdk";
import { supabaseServer } from "@/lib/supabase/server";
import { CHEAP_MODEL } from "@/lib/agents";
import { addUsage, emptyUsage, overTokenLimit, recordUsage } from "@/lib/usage";
import { ConfirmButton } from "@/components/confirm-button";
import { BrainGraph, type Graph } from "@/components/brain-graph";
import { TEMPLATES, getTemplate } from "@/lib/templates";

// A nivel de módulo: las server actions no pueden capturar funciones de la página
const backTo = (projectId: string, code: string): never => redirect(`/p/${projectId}/brain?e=${code}`);

const ERRORS: Record<string, string> = {
  limite: "Alcanzaste el límite mensual de tu plan.",
  max: "Ya tienes 20 documentos: elimina alguno para agregar otro.",
  formato: "Formato no admitido. Usa PDF, .txt, .md o .csv.",
  grande: "El archivo es demasiado grande (PDF hasta 3,5 MB, texto hasta 400 KB).",
  pdf: "No se pudo leer el PDF. Si es un escaneo (imagen), pega el texto a mano.",
  corto: "El documento está vacío o es muy corto.",
  resumen: "No se pudo generar el resumen. Inténtalo de nuevo.",
  vacio: "Completa al menos un campo del Cerebro antes de generar el mapa.",
};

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

export default async function Brain({ params, searchParams }: { params: Promise<{ projectId: string }>; searchParams: Promise<{ e?: string; t?: string }> }) {
  const { projectId } = await params;
  const { e, t } = await searchParams;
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

  const isEmpty = !FIELDS.some(([k]) => (brain as Record<string, string | null> | null)?.[k]?.trim());
  const applied = t ? getTemplate(t) : undefined;

  async function applyTemplate(form: FormData) {
    "use server";
    const tpl = getTemplate(String(form.get("key") ?? ""));
    if (!tpl) return;
    const db = await supabaseServer();
    const { data: cur } = await db.from("brain_profile").select("offer, audience, brand_voice, competitors, goals").eq("project_id", projectId).maybeSingle();
    // Nunca pisa lo que el usuario ya escribió
    if (cur && FIELDS.some(([k]) => (cur as Record<string, string | null>)[k]?.trim())) redirect(`/p/${projectId}/brain`);
    await db.from("brain_profile").upsert({
      project_id: projectId, offer: tpl.offer, audience: tpl.audience, brand_voice: tpl.brand_voice,
      competitors: tpl.competitors, goals: tpl.goals, updated_at: new Date().toISOString(),
    });
    redirect(`/p/${projectId}/brain?t=${tpl.key}`);
  }

  const { data: docs } = await db.from("brain_docs").select("id, title, summary, created_at")
    .eq("project_id", projectId).order("created_at", { ascending: false });

  const graph = (brain?.graph ?? null) as Graph | null;

  async function addDoc(form: FormData) {
    "use server";
    const db = await supabaseServer();
    const { data: { user } } = await db.auth.getUser();
    if (!user) return;
    const { count } = await db.from("brain_docs").select("id", { count: "exact", head: true }).eq("project_id", projectId);
    if ((count ?? 0) >= MAX_DOCS) backTo(projectId, "max");
    if (await overTokenLimit(db, user.id)) backTo(projectId, "limite");

    let title = String(form.get("title") ?? "").trim().slice(0, 120);
    let text = String(form.get("text") ?? "").trim();
    const file = form.get("file");
    if (file instanceof File && file.size > 0) {
      if (PDF_EXT.test(file.name)) {
        if (file.size > MAX_PDF_BYTES) backTo(projectId, "grande");
        let ok = true;
        try {
          const { extractText, getDocumentProxy } = await import("unpdf");
          const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
          const { text: pdfText } = await extractText(pdf, { mergePages: true });
          text = pdfText.trim();
        } catch { ok = false; }
        if (!ok) backTo(projectId, "pdf");
      } else {
        if (!TEXT_EXT.test(file.name)) backTo(projectId, "formato");
        if (file.size > 400_000) backTo(projectId, "grande");
        text = (await file.text()).trim();
      }
      if (!title) title = file.name.replace(/.[^.]+$/, "");
    }
    if (text.length < 20) backTo(projectId, file instanceof File && PDF_EXT.test(file.name) ? "pdf" : "corto");
    text = text.slice(0, MAX_CHARS);

    const anthropic = new Anthropic();
    const res = await anthropic.messages.create({
      model: CHEAP_MODEL, max_tokens: 3000,
      output_config: { effort: "low" },
      system: "Resumes documentos de un negocio para que un equipo de marketing los use como contexto. Responde en español, en viñetas breves, máximo 1000 caracteres. Conserva datos concretos (precios, cifras, nombres, plazos, frases de clientes, tono de voz). No inventes nada que el documento no diga.",
      messages: [{ role: "user", content: `Documento "${title || "sin título"}":

${text.slice(0, 30000)}` }],
    });
    const summary = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("").trim().slice(0, 1500);
    const usage = emptyUsage();
    addUsage(usage, res.usage);
    await recordUsage(db, { userId: user.id, projectId, model: CHEAP_MODEL, usage });
    if (!summary) backTo(projectId, "resumen");
    await db.from("brain_docs").insert({ project_id: projectId, title: title || "Documento", content: text, summary });
    revalidatePath(`/p/${projectId}/brain`);
  }

  async function buildGraph() {
    "use server";
    const db = await supabaseServer();
    const { data: { user } } = await db.auth.getUser();
    if (!user) return;
    if (await overTokenLimit(db, user.id)) backTo(projectId, "limite");
    const { data: b } = await db.from("brain_profile").select("offer, audience, brand_voice, competitors, goals").eq("project_id", projectId).maybeSingle();
    const { data: ds } = await db.from("brain_docs").select("title, summary").eq("project_id", projectId).not("summary", "is", null).limit(8);
    if (!b || !FIELDS.some(([k]) => b[k]?.trim())) backTo(projectId, "vacio");
    const src = FIELDS.map(([k, l]) => `${l}: ${b![k]?.trim() || "(vacío)"}`).join("\n") +
      (ds?.length ? "\n\nDocumentos:\n" + ds.map((d) => `${d.title}: ${d.summary}`).join("\n") : "");
    const anthropic = new Anthropic();
    const res = await anthropic.messages.create({
      model: CHEAP_MODEL, max_tokens: 4000,
      output_config: { effort: "low" },
      system: 'Extraes conceptos clave de un negocio para un mapa visual. Responde SOLO un JSON válido: {"categorias":{"offer":[],"audience":[],"brand_voice":[],"competitors":[],"goals":[]},"relaciones":[["concepto A","concepto B"]]}. Cada categoría: hasta 4 conceptos de 1 a 4 palabras, en español, tomados del texto (no inventes). "relaciones": hasta 5 pares con los textos exactos de dos conceptos que se conecten. Si una categoría no tiene datos, déjala vacía.',
      messages: [{ role: "user", content: src.slice(0, 20000) }],
    });
    const usage = emptyUsage();
    addUsage(usage, res.usage);
    await recordUsage(db, { userId: user.id, projectId, model: CHEAP_MODEL, usage });
    const raw = res.content.flatMap((x) => (x.type === "text" ? [x.text] : [])).join("");
    let graph: Graph | null = null;
    try {
      const j = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
      if (j && typeof j.categorias === "object") graph = j;
    } catch {}
    if (!graph) backTo(projectId, "resumen");
    await db.from("brain_profile").update({ graph, graph_at: new Date().toISOString() }).eq("project_id", projectId);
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
    <main className="page">
      <h1 className="h1">Cerebro · {project.name}</h1>
      <Link href={`/p/${projectId}?agent=lia`} className="alert-info block transition-colors hover:bg-amber-100">
        ¿No sabes qué poner? <span className="font-medium underline">Deja que Alma te entreviste</span> y complete el Cerebro por ti.
      </Link>
      {isEmpty && (
        <section className="card space-y-3 p-5">
          <div>
            <h2 className="text-lg font-semibold">Empezá con una plantilla</h2>
            <p className="muted">Elegí el tipo de negocio y cargamos un ejemplo para que lo adaptes. Es más fácil editar que escribir desde cero.</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {TEMPLATES.map((tp) => (
              <form key={tp.key} action={applyTemplate}>
                <input type="hidden" name="key" value={tp.key} />
                <button className="card-link h-full w-full text-left">
                  <span className="block font-semibold text-stone-900">{tp.name}</span>
                  <span className="mt-1 block text-sm text-stone-500">{tp.hint}</span>
                </button>
              </form>
            ))}
          </div>
        </section>
      )}
      {applied && (
        <p role="status" className="alert-info">
          Cargamos un ejemplo de <strong>{applied.name.toLowerCase()}</strong>. Reemplazá lo que está entre [corchetes] por los datos de tu negocio y guardá.
        </p>
      )}
      <form action={save} className="card space-y-5 p-5">
        {FIELDS.map(([key, label, hint]) => (
          <label key={key} className="block">
            <span className="label">{label}</span>
            <span className="muted block">{hint}</span>
            <textarea name={key} rows={3} defaultValue={brain?.[key] ?? ""} className="input mt-1" />
          </label>
        ))}
        <button className="btn-primary">Guardar y abrir chat</button>
      </form>

      {e && ERRORS[e] && <p role="alert" className="alert-error">{ERRORS[e]}</p>}
      <section className="space-y-3 border-t border-stone-200 pt-6">
        <h2 className="text-xl font-bold tracking-tight">Mapa del negocio</h2>
        <p className="muted">Un vistazo a los conceptos clave que el equipo conoce de ti. Se arma con tu Cerebro y tus documentos; actualízalo cuando cambien.</p>
        {graph && <BrainGraph graph={graph} name={project.name} />}
        <form action={buildGraph}>
          <button className="btn-secondary">{graph ? "Actualizar mapa" : "Generar mapa"}</button>
          {brain?.graph_at && <span className="ml-3 text-xs text-stone-500">Actualizado {new Date(brain.graph_at).toLocaleDateString("es-AR")}</span>}
        </form>
      </section>
      <section className="space-y-3 border-t border-stone-200 pt-6">
        <h2 className="text-xl font-bold tracking-tight">Documentos</h2>
        <p className="muted">
          Sube o pega material tuyo (lista de precios, textos de tu web, testimonios, notas). Se resume una vez y todo el equipo lo usa como contexto. Archivos PDF (con texto, hasta 3,5 MB), .txt, .md o .csv; hasta 20 documentos. Los PDF escaneados como imagen no se pueden leer.
        </p>
        <form action={addDoc} className="card space-y-3 p-5">
          <input name="title" placeholder="Título (opcional)" className="input" />
          <textarea name="text" rows={4} placeholder="Pega aquí el texto…" className="input" />
          <input type="file" name="file" accept=".pdf,.txt,.md,.markdown,.csv" className="block text-sm text-stone-600 file:mr-3 file:rounded-lg file:border-0 file:bg-stone-100 file:px-3 file:py-1.5 file:text-sm file:font-medium hover:file:bg-stone-200" />
          <button className="btn-secondary">Agregar documento</button>
        </form>
        <ul className="space-y-2">
          {(docs ?? []).map((d) => (
            <li key={d.id} className="card p-4 text-sm">
              <div className="flex items-start justify-between gap-2">
                <span className="font-medium">{d.title}</span>
                <form action={removeDoc}>
                  <input type="hidden" name="id" value={d.id} />
                  <ConfirmButton message="¿Eliminar este documento?" className="text-xs font-medium text-red-600 hover:underline">Eliminar</ConfirmButton>
                </form>
              </div>
              <p className="mt-1 whitespace-pre-wrap text-stone-500">{d.summary}</p>
            </li>
          ))}
        </ul>
      </section>
    </main>
    </div>
  );
}
