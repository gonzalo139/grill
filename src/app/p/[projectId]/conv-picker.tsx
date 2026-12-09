"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";

type Conv = { id: string; title: string | null; agent: string; agentName: string };

/** Selector de conversaciones para pantallas chicas: se cierra al elegir una (si no, parece que el toque no hizo nada). */
export function ConvPicker({ projectId, convs, currentId, currentTitle }: { projectId: string; convs: Conv[]; currentId?: string; currentTitle?: string }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const close = () => { if (ref.current) ref.current.open = false; };
  useEffect(close, [currentId]);
  return (
    <details ref={ref} className="shrink-0 border-b border-stone-200 bg-white md:hidden">
      <summary className="cursor-pointer px-4 py-2 text-sm font-medium">
        {currentId ? `Conversación: ${currentTitle || "Sin título"}` : "Conversaciones"} ({convs.length})
      </summary>
      <div className="flex max-h-64 flex-col gap-1 overflow-y-auto p-2">
        <Link href={`/p/${projectId}`} onClick={close} className="btn-primary">+ Nueva conversación</Link>
        {convs.map((cv) => (
          <Link key={cv.id} href={`/p/${projectId}?c=${cv.id}`} onClick={close}
            className={`rounded-lg px-3 py-2 text-sm ${cv.id === currentId ? "bg-brand-50 text-brand-900" : "hover:bg-stone-100"}`}>
            <span className="block truncate">{cv.title || "Conversación"}</span>
            <span className="text-xs text-stone-500">{cv.agentName}</span>
          </Link>
        ))}
        {!convs.length && <p className="muted px-1">Todavía no hay conversaciones.</p>}
      </div>
    </details>
  );
}
