"use client";
import { useEffect } from "react";
import { useLinkStatus } from "next/link";

/** Va dentro de un <Link>: muestra un spinner y marca la página como "cargando" (atenúa `.chat-area`) mientras navega. */
export function LinkSpinner() {
  const { pending } = useLinkStatus();
  useEffect(() => {
    if (!pending) return;
    document.documentElement.setAttribute("data-nav-pending", "");
    return () => document.documentElement.removeAttribute("data-nav-pending");
  }, [pending]);
  return pending ? (
    <span role="status" aria-label="Cargando" className="ml-2 inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent align-middle" />
  ) : null;
}
