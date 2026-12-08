# Brio — Estructura de desarrollo

Referencia de producto: https://vilma.ai/ (landing leída el 2026-12-08; es marketing, no garantiza el alcance real de cada función).
Stack: Next.js 16 · Supabase (auth, DB, RLS) · API de Claude (Sonnet 5.5 por defecto, Haiku 5.5 para tareas baratas) · Vercel.

## 1. Estado actual (2026-12-08)

| Área | Estado |
|---|---|
| Auth, proyectos (crear, renombrar), RLS | Hecho |
| Cerebro (`brain_profile`) + agente entrevistador (Lía) | Hecho |
| Chat con historial (`conversations`, `messages`) | Hecho |
| Agentes: Lía, Brio, Nora, Luna, Toni, Isa | Hecho (6) |
| Tareas inteligentes (7) con ejecución y resultados (`task_runs`) | Hecho |
| Ayuda por tarea (Haiku, `api/tasks/help`) | Hecho |
| Registro de uso y desglose de tokens, límite mensual (`usage.ts`, `plans.ts`) | Hecho |
| Cobro / pagos | Pospuesto (monetización sin definir) |
| Documentos del Cerebro (`brain_docs`, 0 filas) | Sin uso / sin terminar |

Archivos clave: `src/lib/agents.ts`, `src/lib/tasks.ts`, `src/lib/brain.ts`, `src/lib/usage.ts`, `src/lib/plans.ts`, `src/app/api/chat`, `src/app/api/tasks`, `supabase/migrations/`.

## 2. Fase 1 — Equipo de agentes (siguiente)

Objetivo: "dirige tu propio equipo de IA". Un agente = prompt con rol sobre `BASE` + contexto del Cerebro, en `agents.ts`.

Cinco agentes nuevos propuestos (los que hoy faltan frente a Vilma.ai):

1. **Pablo — Publicidad digital.** Audiencias, ángulos y estructura de campañas. Pareja natural de la tarea "Anuncios para Meta Ads".
2. **Marta — Estrategia de marca.** Posicionamiento, propuesta de valor, voz de marca. Alimenta `brand_voice` y `offer` del Cerebro.
3. **Max — Growth.** Hipótesis, experimentos, priorización por impacto/esfuerzo.
4. **Santi — Producción multimedia.** Guiones de video y reels. Pareja de "Guion de VSL" e "Ideas para reels".
5. **Sonia — CRM y automatización.** Secuencias de email, seguimiento de leads, embudos. Pareja de "Guion de llamada de ventas".

Tareas de esta fase:
- [ ] Definir los 5 prompts en `agents.ts` (decidir `model`/`effort` de cada uno).
- [ ] Selector de agente en el chat con rol visible (revisar si ya existe en `chat.tsx`).
- [ ] Asociar cada tarea a un agente responsable (campo `agent` en `tasks.ts`).
- [x] Brio conoce el equipo y las tareas y deriva al especialista (`api/chat`).

## 3. Fase 2 — Más tareas

- [ ] Ampliar de 7 a ~25 tareas, repartidas entre los agentes (landing, secuencia de emails, propuesta de valor, calendario editorial, hipótesis de growth, etc.).
- [ ] Cada tarea con `help` (ya es requisito del modelo de datos).
- [ ] Buscador o categorías en `/tareas`.

## 4. Fase 3 — Flujos de trabajo

- [ ] Modelo de flujo: secuencia de tareas donde la salida de una alimenta a la siguiente (p. ej. investigar → posicionar → anuncios).
- [ ] Tabla `workflow_runs` (migración nueva) y pantalla de avance.
- [ ] 3 a 5 "recetas" iniciales.

## 5. Fase 4 — Cerebro más rico

- [ ] Subida de documentos fuente a `brain_docs` (extracción de texto y uso como contexto, cuidando el costo de tokens).
- [ ] "Entrevista del día": una pregunta diaria de Lía para ir ampliando el Cerebro.
- [ ] Vista en grafo de conceptos del negocio (opcional, bajo prioridad).

## 6. Fase 5 — Producto y cobro

- [ ] Onboarding guiado: Cerebro → primera tarea.
- [ ] Planes y pagos (decisión pendiente: moneda, mensual/anual, niveles, pasarela). Ya existen `plans.ts` y el límite de tokens como base.
- [ ] Página "Mi plan" con consumo del mes y aviso útil al llegar al límite.

## 7. Fase 6 — Funciones grandes (a largo plazo)

Requieren APIs externas, permisos de usuario y más costo operativo:
- Estudio creativo (imágenes, carruseles, video).
- Reportes de redes (Instagram, YouTube, LinkedIn).
- Integraciones con acciones (Gmail, Calendar, Slack, etc.) con aprobación del usuario.

## 8. Principios

- Costo: Haiku para ayudas y tareas simples; caché de prompt; registrar cada llamada en `usage_events`.
- Todo agente y tarea parte del contexto del Cerebro; si falta, lo dice y remite al Cerebro.
- No inventar datos del negocio ni prometer resultados garantizados.
- Migraciones numeradas en `supabase/migrations/` y aplicadas también en Supabase.
- Commits pequeños por función; push a `main` despliega en Vercel.

## 9. Pendientes sueltos

- Verificar en producción: chat de varios mensajes, ejecutar una tarea, renombrar proyecto, y revisar tokens/caché/modelo en `usage_events`. (`task_runs` seguía en 0 el 2026-12-08.)
- Confirmar que el deploy de Vercel del último push terminó bien.
