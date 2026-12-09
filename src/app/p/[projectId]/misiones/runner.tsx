"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function MissionRunner({ projectId, template, disabled }: { projectId: string; template: string; disabled?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function go() {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/missions/run", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId, template }) });
      const j = await res.json().catch(() => ({ error: "Error inesperado" }));
      if (res.ok) { router.push(`/p/${projectId}/misiones/${j.runId}`); return; }
      setError(j.error ?? "Error"); router.refresh();
    } catch { setError("Se perdió la conexión. Si la misión ya empezó, aparecerá en el historial en unos minutos."); router.refresh(); }
    setBusy(false);
  }
  return (
    <div className="space-y-2">
      <button type="button" onClick={go} disabled={busy || disabled} className="btn-primary btn-sm">{busy ? "El equipo está trabajando… (1 a 3 minutos, no cierres la página)" : "Ejecutar ahora"}</button>
      {error && <p role="alert" className="alert-error">{error}</p>}
    </div>
  );
}
