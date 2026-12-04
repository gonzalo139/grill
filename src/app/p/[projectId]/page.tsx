"use client";
import { use, useRef, useState } from "react";
import { AGENTS } from "@/lib/agents";

type Msg = { role: "user" | "assistant"; content: string };

export default function Chat({ params, searchParams }: { params: Promise<{ projectId: string }>; searchParams: Promise<{ agent?: string }> }) {
  const { projectId } = use(params);
  const { agent: initial } = use(searchParams);
  const [agent, setAgent] = useState(AGENTS.some((a) => a.id === initial) ? initial! : "brio");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const conv = useRef<string | undefined>(undefined);

  async function send() {
    if (!input.trim() || busy) return;
    const message = input; setInput(""); setBusy(true);
    setMsgs((m) => [...m, { role: "user", content: message }, { role: "assistant", content: "" }]);
    const res = await fetch("/api/chat", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, agent, message, conversationId: conv.current }),
    });
    if (!res.ok || !res.body) {
      const err = await res.json().catch(() => ({ error: "Error" }));
      setMsgs((m) => [...m.slice(0, -1), { role: "assistant", content: err.error }]);
      return setBusy(false);
    }
    conv.current = res.headers.get("X-Conversation-Id") ?? conv.current;
    const reader = res.body.getReader(); const dec = new TextDecoder();
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      const chunk = dec.decode(value, { stream: true });
      setMsgs((m) => { const c = [...m]; c[c.length - 1] = { role: "assistant", content: c[c.length - 1].content + chunk }; return c; });
    }
    setBusy(false);
  }

  return (
    <main className="mx-auto flex h-screen max-w-3xl flex-col gap-3 p-4">
      <select value={agent} onChange={(e) => { setAgent(e.target.value); conv.current = undefined; setMsgs([]); }}
        className="rounded border p-2">
        {AGENTS.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.role}</option>)}
      </select>
      <div className="flex-1 space-y-3 overflow-y-auto">
        {msgs.map((m, i) => (
          <div key={i} className={m.role === "user" ? "text-right" : ""}>
            <p className="inline-block max-w-[85%] whitespace-pre-wrap rounded-lg bg-gray-100 p-3 text-left text-black">{m.content}</p>
          </div>
        ))}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex gap-2">
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Escribe tu mensaje…" className="flex-1 rounded border p-2" />
        <button disabled={busy} className="rounded bg-black px-4 text-white disabled:opacity-50">Enviar</button>
      </form>
    </main>
  );
}
