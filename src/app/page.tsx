import Link from "next/link";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { AGENTS } from "@/lib/agents";
import { TASKS } from "@/lib/tasks";
import { WORKFLOWS } from "@/lib/workflows";
import { BRAND, TAGLINE } from "@/lib/brand";
import { Avatar, Logo } from "@/components/avatar";

const STEPS = [
  ["1", "Cuéntale tu negocio", "Responde unas preguntas con Alma o sube tus documentos. Ese es tu Cerebro: lo que todo el equipo sabe de ti."],
  ["2", "Elige qué necesitas", "Chatea con un especialista, completa una tarea con pocos datos o sigue un flujo paso a paso."],
  ["3", "Recibe trabajo listo para usar", "Anuncios, guiones, emails, planes y más, escritos con tu voz y tus datos. Tú revisas y decides."],
];

export default async function Home() {
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (user) redirect("/projects");

  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-4">
        <span className="flex items-center gap-2 text-lg font-bold"><Logo />{BRAND}</span>
        <Link href="/login" className="btn-secondary">Entrar</Link>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-4xl px-5 pb-16 pt-14 text-center sm:pt-20">
          <p className="mx-auto mb-5 inline-block rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
            {AGENTS.length} especialistas · {TASKS.length} tareas · {WORKFLOWS.length} flujos
          </p>
          <h1 className="text-4xl font-bold tracking-tight text-stone-900 sm:text-6xl">
            {TAGLINE.replace("con IA", "")}<span className="text-brand-600">con IA</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-stone-600">
            Un equipo de agentes que conoce tu negocio y trabaja tu marketing: estrategia, anuncios, contenido, emails y seguimiento. Sin saber de marketing.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link href="/login" className="btn-primary px-6 py-3 text-base">Empezar ahora</Link>
            <a href="#equipo" className="btn-secondary px-6 py-3 text-base">Conocer al equipo</a>
          </div>
        </section>

        <section className="border-y border-stone-200 bg-white">
          <div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 md:grid-cols-3">
            {STEPS.map(([n, title, text]) => (
              <div key={n}>
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">{n}</span>
                <h2 className="mt-4 text-lg font-semibold">{title}</h2>
                <p className="mt-2 text-stone-600">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="equipo" className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="text-center text-3xl font-bold tracking-tight">Tu equipo</h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-stone-600">Cada agente tiene su especialidad y todos comparten lo que saben de tu negocio.</p>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {AGENTS.map((a) => (
              <li key={a.id} className="card flex items-center gap-3 p-4">
                <Avatar id={a.id} name={a.name} size={44} />
                <div>
                  <p className="font-semibold">{a.name}</p>
                  <p className="text-sm text-stone-500">{a.role}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="mx-auto max-w-4xl px-5 pb-20">
          <div className="rounded-2xl bg-brand-900 px-6 py-12 text-center text-white">
            <h2 className="text-3xl font-bold tracking-tight">Pon a trabajar a tu equipo</h2>
            <p className="mx-auto mt-3 max-w-lg text-brand-200">Crea tu cuenta, completa tu Cerebro y genera tu primer entregable en minutos.</p>
            <Link href="/login" className="btn mt-7 bg-white px-6 py-3 text-base text-brand-900 hover:bg-brand-50">Crear mi cuenta</Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-stone-200 py-6 text-center text-sm text-stone-500">© {new Date().getFullYear()} {BRAND}</footer>
    </div>
  );
}
