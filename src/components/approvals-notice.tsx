import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { approveCard, discardCard } from "@/app/p/[projectId]/approve-actions";
import { FORMATS, NETWORKS } from "@/lib/cola";

/** Tarjetas de aprobación: piezas que los agentes dejaron listas y esperan un clic tuyo. */
export async function ApprovalsNotice({ projectId }: { projectId: string }) {
  try {
    const db = await supabaseServer();
    const { data, count } = await db.from("content_items").select("id, title, network, format, caption, hashtags, status", { count: "exact" })
      .eq("project_id", projectId).in("status", ["borrador", "lista"]).order("created_at", { ascending: false }).limit(5);
    if (!data?.length) return null;
    const label = (list: readonly { id: string; label: string }[], id: string) => list.find((x) => x.id === id)?.label ?? id;
    const total = count ?? data.length;
    return (
      <details className="border-b border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-950">
        <summary className="cursor-pointer font-medium">
          {total === 1 ? "1 pieza espera tu aprobación" : `${total} piezas esperan tu aprobación`}
        </summary>
        <ul className="mt-2 space-y-2 pb-1">
          {data.map((i) => (
            <li key={i.id} className="rounded-lg border border-emerald-200 bg-white p-3">
              <p className="font-medium">{i.title}</p>
              <p className="text-xs text-neutral-500">{label(NETWORKS, i.network)} · {label(FORMATS, i.format)} · {i.status === "lista" ? "lista" : "borrador"}</p>
              {i.caption && <p className="mt-1 line-clamp-3 whitespace-pre-line text-neutral-700">{i.caption}</p>}
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <form action={approveCard}>
                  <input type="hidden" name="projectId" value={projectId} /><input type="hidden" name="id" value={i.id} />
                  <button className="rounded-md bg-emerald-600 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-700">Aprobar</button>
                </form>
                <form action={discardCard}>
                  <input type="hidden" name="projectId" value={projectId} /><input type="hidden" name="id" value={i.id} />
                  <button className="rounded-md border border-neutral-300 px-3 py-1 text-xs text-neutral-700 hover:bg-neutral-100">Descartar</button>
                </form>
                <Link href={`/p/${projectId}/cola`} className="text-xs underline">Editar en la Cola</Link>
              </div>
            </li>
          ))}
        </ul>
        <p className="text-xs">Aprobar la deja en «Aprobadas» de la Cola, lista para publicar: Brío todavía no publica solo. <Link href={`/p/${projectId}/cola`} className="font-medium underline">Ver toda la Cola</Link></p>
      </details>
    );
  } catch { return null; }
}
