"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { VIDEO_ASPECTS, VIDEO_SECONDS, videoCredits } from "@/lib/gemini-shared";

export function VideoMaker({ projectId, remaining }: { projectId: string; remaining: number }) {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [aspect, setAspect] = useState<string>("9:16");
  const [seconds, setSeconds] = useState<number>(5);
  const [improve, setImprove] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cost = videoCredits(seconds);

  async function go(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/creatives/video", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId, prompt, aspect, seconds, improve }) });
      const j = await res.json().catch(() => ({ error: "Error inesperado" }));
      if (!res.ok) setError(j.error ?? "Error"); else { setPrompt(""); router.refresh(); }
    } catch { setError("No se pudo conectar. Revisá tu conexión: si el video ya se generó, aparecerá en tu galería en unos minutos."); }
    setBusy(false);
  }

  return (
    <form onSubmit={go} className="card space-y-4 p-5">
      <h2 className="text-lg font-semibold">Crear un video corto</h2>
      <label className="block">
        <span className="label">¿Qué video querés?</span>
        <span className="muted block">Una sola escena: qué se ve, qué pasa y cómo suena. Ideal para un fragmento de reel.</span>
        <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3} required minLength={10} maxLength={1500} className="input mt-1"
          placeholder="Ej.: Una cafetería de barrio al amanecer, vapor saliendo de una taza, cámara lenta, sonido ambiente suave." />
      </label>
      <div className="flex flex-wrap gap-4">
        <fieldset><legend className="label">Formato</legend>
          <div className="mt-1 flex flex-wrap gap-2">{VIDEO_ASPECTS.map((a) => (
            <label key={a.id} className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm ${aspect === a.id ? "border-brand-500 bg-brand-50 text-brand-700" : "border-stone-200"}`}>
              <input type="radio" name="vaspect" checked={aspect === a.id} onChange={() => setAspect(a.id)} className="sr-only" />{a.label}</label>))}</div></fieldset>
        <fieldset><legend className="label">Duración</legend>
          <div className="mt-1 flex gap-2">{VIDEO_SECONDS.map((s) => (
            <label key={s} className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm ${seconds === s ? "border-brand-500 bg-brand-50 text-brand-700" : "border-stone-200"}`}>
              <input type="radio" name="vsec" checked={seconds === s} onChange={() => setSeconds(s)} className="sr-only" />{s} s</label>))}</div></fieldset>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={improve} onChange={(e) => setImprove(e.target.checked)} className="mt-1" />
        <span>Que Dante mejore la descripción con los datos de mi marca.</span>
      </label>
      <p className="alert-info text-sm">Este video usa <strong>{cost} créditos</strong> de los {remaining} que te quedan este mes. Un video cuesta bastante más que una imagen, y los créditos se descuentan aunque no te guste el resultado.</p>
      <button disabled={busy || remaining < cost || prompt.trim().length < 10} className="btn-primary">{busy ? "Generando… puede tardar uno o dos minutos, no cierres la página" : `Generar video (${cost} créditos)`}</button>
      {error && <p role="alert" className="alert-error">{error}</p>}
      <p className="muted">Se genera en 720p con audio, con Gemini Omni de Google, y lleva una marca de agua invisible que indica que es contenido generado con IA.</p>
    </form>
  );
}
