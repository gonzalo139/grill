"use client";
import { useState } from "react";
import { Markdown } from "@/components/markdown";

export function Studio({ projectId, provider, providerName, costNote }: { projectId: string; provider: string; providerName: string; costNote: string }) {
  const [prompt, setPrompt] = useState("");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [output, setOutput] = useState("");

  async function go(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !ok) return;
    setBusy(true); setError(""); setOutput("");
    try {
      const res = await fetch("/api/mcp/run", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, provider, prompt, confirmed: true }),
      });
      const j = await res.json().catch(() => ({ error: "Error inesperado" }));
      if (!res.ok) setError(j.error ?? "Error"); else setOutput(j.output);
    } catch {
      setError("No se pudo conectar. Revisá tu conexión e intentá de nuevo.");
    }
    setBusy(false);
  }

  return (
    <div className="space-y-6">
      <form onSubmit={go} className="card space-y-4 p-5">
        <label className="block">
          <span className="label">¿Qué querés crear?</span>
          <span className="muted block">Describí la imagen o el video: qué se ve, estilo, formato (vertical para reels, cuadrado para posts).</span>
          <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={5} required minLength={5} maxLength={2000}
            placeholder="Ej.: Video vertical de 8 segundos de una cafetería de barrio al amanecer, luz cálida, vapor saliendo de una taza, estilo cinematográfico."
            className="input mt-1" />
        </label>
        <label className="alert-info flex items-start gap-2 text-sm">
          <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} className="mt-1" />
          <span><strong>Entiendo que esto puede gastar créditos.</strong> {costNote}</span>
        </label>
        <button disabled={busy || !ok || prompt.trim().length < 5} className="btn-primary">
          {busy ? `Generando en ${providerName}… (puede tardar un minuto)` : `Generar en ${providerName}`}
        </button>
        {error && <p role="alert" className="alert-error">{error}</p>}
      </form>
      {output && (
        <section className="card space-y-2 p-5" aria-live="polite">
          <h2 className="text-lg font-semibold">Resultado</h2>
          <Markdown>{output}</Markdown>
          <p className="muted">Quedó guardado en la Biblioteca.</p>
        </section>
      )}
    </div>
  );
}
