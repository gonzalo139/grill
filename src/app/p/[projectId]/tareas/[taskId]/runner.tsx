"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { TaskField } from "@/lib/tasks";
import { Markdown } from "@/components/markdown";

type PastRun = { id: string; output: string; createdAt: string };

export function TaskRunner({ projectId, taskId, fields, pastRuns, workflow }: {
  projectId: string; taskId: string; fields: TaskField[]; pastRuns: PastRun[];
  workflow?: { runId: string; step: number };
}) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(fields.map((f) => [f.key, f.type === "select" ? f.options![0] : ""])),
  );
  const [output, setOutput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError(""); setOutput(""); setCopied(false);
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
      <form onSubmit={run} className="space-y-4">
        {fields.map((f) => (
          <label key={f.key} className="block">
            <span className="text-sm font-medium">{f.label}{f.optional && <span className="font-normal text-gray-500"> (opcional)</span>}</span>
            {f.type === "textarea" ? (
              <textarea rows={3} value={values[f.key]} onChange={(e) => set(f.key, e.target.value)} placeholder={f.placeholder}
                required={!f.optional} className="mt-1 w-full rounded border p-2" />
            ) : f.type === "select" ? (
              <select value={values[f.key]} onChange={(e) => set(f.key, e.target.value)} className="mt-1 w-full rounded border p-2">
                {f.options!.map((o) => <option key={o}>{o}</option>)}
              </select>
            ) : (
              <input value={values[f.key]} onChange={(e) => set(f.key, e.target.value)} placeholder={f.placeholder}
                required={!f.optional} className="mt-1 w-full rounded border p-2" />
            )}
          </label>
        ))}
        <button disabled={busy} className="rounded bg-black px-4 py-2 text-white disabled:opacity-50">
          {busy ? "Generando…" : "Generar"}
        </button>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </form>

      {output && (
        <section className="space-y-2 rounded border p-4">
          <div className="flex justify-end">
            <button type="button" disabled={busy}
              onClick={async () => { await navigator.clipboard.writeText(output); setCopied(true); }}
              className="rounded border px-3 py-1 text-sm disabled:opacity-50">{copied ? "Copiado" : "Copiar"}</button>
          </div>
          <Markdown>{output}</Markdown>
        </section>
      )}

      {pastRuns.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Resultados anteriores</h2>
          {pastRuns.map((r) => (
            <details key={r.id} className="rounded border p-3">
              <summary className="cursor-pointer text-sm">{new Date(r.createdAt).toLocaleString("es")}</summary>
              <div className="mt-3"><Markdown>{r.output}</Markdown></div>
            </details>
          ))}
        </section>
      )}
    </div>
  );
}
