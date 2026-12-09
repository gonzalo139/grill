import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { MCP_PROVIDERS } from "@/lib/mcp/providers";
import { ProjectNav } from "@/components/project-nav";
import { Report } from "./report";

export default async function Reportes({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const db = await supabaseServer();
  const { data: project } = await db.from("projects").select("id, name").eq("id", projectId).maybeSingle();
  if (!project) notFound();
  const { data: { user } } = await db.auth.getUser();
  const { data: conns } = await db.from("mcp_connections").select("provider, expires_at, refresh_token").eq("user_id", user!.id);
  const usable = (id: string) => conns?.some((c) => c.provider === id && (c.refresh_token || !c.expires_at || new Date(c.expires_at).getTime() > Date.now()));
  const provider = MCP_PROVIDERS.find((p) => p.kind === "reports" && usable(p.id));

  return (
    <div>
      <ProjectNav projectId={projectId} name={project.name} active="reportes" />
      <main className="page max-w-3xl">
        <div>
          <h1 className="h1">Reportes de publicidad</h1>
          <p className="muted mt-1">Preguntale a Dante cómo van tus campañas. Lee tus datos reales y te explica qué significan y qué conviene hacer.</p>
        </div>
        {provider ? (
          <Report projectId={projectId} provider={provider.id} providerName={provider.name} />
        ) : (
          <div className="card space-y-3 p-5">
            <h2 className="text-lg font-semibold">Conectá tu cuenta publicitaria</h2>
            <p className="muted">Conectá Meta Ads para ver tus resultados acá. Es solo lectura: Brío no puede crear ni cambiar campañas ni gastar presupuesto. Si ya la conectaste y venció, reconectala.</p>
            <Link href="/conexiones" className="btn-primary btn-sm w-fit">Ir a Conexiones</Link>
          </div>
        )}
      </main>
    </div>
  );
}
