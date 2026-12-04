"use client";
import { useActionState } from "react";
import { authenticate } from "./actions";
import { BRAND, TAGLINE } from "@/lib/brand";

export default function Login() {
  const [error, action, pending] = useActionState(authenticate, null);
  return (
    <main className="mx-auto mt-24 max-w-sm space-y-4 p-4">
      <h1 className="text-2xl font-bold">{BRAND}</h1>
      <p className="text-gray-500">{TAGLINE}</p>
      <form action={action} className="space-y-3">
        <input name="email" type="email" required placeholder="Email" className="w-full rounded border p-2" suppressHydrationWarning />
        <input name="password" type="password" required minLength={8} placeholder="Contraseña (mín. 8)" className="w-full rounded border p-2" suppressHydrationWarning />
        <div className="flex gap-2">
          <button name="mode" value="login" disabled={pending} className="flex-1 rounded bg-black p-2 text-white disabled:opacity-50">Entrar</button>
          <button name="mode" value="signup" disabled={pending} className="flex-1 rounded border p-2 disabled:opacity-50">Crear cuenta</button>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </form>
    </main>
  );
}
