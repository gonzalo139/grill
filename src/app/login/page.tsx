"use client";
import { useActionState } from "react";
import Link from "next/link";
import { authenticate } from "./actions";
import { BRAND, TAGLINE } from "@/lib/brand";
import { Logo } from "@/components/avatar";

export default function Login() {
  const [error, action, pending] = useActionState(authenticate, null);
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm space-y-6">
        <Link href="/" className="flex flex-col items-center gap-3 text-center">
          <Logo size={48} />
          <span>
            <span className="block text-2xl font-bold tracking-tight">{BRAND}</span>
            <span className="muted">{TAGLINE}</span>
          </span>
        </Link>
        <form action={action} className="card space-y-4 p-6">
          <label className="block space-y-1">
            <span className="label">Email</span>
            <input name="email" type="email" required autoComplete="email" placeholder="tu@email.com" className="input" suppressHydrationWarning />
          </label>
          <label className="block space-y-1">
            <span className="label">Contraseña</span>
            <input name="password" type="password" required minLength={8} autoComplete="current-password" placeholder="Mínimo 8 caracteres" className="input" suppressHydrationWarning />
          </label>
          <button name="mode" value="login" disabled={pending} className="btn-primary w-full">{pending ? "Un momento…" : "Entrar"}</button>
          <button name="mode" value="signup" disabled={pending} className="btn-secondary w-full">Crear cuenta</button>
          {error && <p role="alert" className="alert-error">{error}</p>}
        </form>
      </div>
    </main>
  );
}
