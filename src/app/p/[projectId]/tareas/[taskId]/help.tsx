"use client";
import { useState } from "react";
import { Markdown } from "@/components/markdown";

type Msg = { role: "user" | "assistant"; content: string };

export function TaskHelp({ projectId, taskId }: { projectId: string; taskId: string }) {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);

  async function ask(question: string) {
    if (busy) return;
    const history: Msg[] = [...msgs, { role: "user", content: question }];
    setMsgs([...history, { role: "assistant", content: "" }]);
    setBusy(true);
    const res = await fetch("/api/tasks/help", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, taskId, messages: history.slice(-7) }),
    });
    if (!res.ok || !res.body) {
      const err = await res.json().catch(() => ({ error: "Error" }));
      setMsgs([...history, { role: "assistant", content: err.error }]);
      return setBusy(false);
    }
    const reader = res.body.getReader(); const dec = new TextDecoder();
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      const chunk = dec.decode(value, { stream: true });
      setMsgs((m) => { const c = [...m]; c[c.length - 1] = { role: "assistant", content: c[c.length - 1].content + chunk }; return c; });
    }
    setBusy(false);
  }

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && msgs.length === 0) ask("Explícame esta tarea y qué debo poner en cada campo.");
  }

  return (
    <section className="rounded border bg-amber-50 p-3">
      <button type="button" onClick={toggle} className="text-sm font-medium">
        {open ? "Ocultar ayuda" : "💡 ¿No sabes qué poner? Te lo explico"}
      </button>
      {open && (
        <div className="mt-3 space-y-3">
          {msgs.map((m, i) => (
            <div key={i} className={m.role === "user" ? "text-right" : ""}>
              <div className={`inline-block max-w-full rounded-lg p-3 text-left text-sm ${m.role === "user" ? "bg-white" : "bg-white/70"}`}>
                {m.role === "assistant" ? <Markdown>{m.content || "…"}</Markdown> : <p>{m.content}</p>}
              </div>
            </div>
          ))}
          <form onSubmit={(e) => { e.preventDefault(); const q = input.trim(); if (q) { setInput(""); ask(q); } }} className="flex gap-2">
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Pregunta algo sobre esta tarea…"
              className="flex-1 rounded border bg-white p-2 text-sm" />
            <button disabled={busy} className="rounded bg-black px-3 text-sm text-white disabled:opacity-50">Preguntar</button>
          </form>
        </div>
      )}
    </section>
  );
}
