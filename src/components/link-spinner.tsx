"use client";
import { useLinkStatus } from "next/link";

/** Va dentro de un <Link>: muestra un spinner mientras la navegación carga. */
export function LinkSpinner() {
  const { pending } = useLinkStatus();
  return pending ? (
    <span role="status" aria-label="Cargando" className="ml-2 inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent align-middle" />
  ) : null;
}
