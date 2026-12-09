"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { TaskField } from "@/lib/tasks";
import { Markdown } from "@/components/markdown";
import { ExportBar, ResultCard } from "@/components/result-card";

type PastRun = { id: string; output: string; createdAt: string; favorite?: boolean; edited?: boolean };

export function TaskRunner({ projectId, taskId, taskName, fields, pastRuns, workflow }: {
  projectId: string; taskId: string; taskName: string; fields: TaskField[]; pastRuns: PastRun[];
  workflow?: { runId: string; step: number };
}) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(fields.map((f) => [f.key, f.type === "select" ? f.options![0] : ""])),
  );
  const [output, setOutput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const outRef = useRef<HTMLDivElement>(null);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError(""); setOutput("");
    const res = await fetch("/api/tasks/run", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, taskId, inputs: values, ...(workflow && { workflowRunId: workflow.runId, step: workflow.step }) }),
    });
    if (!res.ok || !res.body) {
      const err = await res.json().catch(() => ({ error: "Error" }));
      setError(err.error); return setBusy(false);
    }
    const reader = res.body.getReader(); const dec = new TextDecoder();
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      const chunk = dec.decode(value, { stream: true });
      setOutput((o) => o + chunk);
    }
    setBusy(false);
    router.refresh(); // actualiza el historial de resultados
  }

  const set = (k: string, v: string) => setValues((s) => ({ ...s, [k]: v }));

  return (
    <div className="space-y-6">
      <form onSubmit={run} className="card space-y-4 p-5">
        {fields.map((f) => (
          <label key={f.key} className="block">
            <span className="label">{f.label}{f.optional && <span className="font-normal text-stone-500"> (opcional)</span>}</span>
            {f.type === "textarea" ? (
              <textarea rows={3} value={values[f.key]} onChange={(e) => set(f.key, e.target.value)} placeholder={f.placeholder}
                required={!f.optional} className="input mt-1" />
            ) : f.type === "select" ? (
              <select value={values[f.key]} onChange={(e) => set(f.key, e.target.value)} className="input mt-1">
                {f.options!.map((o) => <option key={o}>{o}</option>)}
              </select>
            ) : (
              <input value={values[f.key]} onChange={(e) => set(f.key, e.target.value)} placeholder={f.placeholder}
                required={!f.optional} className="input mt-1" />
            )}
          </label>
        ))}
        <button disabled={busy} className="btn-primary">
          {busy ? "Generando…" : "Generar"}
        </button>
        {error && <p role="alert" className="alert-error">{error}</p>}
      </form>

      {output && (
        <section className="card space-y-2 p-5">
          <ExportBar text={output} title={taskName} htmlRef={outRef} disabled={busy} />
          <div ref={outRef}><Markdown>{output}</Markdown></div>
        </section>
      )}

      {pastRuns.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-stone-800">Resultados anteriores</h2>
          {pastRuns.map((r) => (
            <details key={r.id} className="card p-3">
              <summary className="cursor-pointer text-sm text-stone-600">{new Date(r.createdAt).toLocaleString("es")}</summary>
              <div className="mt-3"><ResultCard projectId={projectId} runId={r.id} text={r.output} title={taskName} favorite={r.favorite} edited={r.edited} showFavorite /></div>
            </details>
          ))}
        </section>
      )}
    </div>
  );
}
