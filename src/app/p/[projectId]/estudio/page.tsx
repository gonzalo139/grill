import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { MCP_PROVIDERS } from "@/lib/mcp/providers";
import { ProjectNav } from "@/components/project-nav";
import { Studio } from "./studio";
import { ImageMaker } from "./images";
import { geminiConfigured } from "@/lib/gemini";
import { PLANS } from "@/lib/plans";
import { monthUsage } from "@/lib/usage";

export default async function Estudio({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const db = await supabaseServer();
  const { data: project } = await db.from("projects").select("id, name").eq("id", projectId).maybeSingle();
  if (!project) notFound();
  const { data: { user } } = await db.auth.getUser();
  const { data: conns } = await db.from("mcp_connections").select("provider").eq("user_id", user!.id);
  const images = geminiConfigured();
  const plan = PLANS[(await monthUsage(db, user!.id)).plan];
  const since = new Date(); since.setDate(1); since.setHours(0, 0, 0, 0);
  const { data: used } = await db.from("usage_events").select("amount").eq("user_id", user!.id).eq("kind", "credits").gte("created_at", since.toISOString()).limit(5000);
  const remaining = Math.max(0, plan.credits - (used ?? []).reduce((s, r) => s + r.amount, 0));
  const { data: creatives } = await db.from("creatives").select("id, prompt, final_prompt, aspect, path, created_at").eq("project_id", projectId).order("created_at", { ascending: false }).limit(24);
  const { data: signed } = creatives?.length ? await db.storage.from("creativos").createSignedUrls(creatives.map((c) => c.path), 3600) : { data: [] };
  const urlOf = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
  const provider = MCP_PROVIDERS.find((p) => conns?.some((c) => c.provider === p.id));

  return (
    <div>
      <ProjectNav projectId={projectId} name={project.name} active="estudio" />
      <main className="page max-w-3xl">
        <div>
          <h1 className="h1">Estudio</h1>
          <p className="muted mt-1">Creá imágenes y videos con tus herramientas conectadas, sin salir de Brío. Tip: pedile a Mateo en el chat que te escriba el guion y la descripción, y pegala acá.</p>
        </div>
        {images ? <ImageMaker projectId={projectId} remaining={remaining} max={plan.credits} /> : (
          <div className="card p-5"><h2 className="text-lg font-semibold">Imágenes con IA</h2><p className="muted">Todavía no está habilitada en este servidor.</p></div>
        )}
        {!!creatives?.length && (
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Tus imágenes</h2>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {creatives.map((c) => { const u = urlOf.get(c.path); return (
                <li key={c.id} className="card overflow-hidden">
                  {u ? <a href={u} target="_blank" rel="noopener" download><img src={u} alt={c.prompt} loading="lazy" className="aspect-square w-full bg-stone-100 object-cover" /></a> : <div className="aspect-square bg-stone-100" />}
                  <div className="space-y-1 p-2 text-xs text-stone-600"><p className="line-clamp-2">{c.prompt}</p>{u && <a href={u} download className="font-medium text-brand-700 underline">Descargar</a>}</div>
                </li>); })}
            </ul>
            <p className="muted">Los enlaces de descarga duran una hora; recargá la página para renovarlos.</p>
          </section>
        )}
        <h2 className="pt-2 text-lg font-semibold">Videos y otras herramientas</h2>
        {provider ? (
          <Studio projectId={projectId} provider={provider.id} providerName={provider.name} costNote={provider.costNote} />
        ) : (
          <div className="card space-y-3 p-5">
            <h2 className="text-lg font-semibold">Todavía no conectaste ninguna herramienta</h2>
            <p className="muted">Conectá tu cuenta de Higgsfield para generar imágenes y videos desde acá. Nada se genera ni se gasta sin que lo confirmes.</p>
            <Link href="/conexiones" className="btn-primary btn-sm w-fit">Ir a Conexiones</Link>
          </div>
        )}
      </main>
    </div>
  );
}
