# Plan de pruebas (hacerlas todas juntas)

Entorno: `npm run dev` en `E:\Proyectos\vilma\app` → http://localhost:3000 (o producción en Vercel).
Antes de empezar: tener un proyecto con el Cerebro medianamente completo (oferta, cliente ideal, voz de marca).
Anotá al lado de cada prueba: OK / FALLA + qué pasó. Al final, el bloque 6 revisa el consumo en la base.

## 1. Agentes en el chat
Selector de agente en `/p/<proyecto>`. Para cada uno, mandar el mensaje de prueba y comprobar que responde en su rol, en español, usando datos del Cerebro y sin inventar cifras.

| Agente (id) | Rol | Mensaje de prueba | OK |
|---|---|---|---|
| lia | Entrevistadora | "hola" → debe hacer UNA pregunta con sugerencia y guardar solo lo confirmado | [ ] |
| brio | Estratega | "Quiero hacer anuncios" → debe derivar a `pablo` y mencionar la tarea de Meta Ads | [ ] |
| brio | Estratega | "Quiero un guion para un video de ventas" → debe derivar a `santi` | [ ] |
| nora | Investigadora | "¿Quién es mi cliente ideal?" | [ ] |
| luna | Copywriter | "Escribime un anuncio corto" → 2 o 3 variantes con ángulo | [ ] |
| toni | Contenido y SEO | "Ideas de artículos para mi blog" | [ ] |
| isa | Redes | "¿Qué publico esta semana en Instagram?" | [ ] |
| pablo | Publicidad | "¿Qué objetivo elijo en Meta Ads?" → explica simple, sin prometer resultados | [ ] |
| marta | Marca | "Ayudame a definir mi voz de marca" → ofrece 2 o 3 opciones | [ ] |
| max | Growth | "¿Cómo consigo más contactos?" → hipótesis, métrica, prioridad | [ ] |
| santi | Multimedia | "Guion de un reel de 30 segundos" → gancho, desarrollo, cierre | [ ] |
| sonia | CRM | "Quiero hacer seguimiento a quien no contestó" | [ ] |

Historial: recargar la página, comprobar que la conversación sigue, y que aparece en la barra lateral con el nombre del agente correcto.

## 2. Tareas inteligentes (26)
Ruta: `/p/<proyecto>/tareas` (agrupadas por agente). En cada una:
1. Abrir la tarea y usar el panel de **Ayuda**: pedir "explicame la tarea" y una pregunta propia.
2. Completar los campos y pulsar **Generar**.
3. Verificar que el resultado se guarda y aparece en "ejecuciones anteriores" (tabla `task_runs`).

Marcar OK cuando: la ayuda es clara y sin jerga, el resultado respeta el formato pedido, usa el Cerebro y marca los supuestos.

| Tarea (id) | Agente | Campos a probar | Ayuda | Generar |
|---|---|---|---|---|
| plan-marketing | brio | presupuesto, actual, prioridad | [ ] | [ ] |
| plan-contenidos | toni | | [ ] | [ ] |
| anuncios-meta | pablo | objetivo Ventas / Captar contactos, 3 vs 5 variantes | [ ] | [ ] |
| guion-vsl | santi | | [ ] | [ ] |
| guion-llamada | sonia | | [ ] | [ ] |
| analisis-competencia | nora | | [ ] | [ ] |
| ideas-reels | santi | 5 / 10 / 15 ideas | [ ] | [ ] |
| propuesta-valor | marta | dejar "diferencial" vacío (opcional) | [ ] | [ ] |
| posicionamiento | marta | cada nivel de precio | [ ] | [ ] |
| voz-marca | marta | sin ejemplos ni adjetivos (campos opcionales) | [ ] | [ ] |
| anuncios-google | pablo | respetar límites: títulos ≤ 30 y descripciones ≤ 90 caracteres | [ ] | [ ] |
| remarketing | pablo | cada audiencia | [ ] | [ ] |
| pagina-ventas | luna | no debe inventar testimonios | [ ] | [ ] |
| emails-bienvenida | luna | 3 / 5 / 7 emails | [ ] | [ ] |
| asuntos-email | luna | ≤ 55 caracteres cada uno | [ ] | [ ] |
| experimentos-growth | max | cada meta y tiempo | [ ] | [ ] |
| priorizar-ideas | max | pegar 5 ideas, una por línea → tabla ordenada | [ ] | [ ] |
| seguimiento-leads | sonia | Email / WhatsApp / Ambos | [ ] | [ ] |
| mensajes-whatsapp | sonia | cada etapa | [ ] | [ ] |
| embudo-simple | sonia | campos opcionales vacíos | [ ] | [ ] |
| cliente-ideal | nora | debe separar dato de supuesto | [ ] | [ ] |
| tendencias-nicho | nora | no debe inventar cifras de mercado | [ ] | [ ] |
| articulo-blog | toni | cada extensión | [ ] | [ ] |
| calendario-editorial | toni | | [ ] | [ ] |
| carrusel-instagram | isa | 5 / 7 / 10 láminas | [ ] | [ ] |
| guion-video-youtube | santi | cada duración | [ ] | [ ] |

Casos de borde (probar al menos en 2 tareas):
- [ ] Campos obligatorios vacíos → mensaje de error claro.
- [ ] Proyecto con Cerebro vacío → la tarea avisa de lo que falta o hace supuestos marcados.
- [ ] Doble clic en Generar → no duplica ejecuciones ni cobra dos veces.

## 3. Navegación y proyectos
- [ ] Crear proyecto nuevo, renombrar y borrar (con confirmación).
- [ ] Barra del proyecto: Chat, Cerebro, Tareas.
- [ ] Tareas agrupadas por agente, sin duplicados.
- [ ] Un proyecto no ve datos de otro (probar con 2 proyectos).

## 4. Cerebro
- [ ] Editar los campos a mano y guardar.
- [ ] Hablar con Alma: confirma → guarda en el campo correcto; corrige → guarda la versión corregida.
- [ ] Un agente nuevo (p. ej. marta) usa lo guardado.

## 4b. Flujos de trabajo (`/p/<proyecto>/flujos`)
Para cada receta (lanzar-oferta, campana-anuncios, contenido-del-mes, sistema-seguimiento):
- [ ] "Empezar" crea el flujo y abre el paso 1 de 4.
- [ ] Cada paso tiene su ayuda y su formulario; al generar, el resultado queda guardado y el paso pasa a verde.
- [ ] El paso 2 en adelante se nota coherente con lo anterior (usa el cliente, la propuesta o el posicionamiento ya generados, no los reinventa).
- [ ] Al terminar el paso 4 el flujo muestra "Flujo terminado" y los 4 resultados desplegables.
- [ ] Salir y volver desde "Flujos en curso o terminados" retoma en el paso correcto.
- [ ] Dos flujos del mismo tipo a la vez no se mezclan.
- [ ] Abrir una URL de flujo con `run` inexistente o de otro proyecto da "no encontrado".
- [ ] Consumo: los pasos 3 y 4 gastan más tokens de entrada (llevan el contexto anterior); revisarlo en el bloque 6.

## 5. Límite de uso
- [ ] Con el límite mensual alcanzado (bajarlo temporalmente en `plans.ts` en local), el chat, las tareas y la ayuda responden 402 con mensaje útil, sin colgar.

## 6. Verificación en la base (la hago yo con Supabase MCP)
Después de las pruebas, avisarme y reviso:
- `usage_events`: una fila por llamada, con modelo correcto (Haiku en lia, ayudas, asuntos-email, voz-marca, priorizar-ideas, mensajes-whatsapp, calendario-editorial e ideas-reels; Sonnet en el resto).
- Desglose de tokens y que la caché de prompt aparezca en las llamadas repetidas.
- `task_runs`: una fila por ejecución, con inputs y output.
- `messages` / `conversations`: agente guardado y mensajes en orden.
- Consumo por tipo (chat vs tarea vs ayuda) para estimar el costo por usuario.

## 7. Registro de fallas
| Fecha | Prueba | Qué pasó | Estado |
|---|---|---|---|
| | | | |
| 2026-12-08 | anuncios-google y ayuda de tarea | Resultado y ayuda cortados a mitad de frase: usaron justo el tope de tokens (3000 y 1200) porque el razonamiento consumía el presupuesto | Corregido: tareas a 8000 tokens con esfuerzo bajo, ayuda a 2500, y aviso visible si se corta. Falta volver a probar en producción |
| 2026-12-08 | Chat con Brio y derivación | OK: deriva a Dante, Olivia, Vera y Celia con los nombres nuevos y sugiere la tarea de Google | OK |
| 2026-12-08 | anuncios-google (reintento tras el arreglo) | OK: resultado completo (3103 tokens, 6844 caracteres), títulos de 23 a 30 y descripciones de 70 a 88 caracteres. Mostraba una tabla de borradores descartados | Prompt ajustado para entregar solo la versión final. Falta confirmar tras el próximo deploy |
| 2026-12-08 | Flujo lanzar-oferta, pasos 1 y 2 | OK: se crea, guarda cada paso y avanza solo; el paso 2 usa el contexto del paso 1. Pasos 3 y 4 sin probar. Observación: el resultado largo del paso anterior queda desplegado y empuja el formulario del paso siguiente muy abajo | Corregido: el formulario del paso actual va arriba y los resultados anteriores debajo |
| 2026-12-08 | Flujo lanzar-oferta completo (4 pasos) + nuevo diseno | OK: los 4 pasos se guardan, terminan en frase completa y el formulario del paso actual queda arriba. Contexto crece por paso (cache escrita 2909, 4492 y 6657 tokens) y salida de 1627 a 4119 tokens | OK |
| 2026-12-08 | asuntos-email (Haiku, límite 55 car.) | OK: 10 asuntos de 38 a 49 caracteres, tabla con conteo, top 3 explicado. Avisa que el taller para pequeños negocios no coincide con el cliente del Cerebro | OK |
| 2026-12-08 | priorizar-ideas (Haiku, 5 ideas) | OK: tabla ordenada por puntaje, escala explicada, usa el Cerebro (finanzas B2B) para descartar el reel diario, incluye hipótesis y aviso de cifras orientativas | OK |
| 2026-12-08 | pagina-ventas (campo opcional vacío) | OK: no inventa testimonios ni cifras, deja todo entre corchetes y propone garantía marcada como supuesto. Lectura hecha con el texto aún generándose | OK |
| 2026-12-08 | Caso borde: campo obligatorio vacío (asuntos-email) | OK: el navegador bloquea el envío con "Please fill in this field", no se gasta ninguna llamada | OK |
| 2026-12-08 | Chat con los 12 agentes (mensajes de la tabla) | 11 responden bien y en su rol (Alma una sola pregunta con sugerencia; Brío deriva a Mateo y a Dante). Irene, Rafa y Mateo se cortaron a mitad de frase: el chat tenía tope de 2048 tokens y no avisaba | Corregido: tope 4096 y aviso "escribe continúa". Falta reconfirmar tras el deploy |
| 2026-12-08 | Formatos largos (artículo 2000 palabras, 7 emails, carrusel de 10, video de 15 min) | OK: los 4 terminan en frase completa, sin aviso de corte (17344, 9731, 4040 y 9609 caracteres) | OK |
| 2026-12-08 | Flujos campana-anuncios, contenido-del-mes y sistema-seguimiento | OK: los pasos se guardan y encadenan. Dos 400 fueron por valores de lista inválidos que mandé yo; el servidor los rechaza bien | OK |
| 2026-12-08 | Consumo en Supabase (30 llamadas, ~70.600 tokens de salida) | El caché se escribió 38.651 tokens y se leyó 0: en tareas puntuales solo encarece | Corregido: sin caché en tareas y ayuda (se mantiene en el chat) |
| 2026-12-09 | Fase 4: documentos del Cerebro y entrevista del día | Sin probar en producción. Probar: pegar un texto, subir un .md, ver el resumen, confirmar que un agente lo usa (p. ej. precio del documento en una respuesta de Vera), eliminar, el límite de 20 y la tarjeta "Entrevista del día" | [ ] |
| 2026-12-09 | Fase 4: PDF, mensajes de error y mapa del negocio | Sin probar en producción. Probar: subir un PDF con texto, uno escaneado (debe avisar), un .exe (formato), pegar texto corto, "Generar mapa" con Cerebro vacío (aviso) y con datos (dibujo), "Actualizar mapa" | [ ] |
| 2026-12-09 | Rediseño visual (landing, login, proyectos, chat, tareas, flujos, Cerebro) | Landing y login revisadas en local con captura. Las pantallas internas necesitan sesión: revisar a mano en escritorio y en celular | [ ] |
| 2026-12-09 | Pruebas pendientes en producción (tras el push 4ffaae3) | OK: chat de Irene, Rafa y Mateo termina en frase completa (3931, 3883 y 2905 caracteres, sin corte); anuncios-google ya no muestra borradores y termina bien; el caché de tareas quedó en 0. FALLA: agregar documento en el Cerebro dio error de servidor y no guardó nada | Causa: las server actions capturaban la función `back` de la página (no se puede). Movida a nivel de módulo. Falta reprobar documento, error "corto", mapa y borrado |
| 2026-12-09 | Límite de uso (plan cambiado a free un momento, con permiso, y restaurado a max) | OK: chat, tareas y ayuda responden 402 "Alcanzaste el límite mensual de tu plan" sin llamar a la API de Anthropic (0 tokens gastados) | OK |
| 2026-12-09 | Exportar/editar, Biblioteca y onboarding con plantillas | Implementado (commit pendiente de probar en producción). Probar: copiar, .md, Word y PDF de un resultado; editar y guardar (y en un flujo ver que el paso siguiente usa la versión editada); Biblioteca con búsqueda, filtro por agente, favoritos; proyecto nuevo con plantilla (no pisa un Cerebro con datos) y lista Primeros pasos | [ ] |
| 2026-12-09 | MCP: estructura de conexiones (Higgsfield) | Pruebas automáticas OK (17): cifrado AES-GCM (ida y vuelta, manipulación, otra clave), PKCE contra el vector de la RFC 7636, registro, canje de código, renovación y rechazo de refresh inválido contra un servidor OAuth falso, y descubrimiento + URL de autorización contra Higgsfield real (solo lectura). Sin probar con cuenta real: conectar, generar en el Estudio y ver el resultado. Requiere definir MCP_TOKEN_KEY en Vercel | [ ] |
| 2026-12-09 | Panel por API directa (Meta, Google Ads, OpenAI Ads) | Pruebas automáticas OK (22) con respuestas simuladas: rangos y período anterior, derivadas, Meta (paginación, prioridad de conversiones, token vencido 190, límite), Google (GAQL, micros, MCC descartado, developer-token), OpenAI (paginación after/last_id, clave solo en header, reintento sin conversiones). Sin probar con cuentas reales: login de Meta y Google, elección de cuenta, Traer datos, análisis. Riesgos: nombres de campos de OpenAI Ads según su documentación; app de Meta en modo desarrollo solo sirve a usuarios con rol; developer token de Google requiere aprobación | [ ] |
