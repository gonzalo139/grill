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
- **Integraciones por MCP** (objetivo: hacer todo sin salir de la app). Estructura hecha (primer proveedor: Higgsfield): cliente OAuth 2.1 con PKCE y registro dinámico (`lib/mcp/oauth.ts`), tokens cifrados AES-256-GCM (`crypto.ts`, variable `MCP_TOKEN_KEY`), renovación automática (`connection.ts`), pantalla `/conexiones`, ruta `/api/mcp/run` (conector MCP de la API de Claude, beta `mcp-client-2025-11-20`, Haiku como orquestador) y pantalla "Estudio" que exige confirmar el gasto de créditos. Migración 0009. Falta (Higgsfield):  probar con cuentas reales (Higgsfield paga; Meta con cuenta publicitaria: confirmar que Meta acepta el registro dinámico de Brío y si `ads_read` alcanza para usar el MCP o pide `ads_mcp_management`); - [x] **Panel de publicidad por API directa** (`/p/<id>/panel`, solo lectura): Meta Ads (Marketing API, login con Facebook, `ads_read`, token de ~60 días), Google Ads (API REST v26 con GAQL, OAuth con refresh token, developer token) y OpenAI Ads (API `api.ads.openai.com/v1`, clave por cuenta). Formato común (`lib/ads/types.ts`), instantáneas en `ad_snapshots`, credenciales cifradas en `ad_connections` (migración 0010), KPIs con comparación contra el período anterior, gráficos SVG propios, tabla de campañas y análisis de Dante sobre las cifras exactas. Los números no pasan por el modelo. Falta: probar con cuentas reales; actualización programada; varias cuentas por plataforma; comparar plataformas en un solo tablero; crear campañas pausadas con aprobación.

## 8. Principios

- Costo: Haiku para ayudas y tareas simples; caché de prompt; registrar cada llamada en `usage_events`.
- Todo agente y tarea parte del contexto del Cerebro; si falta, lo dice y remite al Cerebro.
- No inventar datos del negocio ni prometer resultados garantizados.
- Migraciones numeradas en `supabase/migrations/` y aplicadas también en Supabase.
- Commits pequeños por función; push a `main` despliega en Vercel.

## 9. Pendientes sueltos

- Verificar en producción: chat de varios mensajes, ejecutar una tarea, renombrar proyecto, y revisar tokens/caché/modelo en `usage_events`. (`task_runs` seguía en 0 el 2026-12-08.)
- Confirmar que el deploy de Vercel del último push terminó bien.

- [x] **Cupo de IA visible**: aviso en la barra del proyecto al 80 % y al 100 % del tope mensual, y gráfico "Consumo por día" en Mi plan. Falta: aviso por email (requiere un servicio de correo) y alerta al administrador.

- [x] **Imágenes con Nano Banana** (Estudio): Dante mejora la descripción con el Cerebro, se genera con la Interactions API de Gemini (modelo `gemini-nano-banana-3`, 1K), se guarda en Storage (bucket privado `creativos`, migración 0011) y aparece en una galería. Cupo mensual por plan = `PLANS.credits` (gratis 3, Pro 50, Max 100); la clave `GEMINI_API_KEY` es de Brío, así que el costo (~US$ 0,03-0,05 por imagen) hay que cubrirlo en el precio. Sin probar contra la API real. Falta: editar una imagen existente, carrusel completo (copy + imágenes coherentes), logo/fotos de producto como referencia.
- [ ] **Video**: Veo 3.1 en la Gemini API se dio de baja el 22/10/2026; lo reemplaza Gemini Omni (`gemini-omni-1.2-flash`): 3-15 s, 9:16 y 16:9, audio nativo, hasta 1080p, misma Interactions API. Falta verificar precio por segundo y retención de archivos antes de construir.
- [ ] **TikTok**: Ads (Marketing API, solo lectura) encaja como cuarto proveedor del Panel; requiere app aprobada en TikTok for Business (días). Publicar: las apps sin auditar solo publican en privado (máx. 5 usuarios/24 h); la auditoría exige producto real con políticas de privacidad.

- [x] **Cola de contenido + Noa (community manager)** (`/p/<id>/cola`, migración 0012): borrador → lista → aprobada → publicada, con fecha y hora (Argentina), red y formato, imagen del Estudio adjunta y descarga. Noa deja cada pieza lista (epígrafe, hashtags, mejor momento, texto alternativo, qué falta) y arma borradores desde un calendario/ideas de reels/carrusel ya generados. Brío no publica: avisa lo que toca publicar y entrega la pieza. Falta: publicación automática (Instagram/Facebook con Meta, requiere revisión de permisos; TikTok solo privado hasta la auditoría), aviso por email, medir resultados de cada pieza en el Panel.

- [x] **Equipos** (`/p/<id>/equipo`, migración 0013): el dueño invita por correo (sin servicio de correo: la invitación se acepta sola cuando la persona entra con ese correo y abre "Tus proyectos"). Los miembros ven y editan todo el proyecto (Cerebro, chat, tareas, cola, Estudio, Panel); solo el dueño invita, quita, renombra y borra. Cada persona consume su propio cupo de IA. Lugares por plan en `PLANS.members` (gratis 0, Pro 2, Max 10). Seguridad probada en la base con tres perfiles (intruso, miembro, dueño). Falta: roles de solo lectura, equipos a nivel organización (varios proyectos), invitación por email, auditoría de quién hizo qué. Verificado el 2026-12-09: Supabase exige confirmar el correo al registrarse (`mailer_autoconfirm: false`), así que nadie puede reclamar la invitación de un correo ajeno. Pendiente en el panel de Supabase: activar la protección contra contraseñas filtradas.
- [x] Corregido: las políticas de Storage de 0011 comparaban con `projects.name` en lugar de la ruta del archivo (la subida de imágenes habría fallado); rehechas en 0013.

- [x] **Video con Gemini Omni** (Estudio): clips de 5, 8 o 10 s en 720p, vertical u horizontal, con audio; Dante puede mejorar la descripción. Comparte el cupo de créditos con las imágenes (1,5 créditos por segundo: 8, 12 o 15 por clip; costo real ~US$ 0,07/s, un clip de 10 s ≈ US$ 0,70). Se guarda en Storage (bucket de 50 MB) y se puede adjuntar a una pieza de la cola. Sin probar contra la API real. Riesgos: la respuesta llega en línea (base64) y Google recomienda URI para videos de más de ~4 MB; la generación puede tardar más que el límite de la función (se fijó 300 s); no se verificó retención, límites de uso ni precio con audio. Falta: reel de varias escenas, extender un clip, imagen a video, 1080p.

- [x] **Misiones: los agentes trabajan solos y se comunican** (`/p/<id>/misiones`, migración 0015): tres misiones (Reunión semanal: Brío + Dante + Rafa + Noa; Revisión de anuncios: Dante + Rafa + Vera; Contenido de la semana: Noa + Teo + Cleo + Mateo). Brío (o el líder) reparte tareas, los especialistas trabajan en paralelo y pueden **consultarse entre sí** con la herramienta `consultar_agente` (máx. 2 consultas, la respuesta la da un modelo barato), el líder lee los aportes, resuelve contradicciones y entrega un informe con "lo que tenés que hacer vos"; Noa deja hasta 7 borradores en la cola. Antes de empezar actualiza los datos de Meta/Google/OpenAI Ads si pasaron más de 12 h. Cada misión tiene un tope de costo (US$ 0,7 a 0,9, o lo que quede del cupo del mes), registra su consumo aunque falle, guarda la conversación entre agentes y el informe en la Biblioteca. **Programación semanal** por cron diario (`vercel.json`, `/api/cron/missions`): requiere `SUPABASE_SERVICE_ROLE_KEY` y `CRON_SECRET` en Vercel; solo planes pagos y solo el dueño; el consumo va a su plan. Límites conocidos: una misión a la vez por proyecto; el cron procesa unas pocas misiones por pasada (con muchos clientes hace falta una cola, p. ej. Inngest o Vercel Queues); las misiones tardan 1-3 minutos y dependen del límite de duración de la función. Falta: probarlas con la IA real, más misiones (investigación de competencia, reporte mensual), que los agentes conversen entre sí en el chat, avisos por correo cuando termina una misión programada, y acciones con aprobación (que un agente prepare un cambio y la persona lo apruebe con un clic).

- [x] **Misiones diarias con topes de costo** (migración 0016): la «Revisión de anuncios» puede programarse todos los días (las demás, una vez por semana). El cron diario corre las que toquen; el trabajo automático tiene un tope mensual del 50 % del cupo de IA del dueño (el resto queda para uso a pedido) y no gasta si el proyecto no tiene datos de anuncios. Sigue requiriendo `SUPABASE_SERVICE_ROLE_KEY` y `CRON_SECRET` en Vercel. Falta: alertas al entrar (anuncio que gasta sin convertir), tarjetas de aprobación con un clic para ejecutar las recomendaciones, aviso por correo y una cola de trabajos para muchos clientes.

- [x] **Alertas al entrar** (`components/alerts-notice.tsx`, `lib/ads/alerts.ts`): en Chat y Misiones, una barra desplegable avisa qué anuncios necesitan atención según el último dato guardado del Panel: campañas que gastan ≥10 % sin convertir, campañas con costo por conversión más del doble del promedio, costo que subió ≥25 % frente al período anterior, y gasto que sube ≥20 % con menos conversiones. Reglas simples, sin IA y sin costo; se actualizan con cada corrida de la revisión de anuncios (o al abrir el Panel). Falta: aviso por correo y descartar alertas.

- Tarjetas de aprobación (Chat y Misiones): piezas en borrador/lista con Aprobar / Descartar de un clic (pasa a "aprobada"). Sin publicación automática ni acciones sobre campañas (las APIs de anuncios son de solo lectura).
