"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function StartFlow({ projectId, workflowId }: { projectId: string; workflowId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function start() {
    if (busy) return;
    setBusy(true); setError("");
    const res = await fetch("/api/workflows/start", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, workflowId }),
    });
    const data = await res.json().catch(() => ({ error: "Error" }));
    if (!res.ok) { setError(data.error); return setBusy(false); }
    router.push(`/p/${projectId}/flujos/${workflowId}?run=${data.id}`);
  }

  return (
    <div className="shrink-0 text-right">
      <button onClick={start} disabled={busy} className="btn-primary btn-sm">
        {busy ? "Iniciando…" : "Empezar"}
      </button>
      {error && <p role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
