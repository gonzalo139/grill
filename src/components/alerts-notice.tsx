import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { allAlerts } from "@/lib/ads/alerts";
import type { Report } from "@/lib/ads/types";

/** Alertas al entrar: qué anuncios necesitan atención según los últimos datos del Panel. Se calcula sin IA. */
export async function AlertsNotice({ projectId }: { projectId: string }) {
  try {
    const db = await supabaseServer();
    const { data } = await db.from("ad_snapshots").select("provider, data, created_at").eq("project_id", projectId).eq("data->>days", "30").order("created_at", { ascending: false }).limit(12);
    const seen = new Set<string>(), reports: Report[] = [];
    for (const s of data ?? []) if (!seen.has(s.provider)) { seen.add(s.provider); reports.push(s.data as Report); }
    const alerts = allAlerts(reports);
    if (!alerts.length) return null;
    const high = alerts.some((a) => a.level === "alta");
    return (
      <details className={`border-b px-4 py-2 text-sm ${high ? "border-red-200 bg-red-50 text-red-900" : "border-amber-200 bg-amber-50 text-amber-900"}`}>
        <summary className="cursor-pointer font-medium">
          {alerts.length === 1 ? "1 alerta en tus anuncios" : `${alerts.length} alertas en tus anuncios`}
          <span className="font-normal"> · {alerts[0].text.length > 90 ? alerts[0].text.slice(0, 90) + "…" : alerts[0].text}</span>
        </summary>
        <ul className="mt-2 space-y-1 pb-1">
          {alerts.slice(0, 6).map((a, i) => (
            <li key={i}><strong>{a.provider}:</strong> {a.text}</li>
          ))}
        </ul>
        <p className="mt-1 text-xs">Calculado con los últimos datos guardados del Panel. <Link href={`/p/${projectId}/panel`} className="font-medium underline">Ver el Panel</Link></p>
      </details>
    );
  } catch { return null; }
}
