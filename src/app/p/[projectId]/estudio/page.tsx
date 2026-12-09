import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { MCP_PROVIDERS } from "@/lib/mcp/providers";
import { ProjectNav } from "@/components/project-nav";
import { Studio } from "./studio";

export default async function Estudio({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const db = await supabaseServer();
  const { data: project } = await db.from("projects").select("id, name").eq("id", projectId).maybeSingle();
  if (!project) notFound();
  const { data: { user } } = await db.auth.getUser();
  const { data: conns } = await db.from("mcp_connections").select("provider").eq("user_id", user!.id);
  const provider = MCP_PROVIDERS.find((p) => p.kind === "studio" && conns?.some((c) => c.provider === p.id));

  return (
    <div>
      <ProjectNav projectId={projectId} name={project.name} active="estudio" />
      <main className="page max-w-3xl">
        <div>
          <h1 className="h1">Estudio</h1>
          <p className="muted mt-1">Creá imágenes y videos con tus herramientas conectadas, sin salir de Brío. Tip: pedile a Mateo en el chat que te escriba el guion y la descripción, y pegala acá.</p>
        </div>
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
