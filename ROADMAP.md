# Brio — Estructura de desarrollo

Referencia de producto: https://vilma.ai/ (landing leída el 2026-12-08; es marketing, no garantiza el alcance real de cada función).
Stack: Next.js 16 · Supabase (auth, DB, RLS) · API de Claude (Sonnet 5.5 por defecto, Haiku 5.5 para tareas baratas) · Vercel.

## 1. Estado actual (2026-12-08)

| Área | Estado |
|---|---|
| Auth, proyectos (crear, renombrar), RLS | Hecho |
| Cerebro (`brain_profile`) + agente entrevistador (Alma) | Hecho |
| Chat con historial (`conversations`, `messages`) | Hecho |
| Agentes: Alma, Brio, Irene, Vera, Teo, Cleo | Hecho (6) |
| Tareas inteligentes (7) con ejecución y resultados (`task_runs`) | Hecho |
| Ayuda por tarea (Haiku, `api/tasks/help`) | Hecho |
| Registro de uso y desglose de tokens, límite mensual (`usage.ts`, `plans.ts`) | Hecho |
| Cobro / pagos | Pospuesto (monetización sin definir) |
| Documentos del Cerebro (`brain_docs`, 0 filas) | Sin uso / sin terminar |

Archivos clave: `src/lib/agents.ts`, `src/lib/tasks.ts`, `src/lib/brain.ts`, `src/lib/usage.ts`, `src/lib/plans.ts`, `src/app/api/chat`, `src/app/api/tasks`, `supabase/migrations/`.

## 2. Fase 1 — Equipo de agentes (siguiente)

Objetivo: "dirige tu propio equipo de IA". Un agente = prompt con rol sobre `BASE` + contexto del Cerebro, en `agents.ts`.

Cinco agentes nuevos propuestos (los que hoy faltan frente a Vilma.ai):

1. **Dante — Publicidad digital.** Audiencias, ángulos y estructura de campañas. Pareja natural de la tarea "Anuncios para Meta Ads".
2. **Olivia — Estrategia de marca.** Posicionamiento, propuesta de valor, voz de marca. Alimenta `brand_voice` y `offer` del Cerebro.
3. **Rafa — Growth.** Hipótesis, experimentos, priorización por impacto/esfuerzo.
4. **Mateo — Producción multimedia.** Guiones de video y reels. Pareja de "Guion de VSL" e "Ideas para reels".
5. **Celia — CRM y automatización.** Secuencias de email, seguimiento de leads, embudos. Pareja de "Guion de llamada de ventas".

Tareas de esta fase:
- [ ] Definir los 5 prompts en `agents.ts` (decidir `model`/`effort` de cada uno).
- [ ] Selector de agente en el chat con rol visible (revisar si ya existe en `chat.tsx`).
- [ ] Asociar cada tarea a un agente responsable (campo `agent` en `tasks.ts`).
- [x] Brio conoce el equipo y las tareas y deriva al especialista (`api/chat`).

## 3. Fase 2 — Más tareas

- [x] Ampliadas de 7 a 26 tareas (`src/lib/tasks-more.ts`), repartidas entre los agentes.
- [x] Cada tarea con `help`.
- [ ] Buscador o categorías en `/tareas`.

## 4. Fase 3 — Flujos de trabajo (hecha, pendiente de probar)

- [x] Modelo de flujo: secuencia de tareas; cada paso recibe como contexto los resultados anteriores (`src/lib/workflows.ts`, `api/tasks/run`).
- [x] Migración `0005_workflows.sql`: tabla `workflow_runs` y columnas `workflow_run_id` y `step` en `task_runs` (aplicada en Supabase).
- [x] Pantallas `/p/<id>/flujos` (lista y arranque) y `/p/<id>/flujos/<flujo>?run=<id>` (paso a paso, con ayuda).
- [x] 4 recetas: Lanzar una oferta, Campaña de anuncios, Contenido del mes, Sistema de seguimiento de ventas.
- [ ] Editar el resultado de un paso antes de pasar al siguiente.
- [ ] Repetir un paso desde el flujo.

## 5. Fase 4 — Cerebro más rico

- [x] Documentos del Cerebro: texto pegado o archivos PDF (con texto, hasta 3,5 MB, lectura con `unpdf`), .txt, .md y .csv (hasta 20, 60.000 caracteres). Se resumen una vez con Haiku y solo el resumen (máx. 8 docs) entra al contexto de todos los agentes..
- [x] "Entrevista del día": aviso en el chat que lleva a Alma si hoy no hubo entrevista y muestra cuántos datos faltan.
- [x] Mapa del negocio: botón en el Cerebro que extrae conceptos con Haiku (una llamada barata) y los dibuja en SVG; se guarda en `brain_profile.graph`. Los errores de documentos ahora se muestran en pantalla.

## 6. Fase 5 — Producto y cobro

- [x] Onboarding guiado: plantillas de Cerebro por rubro (`templates.ts`, solo con Cerebro vacío, nunca pisa lo escrito) y lista "Primeros pasos" en el chat (Cerebro → primera tarea → primer flujo).
- [x] Exportar y editar resultados: copiar, .md, Word, PDF (imprimir) y edición manual guardada (en un flujo, los pasos siguientes usan la versión editada).
- [x] Biblioteca (`/p/<id>/biblioteca`): todo lo generado, con búsqueda, filtro por agente, favoritos (migración 0008).
- [ ] Planes y pagos (decisión pendiente: moneda, mensual/anual, niveles, pasarela). Hecho: límite por costo real de la API (`pricing.ts` + `plans.ts` budgetUsd). Falta fijar precios y pasarela.
- [x] Página "Mi plan" (/plan) con consumo del mes y aviso al llegar al límite.

## 7. Fase 6 — Funciones grandes (a largo plazo)

Requieren APIs externas, permisos de usuario y más costo operativo:
- Estudio creativo (imágenes, carruseles, video).
- Reportes de redes (Instagram, YouTube, LinkedIn).
- Integraciones con acciones (Gmail, Calendar, Slack, etc.) con aprobación del usuario.
- **Integraciones por MCP** (objetivo: hacer todo sin salir de la app). Estructura hecha (primer proveedor: Higgsfield): cliente OAuth 2.1 con PKCE y registro dinámico (`lib/mcp/oauth.ts`), tokens cifrados AES-256-GCM (`crypto.ts`, variable `MCP_TOKEN_KEY`), renovación automática (`connection.ts`), pantalla `/conexiones`, ruta `/api/mcp/run` (conector MCP de la API de Claude, beta `mcp-client-2025-11-20`, Haiku como orquestador) y pantalla "Estudio" que exige confirmar el gasto de créditos. Migración 0009. Segundo proveedor hecho: **Meta Ads en solo lectura** (permiso `ads_read`, pantalla Reportes con Dante, sin refresh token: al vencer hay que reconectar; `providers.ts` define `kind`, `scopes` y `refresh` por servicio). Falta: probar con cuentas reales (Higgsfield paga; Meta con cuenta publicitaria: confirmar que Meta acepta el registro dinámico de Brío y si `ads_read` alcanza para usar el MCP o pide `ads_mcp_management`); **Google Ads y OpenAI Ads** (investigado 2026-12-09, ninguno tiene MCP remoto oficial: Google Ads tiene MCP oficial de código abierto, solo lectura, pero local/autoalojado (github.com/googleads/google-ads-mcp, 3 herramientas con GAQL); OpenAI Ads tiene API publicada (clave por cuenta publicitaria) y solo MCP de terceros. Camino recomendado: proveedor "API directa" de solo lectura con herramientas propias de Brío y clave/OAuth cifrados, en vez del conector MCP; para Google Ads hace falta developer token aprobado por Google);
- **Dashboards sobre Reportes**: guardar instantáneas con datos estructurados (KPIs, series, tablas) y dibujarlas en Brío (SVG, sin librería). Ideal con API directa, donde los números se traen sin pasar por el modelo (exactos y baratos) y la IA solo comenta; con MCP pasan por el modelo (riesgo de error de transcripción, más tokens). Actualización manual primero, programada después. crear campañas siempre pausadas y con aprobación por cambio; ver qué herramientas expone para refinar el prompt y mostrar los archivos generados; Instagram (sin servidor MCP oficial; exige revisión de Meta); aprobación por herramienta si se suman acciones que publican.

## 8. Principios

- Costo: Haiku para ayudas y tareas simples; caché de prompt; registrar cada llamada en `usage_events`.
- Todo agente y tarea parte del contexto del Cerebro; si falta, lo dice y remite al Cerebro.
- No inventar datos del negocio ni prometer resultados garantizados.
- Migraciones numeradas en `supabase/migrations/` y aplicadas también en Supabase.
- Commits pequeños por función; push a `main` despliega en Vercel.

## 9. Pendientes sueltos

- Verificar en producción: chat de varios mensajes, ejecutar una tarea, renombrar proyecto, y revisar tokens/caché/modelo en `usage_events`. (`task_runs` seguía en 0 el 2026-12-08.)
- Confirmar que el deploy de Vercel del último push terminó bien.
