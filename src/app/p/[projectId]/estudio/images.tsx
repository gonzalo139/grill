"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ASPECTS } from "@/lib/gemini-shared";

export function ImageMaker({ projectId, remaining, max }: { projectId: string; remaining: number; max: number }) {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [aspect, setAspect] = useState<string>("1:1");
  const [improve, setImprove] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function go(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/creatives/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId, prompt, aspect, improve }) });
      const j = await res.json().catch(() => ({ error: "Error inesperado" }));
      if (!res.ok) setError(j.error ?? "Error"); else { setPrompt(""); router.refresh(); }
    } catch { setError("No se pudo conectar. Revisá tu conexión e intentá de nuevo."); }
    setBusy(false);
  }

  return (
    <form onSubmit={go} className="card space-y-4 p-5">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">Crear una imagen</h2>
        <span className="muted">Te quedan {remaining} de {max} créditos este mes (1 por imagen)</span>
      </div>
      <label className="block">
        <span className="label">¿Qué imagen querés?</span>
        <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3} required minLength={5} maxLength={1500} className="input mt-1"
          placeholder="Ej.: Una taza de café sobre una mesa de madera al amanecer, para el posteo de bienvenida." />
      </label>
      <fieldset>
        <legend className="label">Formato</legend>
        <div className="mt-1 flex flex-wrap gap-2">
          {ASPECTS.map((a) => (
            <label key={a.id} className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm ${aspect === a.id ? "border-brand-500 bg-brand-50 text-brand-700" : "border-stone-200"}`}>
              <input type="radio" name="aspect" value={a.id} checked={aspect === a.id} onChange={() => setAspect(a.id)} className="sr-only" />{a.label}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={improve} onChange={(e) => setImprove(e.target.checked)} className="mt-1" />
        <span>Que Dante mejore la descripción con los datos de mi marca (estilo, público, colores).</span>
      </label>
      <button disabled={busy || remaining <= 0 || prompt.trim().length < 5} className="btn-primary">{busy ? "Generando… (unos segundos)" : "Generar imagen"}</button>
      {error && <p role="alert" className="alert-error">{error}</p>}
      <p className="muted">Las imágenes se generan con IA (Nano Banana, de Google) y llevan una marca de agua invisible que lo indica.</p>
    </form>
  );
}
