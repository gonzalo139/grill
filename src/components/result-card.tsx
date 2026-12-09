"use client";
import { useRef, useState, useTransition } from "react";
import { Markdown } from "@/components/markdown";
import { updateRun, setFavorite } from "@/app/p/[projectId]/result-actions";

const slug = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "resultado";

function download(name: string, mime: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const DOC_STYLE = "body{font-family:Calibri,Arial,sans-serif;line-height:1.5;color:#1c1917}table{border-collapse:collapse}td,th{border:1px solid #999;padding:4px 8px}h1,h2,h3{color:#312e81}";

/** Barra de acciones para un texto en Markdown: copiar, descargar (.md / Word) y guardar como PDF. */
export function ExportBar({ text, title, htmlRef, disabled }: { text: string; title: string; htmlRef: React.RefObject<HTMLDivElement | null>; disabled?: boolean }) {
  const [copied, setCopied] = useState(false);
  const html = () => htmlRef.current?.innerHTML ?? "";
  const base = slug(title);
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={disabled} className="btn-secondary btn-sm"
        onClick={async () => { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>
        {copied ? "Copiado" : "Copiar"}
      </button>
      <button type="button" disabled={disabled} className="btn-secondary btn-sm"
        onClick={() => download(`${base}.md`, "text/markdown;charset=utf-8", text)}>Descargar .md</button>
      <button type="button" disabled={disabled} className="btn-secondary btn-sm"
        onClick={() => download(`${base}.doc`, "application/msword", `<html><head><meta charset="utf-8"><style>${DOC_STYLE}</style></head><body>${html()}</body></html>`)}>
        Descargar Word
      </button>
      <button type="button" disabled={disabled} className="btn-secondary btn-sm"
        onClick={() => {
          const w = window.open("", "_blank");
          if (!w) return;
          w.document.write(`<html><head><meta charset="utf-8"><title>${title.replace(/[<>&]/g, "")}</title><style>${DOC_STYLE}body{max-width:800px;margin:24px auto;padding:0 16px}</style></head><body>${html()}</body></html>`);
          w.document.close(); w.focus(); w.print();
        }}>
        Guardar PDF
      </button>
    </div>
  );
}

/** Resultado guardado: se puede leer, editar a mano, marcar como favorito y exportar. */
export function ResultCard({ projectId, runId, text, title, favorite = false, edited = false, showFavorite = false }: {
  projectId: string; runId: string; text: string; title: string; favorite?: boolean; edited?: boolean; showFavorite?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(text);
  const [fav, setFav] = useState(favorite);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);

  function save() {
    start(async () => {
      const r = await updateRun(projectId, runId, draft);
      setMsg(r.ok ? "Guardado" : "No se pudo guardar");
      if (r.ok) setEditing(false);
    });
  }
  function toggleFav() {
    const next = !fav; setFav(next);
    start(async () => { const r = await setFavorite(projectId, runId, next); if (!r.ok) setFav(!next); });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ExportBar text={text} title={title} htmlRef={ref} disabled={editing} />
        <div className="flex gap-2">
          {showFavorite && (
            <button type="button" onClick={toggleFav} disabled={pending} aria-pressed={fav}
              className={`btn-secondary btn-sm ${fav ? "!border-amber-300 !bg-amber-50 !text-amber-700" : ""}`}>
              {fav ? "★ Favorito" : "☆ Favorito"}
            </button>
          )}
          {!editing && <button type="button" className="btn-secondary btn-sm" onClick={() => { setDraft(text); setMsg(""); setEditing(true); }}>Editar</button>}
        </div>
      </div>
      {edited && !editing && <p className="text-xs text-stone-500">Editado a mano.</p>}
      {msg && <p role="status" className="text-xs text-stone-500">{msg}</p>}
      {editing ? (
        <div className="space-y-2">
          <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={16} className="input font-mono text-sm" aria-label="Editar resultado" />
          <p className="muted">Podés usar Markdown (# títulos, **negrita**, - listas). En un flujo, los pasos siguientes usarán esta versión.</p>
          <div className="flex gap-2">
            <button type="button" className="btn-primary btn-sm" disabled={pending || !draft.trim()} onClick={save}>{pending ? "Guardando…" : "Guardar cambios"}</button>
            <button type="button" className="btn-secondary btn-sm" disabled={pending} onClick={() => setEditing(false)}>Cancelar</button>
          </div>
        </div>
      ) : (
        <div ref={ref}><Markdown>{text}</Markdown></div>
      )}
    </div>
  );
}
