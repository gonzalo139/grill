"use client";
import { useState } from "react";
import { Markdown } from "@/components/markdown";

const PRESETS = [
  "Dame un resumen de cómo vienen mis campañas en los últimos 30 días.",
  "¿Qué campaña rinde mejor y cuál estoy gastando sin buenos resultados?",
  "¿Qué anuncios tienen el costo por resultado más alto y qué haría con ellos?",
];

export function Report({ projectId, provider, providerName }: { projectId: string; provider: string; providerName: string }) {
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [output, setOutput] = useState("");

  async function go(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError(""); setOutput("");
    try {
      const res = await fetch("/api/mcp/run", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, provider, prompt }),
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
        <div>
          <span className="label">Preguntas frecuentes</span>
          <div className="mt-1 flex flex-wrap gap-2">
            {PRESETS.map((p) => <button key={p} type="button" className="btn-secondary btn-sm text-left" onClick={() => setPrompt(p)}>{p}</button>)}
          </div>
        </div>
        <label className="block">
          <span className="label">Tu pregunta sobre {providerName}</span>
          <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={4} required minLength={5} maxLength={2000} className="input mt-1"
            placeholder="Ej.: ¿Cómo rindió la campaña de la semana pasada comparada con la anterior?" />
        </label>
        <p className="muted">Solo lectura: Dante consulta tus datos y te explica; no cambia nada en tu cuenta.</p>
        <button disabled={busy || prompt.trim().length < 5} className="btn-primary">
          {busy ? "Consultando… (puede tardar un minuto)" : "Preguntar a Dante"}
        </button>
        {error && <p role="alert" className="alert-error">{error}</p>}
      </form>
      {output && (
        <section className="card space-y-2 p-5" aria-live="polite">
          <h2 className="text-lg font-semibold">Respuesta de Dante</h2>
          <Markdown>{output}</Markdown>
          <p className="muted">Quedó guardada en la Biblioteca.</p>
        </section>
      )}
    </div>
  );
}
