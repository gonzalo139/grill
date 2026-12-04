"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AGENTS } from "@/lib/agents";
import { Markdown } from "@/components/markdown";

export type Msg = { role: "user" | "assistant"; content: string };

export function Chat({ projectId, agentId, conversationId, initialMessages }: {
  projectId: string; agentId: string; conversationId?: string; initialMessages: Msg[];
}) {
  const router = useRouter();
  const [msgs, setMsgs] = useState<Msg[]>(initialMessages);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const conv = useRef(conversationId);
  const agent = AGENTS.find((a) => a.id === agentId)!;

  async function send() {
    if (!input.trim() || busy) return;
    const message = input; setInput(""); setBusy(true);
    setMsgs((m) => [...m, { role: "user", content: message }, { role: "assistant", content: "" }]);
    const res = await fetch("/api/chat", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, agent: agentId, message, conversationId: conv.current }),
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
    // Conversación nueva: se fija en la URL y se refresca la lista lateral
    if (!conversationId && conv.current) router.replace(`/p/${projectId}?c=${conv.current}`);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 p-4">
      <div className="flex items-center gap-2">
        {conversationId ? (
          <span className="text-sm text-gray-500">{agent.name} · {agent.role}</span>
        ) : (
          <select value={agentId} onChange={(e) => router.push(`/p/${projectId}?agent=${e.target.value}`)}
            className="rounded border p-2 text-sm">
            {AGENTS.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.role}</option>)}
          </select>
        )}
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto">
        {msgs.length === 0 && (
          <p className="text-sm text-gray-500">
            Habla con {agent.name} ({agent.role.toLowerCase()}). {agent.id === "lia" ? "Escribe “hola” para que empiece la entrevista." : "Cuéntale qué necesitas."}
          </p>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={m.role === "user" ? "text-right" : ""}>
            <div className="inline-block max-w-[85%] rounded-lg bg-gray-100 p-3 text-left text-black">
              {m.role === "assistant" ? <Markdown>{m.content || "…"}</Markdown> : <p className="whitespace-pre-wrap">{m.content}</p>}
            </div>
          </div>
        ))}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex gap-2">
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Escribe tu mensaje…" className="flex-1 rounded border p-2" />
        <button disabled={busy} className="rounded bg-black px-4 text-white disabled:opacity-50">Enviar</button>
      </form>
    </div>
  );
}
