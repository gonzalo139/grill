"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AGENTS } from "@/lib/agents";
import { Markdown } from "@/components/markdown";
import { Avatar } from "@/components/avatar";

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
      <div className="flex items-center gap-3">
        <Avatar id={agent.id} name={agent.name} size={36} />
        {conversationId ? (
          <span className="text-sm"><span className="font-semibold">{agent.name}</span> <span className="text-stone-500">· {agent.role}</span></span>
        ) : (
          <select value={agentId} onChange={(e) => router.push(`/p/${projectId}?agent=${e.target.value}`)}
            className="input !w-auto">
            {AGENTS.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.role}</option>)}
          </select>
        )}
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto pr-1">
        {msgs.length === 0 && (
          <p className="muted rounded-xl border border-dashed border-stone-300 bg-white p-4">
            Habla con {agent.name} ({agent.role.toLowerCase()}). {agent.id === "lia" ? "Escribe “hola” para que empiece la entrevista." : "Cuéntale qué necesitas."}
          </p>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={`flex gap-2.5 ${m.role === "user" ? "justify-end" : ""}`}>
            {m.role === "assistant" && <Avatar id={agent.id} name={agent.name} size={28} />}
            <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-left ${m.role === "user" ? "rounded-br-md bg-brand-600 text-white" : "card rounded-tl-md"}`}>
              {m.role === "assistant" ? <Markdown>{m.content || "…"}</Markdown> : <p className="whitespace-pre-wrap text-[0.95rem]">{m.content}</p>}
            </div>
          </div>
        ))}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); send(); }} className="card flex gap-2 p-2">
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Escribe tu mensaje…" className="input flex-1 !border-0 !shadow-none focus:!ring-0" />
        <button disabled={busy} className="btn-primary">Enviar</button>
      </form>
    </div>
  );
}
