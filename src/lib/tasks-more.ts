import type { Task } from "./tasks";

const CHEAP = "claude-haiku-5-5";

/** Tareas de la Fase 2 del roadmap. Se suman a las base en tasks.ts. */
export const MORE_TASKS: Task[] = [
  // ───── Marta: marca ─────
  {
    id: "propuesta-valor",
    name: "Propuesta de valor",
    description: "Una frase clara de por qué te eligen a vos y no a otro.",
    agent: "marta",
    fields: [
      { key: "problema", label: "¿Qué problema principal resolvés?", type: "textarea", placeholder: "En palabras del cliente" },
      { key: "diferencial", label: "¿Qué te hace distinto?", type: "textarea", optional: true },
    ],
    prompt: `Redacta 3 opciones de propuesta de valor (una frase) y una versión extendida de 3 líneas para la mejor. Explica en una línea el criterio de cada opción y cómo verificarla con clientes reales.
Problema que resuelve: {{problema}}
Diferencial: {{diferencial}}`,
    help: "Qué es una propuesta de valor con un ejemplo cotidiano; la diferencia entre qué hacés y qué logra el cliente; cómo describir el problema con las palabras del cliente; qué hacer si la persona cree que no tiene diferencial (proponer ideas desde su Cerebro).",
  },
  {
    id: "posicionamiento",
    name: "Posicionamiento de marca",
    description: "Dónde te ubicás frente a la competencia y cómo comunicarlo.",
    agent: "marta",
    fields: [
      { key: "competidores", label: "Competidores o alternativas que conocés", type: "textarea", optional: true },
      { key: "precio", label: "Tu nivel de precio", type: "select", options: ["Económico", "Medio", "Premium"] },
    ],
    prompt: `Define el posicionamiento: para quién es, qué categoría ocupa, el beneficio principal y la razón para creer. Incluye una declaración de posicionamiento de una frase, 3 mensajes clave y qué NO decir.
Competidores: {{competidores}}
Nivel de precio: {{precio}}`,
    help: "Qué es posicionarse (ocupar un lugar claro en la cabeza del cliente); por qué el nivel de precio condiciona el mensaje; cómo nombrar competidores aunque sean indirectos (WhatsApp, hacerlo uno mismo); que no se necesita ser el mejor sino el más claro para alguien.",
  },
  {
    id: "voz-marca",
    name: "Voz y tono de marca",
    description: "Cómo habla tu marca, con ejemplos para reutilizar.",
    agent: "marta",
    model: CHEAP,
    fields: [
      { key: "ejemplos", label: "Textos tuyos o marcas que te gustan", type: "textarea", optional: true },
      { key: "adjetivos", label: "3 adjetivos para tu marca", type: "text", optional: true, placeholder: "Ej: cercana, profesional, directa" },
    ],
    prompt: `Define la voz y el tono: 4 rasgos con descripción, palabras que SÍ usar y que NO, 3 ejemplos de frase "antes y después", y una guía de tono para redes, email y ventas.
Ejemplos de referencia: {{ejemplos}}
Adjetivos: {{adjetivos}}`,
    help: "Qué es la voz de marca (la personalidad al escribir) y por qué evita que los textos suenen genéricos; cómo elegir adjetivos si no sabe; que pegar textos propios mejora mucho el resultado.",
  },

  // ───── Pablo: publicidad ─────
  {
    id: "anuncios-google",
    name: "Anuncios de búsqueda en Google",
    description: "Títulos, descripciones y palabras clave para Google Ads.",
    agent: "pablo",
    fields: [
      { key: "servicio", label: "Producto o servicio a anunciar", type: "text" },
      { key: "ubicacion", label: "Zona donde vendés", type: "text", optional: true, placeholder: "Ciudad, país o 'online'" },
    ],
    prompt: `Arma un grupo de anuncios de búsqueda para Google Ads: 15 títulos (máx. 30 caracteres), 4 descripciones (máx. 90), 15 palabras clave en concordancia sugerida, 10 palabras clave negativas y 4 extensiones. Indica la intención de búsqueda de cada grupo de palabras. Verifica los límites de caracteres sin mostrar borradores: entrega solo la versión final, sin tablas de intentos ni textos descartados.
Producto o servicio: {{servicio}}
Zona: {{ubicacion}}`,
    help: "Qué es Google Ads de búsqueda (aparecer cuando alguien busca algo) frente a Meta Ads; qué es una palabra clave y una negativa; por qué los títulos tienen límite de caracteres; cuánto presupuesto mínimo tiene sentido probar sin prometer resultados.",
  },
  {
    id: "remarketing",
    name: "Campaña de remarketing",
    description: "Cómo volver a hablarle a quien ya visitó o te escribió.",
    agent: "pablo",
    fields: [
      { key: "audiencia", label: "¿A quién querés volver a impactar?", type: "select", options: ["Visitaron la web", "Interactuaron en redes", "Dejaron el carrito", "Ya me compraron"] },
      { key: "oferta", label: "Oferta o incentivo", type: "text", optional: true },
    ],
    prompt: `Diseña una campaña de remarketing para esta audiencia. Incluye: segmentación y ventana de tiempo, 3 anuncios con distinto ángulo (recordatorio, objeción, incentivo), frecuencia máxima sugerida y cómo medir si funciona.
Audiencia: {{audiencia}}
Oferta: {{oferta}}`,
    help: "Qué es el remarketing (mostrar anuncios a quien ya te conoce) y por qué suele rendir mejor que llegar a gente nueva; qué se necesita instalar (píxel de Meta o etiqueta de Google) y que sin eso no funciona; cómo elegir la audiencia.",
  },

  // ───── Luna: copy ─────
  {
    id: "pagina-ventas",
    name: "Página de ventas",
    description: "Texto completo de una página que vende una oferta.",
    agent: "luna",
    fields: [
      { key: "oferta", label: "Qué vendés y a qué precio", type: "textarea" },
      { key: "garantia", label: "Garantía o respaldo", type: "text", optional: true },
    ],
    prompt: `Escribe el texto de una página de ventas con estas secciones: titular y subtítulo, problema, solución, beneficios, cómo funciona, prueba social (con marcadores para completar, sin inventar testimonios), oferta, garantía, preguntas frecuentes y llamado a la acción. Ofrece 3 opciones de titular.
Oferta: {{oferta}}
Garantía: {{garantia}}`,
    help: "Qué es una página de ventas y las partes que la componen; por qué no se deben inventar testimonios; cómo describir la oferta con precio y qué incluye; qué hacer después (pegarlo en la web y medir cuánta gente compra).",
  },
  {
    id: "emails-bienvenida",
    name: "Secuencia de emails de bienvenida",
    description: "Serie de emails para quien recién se suscribe.",
    agent: "luna",
    fields: [
      { key: "cantidad", label: "Cuántos emails", type: "select", options: ["3", "5", "7"] },
      { key: "objetivo", label: "Objetivo de la secuencia", type: "select", options: ["Generar confianza", "Hacer la primera venta", "Agendar una llamada"] },
    ],
    prompt: `Escribe una secuencia de {{cantidad}} emails de bienvenida. Objetivo: {{objetivo}}. Para cada email: día de envío, asunto con una alternativa, texto completo y llamado a la acción. Mantén un hilo narrativo entre ellos.`,
    help: "Qué es una secuencia de bienvenida y por qué es el momento de mayor atención; cuántos emails conviene según el objetivo; que se carga en una herramienta de email marketing; cuánto separar los envíos.",
  },
  {
    id: "asuntos-email",
    name: "Asuntos de email",
    description: "Ideas de asuntos para subir la apertura de tus emails.",
    agent: "luna",
    model: CHEAP,
    fields: [
      { key: "tema", label: "De qué trata el email", type: "textarea" },
      { key: "cantidad", label: "Cuántos asuntos", type: "select", options: ["10", "20"] },
    ],
    prompt: `Escribe {{cantidad}} asuntos de email con distintos estilos (curiosidad, beneficio, urgencia real, pregunta, número, personalizado). Máximo 55 caracteres cada uno, sin engaños ni mayúsculas excesivas. Marca los 3 mejores y por qué.
Tema: {{tema}}`,
    help: "Por qué el asunto decide si abren el email; qué evitar (promesas falsas, spam); que conviene probar dos asuntos distintos (prueba A/B).",
  },

  // ───── Max: growth ─────
  {
    id: "experimentos-growth",
    name: "Experimentos de crecimiento",
    description: "Hipótesis pequeñas para probar y aprender rápido.",
    agent: "max",
    fields: [
      { key: "meta", label: "¿Qué querés mejorar?", type: "select", options: ["Más visitas", "Más contactos", "Más ventas", "Más recompras"] },
      { key: "tiempo", label: "Tiempo semanal disponible", type: "select", options: ["Menos de 2 horas", "2 a 5 horas", "Más de 5 horas"] },
    ],
    prompt: `Propone 6 experimentos para "{{meta}}" que entren en {{tiempo}} por semana. Para cada uno: hipótesis, qué se hace, métrica y cuánto tiempo correrlo, impacto y esfuerzo (alto/medio/bajo). Ordénalos por prioridad y marca el primero para empezar esta semana.`,
    help: "Qué es un experimento de growth (probar algo pequeño y medir) en lugar de cambiar todo; qué es una hipótesis; por qué conviene empezar por uno solo; que los resultados pueden no ser los esperados y eso también enseña.",
  },
  {
    id: "priorizar-ideas",
    name: "Priorizar ideas de marketing",
    description: "Ordená tu lista de ideas por impacto y esfuerzo.",
    agent: "max",
    model: CHEAP,
    fields: [
      { key: "ideas", label: "Tus ideas (una por línea)", type: "textarea" },
    ],
    prompt: `Prioriza estas ideas. Devuelve una tabla con idea, impacto (1-5), esfuerzo (1-5), puntaje y justificación breve, ordenada de mayor a menor prioridad. Indica qué hacer ahora, qué dejar para después y qué descartar. Aclara los supuestos.
Ideas:
{{ideas}}`,
    help: "Qué significa impacto y esfuerzo; por qué no hay que hacerlo todo; cómo escribir las ideas (una por línea, aunque sean vagas); que el puntaje es una guía y no una verdad.",
  },

  // ───── Sonia: CRM ─────
  {
    id: "seguimiento-leads",
    name: "Seguimiento de contactos",
    description: "Secuencia de mensajes para no perder a quien mostró interés.",
    agent: "sonia",
    fields: [
      { key: "canal", label: "Canal", type: "select", options: ["Email", "WhatsApp", "Ambos"] },
      { key: "situacion", label: "¿Cuándo dejó de responder?", type: "select", options: ["Pidió información y no contestó", "Hizo una llamada y no decidió", "Recibió presupuesto y no respondió"] },
    ],
    prompt: `Diseña una secuencia de seguimiento por {{canal}} para este caso: {{situacion}}. Incluye 5 mensajes con día de envío, texto completo y propósito, un mensaje final de cierre respetuoso y cuándo dejar de insistir.`,
    help: "Por qué la mayoría de las ventas se pierden por falta de seguimiento; cuántas veces es razonable insistir sin molestar; diferencias entre email y WhatsApp; que se pueden enviar a mano o con una herramienta.",
  },
  {
    id: "mensajes-whatsapp",
    name: "Mensajes de WhatsApp para vender",
    description: "Plantillas listas para consultas, objeciones y cierres.",
    agent: "sonia",
    model: CHEAP,
    fields: [
      { key: "momento", label: "Etapa", type: "select", options: ["Primera respuesta", "Enviar precio", "Responder objeción", "Cerrar la venta", "Postventa"] },
    ],
    prompt: `Escribe 5 plantillas de WhatsApp para la etapa "{{momento}}": cortas, naturales, sin sonar a robot y con una pregunta que invite a responder. Indica cuándo usar cada una y deja campos entre [corchetes] para personalizar.`,
    help: "Por qué un mensaje corto y personalizado funciona mejor que uno largo; qué es una plantilla y cómo completar los datos entre corchetes; que conviene tener respuestas guardadas.",
  },
  {
    id: "embudo-simple",
    name: "Embudo de ventas simple",
    description: "El recorrido del cliente desde que te conoce hasta que compra.",
    agent: "sonia",
    fields: [
      { key: "entrada", label: "¿Cómo te conocen hoy?", type: "textarea", optional: true, placeholder: "Redes, recomendaciones, anuncios…" },
      { key: "venta", label: "¿Cómo cerrás la venta?", type: "select", options: ["Online sin hablar", "Por WhatsApp", "Por llamada", "En persona"] },
    ],
    prompt: `Diseña un embudo simple con 4 a 5 etapas: qué hace la persona en cada una, qué recibe de nosotros, qué herramienta alcanza y qué número medir. Marca el punto donde probablemente se pierde más gente y cómo mejorarlo.
Cómo te conocen: {{entrada}}
Cierre de venta: {{venta}}`,
    help: "Qué es un embudo (el camino del cliente por etapas) explicado sin jerga; que cada etapa se mide con un número; cómo contar cómo la conocen hoy aunque sea desordenado.",
  },

  // ───── Nora: investigación ─────
  {
    id: "cliente-ideal",
    name: "Cliente ideal detallado",
    description: "Perfil del cliente: qué quiere, qué teme y cómo decide.",
    agent: "nora",
    fields: [
      { key: "clientes", label: "Tus mejores clientes actuales", type: "textarea", optional: true, placeholder: "Qué tienen en común" },
    ],
    prompt: `Crea el perfil de cliente ideal: datos básicos, objetivos, frustraciones, miedos, objeciones, dónde busca información, qué palabras usa y cómo toma la decisión de compra. Marca qué es dato del Cerebro y qué es supuesto a validar, y propone 5 preguntas para validar con clientes reales.
Mejores clientes: {{clientes}}`,
    help: "Qué es un cliente ideal y por qué hablarle a todos no funciona; que lo basado en clientes reales es más confiable que lo imaginado; cómo validar los supuestos con conversaciones cortas.",
  },
  {
    id: "tendencias-nicho",
    name: "Oportunidades en tu nicho",
    description: "Temas, huecos y ángulos que la competencia no está cubriendo.",
    agent: "nora",
    fields: [
      { key: "foco", label: "Área de interés", type: "select", options: ["Contenido", "Oferta o producto", "Comunicación", "Precios"] },
    ],
    prompt: `Identifica 8 oportunidades en el área "{{foco}}" para este negocio: qué hueco existe, por qué importa, qué acción concreta tomar y qué tan seguro es el supuesto. No inventes datos ni cifras de mercado; indica claramente cuando algo requiere verificación.`,
    help: "Qué es una oportunidad de mercado (algo que la gente quiere y nadie atiende bien); que la herramienta no navega internet ni trae datos en vivo, así que hay que verificar; cómo elegir el área.",
  },

  // ───── Toni: contenido y SEO ─────
  {
    id: "articulo-blog",
    name: "Artículo de blog",
    description: "Un artículo completo pensado para posicionar en Google.",
    agent: "toni",
    fields: [
      { key: "tema", label: "Tema del artículo", type: "text" },
      { key: "palabra", label: "Palabra clave principal", type: "text", optional: true },
      { key: "largo", label: "Extensión", type: "select", options: ["Corto (600 palabras)", "Medio (1200 palabras)", "Largo (2000 palabras)"] },
    ],
    prompt: `Escribe un artículo de blog de extensión {{largo}} sobre "{{tema}}". Palabra clave: {{palabra}}. Incluye título SEO, meta descripción, estructura con subtítulos H2/H3, introducción con gancho, desarrollo útil con ejemplos y cierre con llamado a la acción. Sugiere 3 enlaces internos posibles.`,
    help: "Qué es SEO (aparecer en Google sin pagar) explicado simple; qué es una palabra clave y cómo elegirla si no sabe; que posicionar tarda meses; que conviene revisar los datos y agregar experiencia propia.",
  },
  {
    id: "calendario-editorial",
    name: "Calendario editorial del mes",
    description: "Qué publicar cada día, con tema y formato.",
    agent: "toni",
    model: CHEAP,
    fields: [
      { key: "frecuencia", label: "Publicaciones por semana", type: "select", options: ["2", "3", "5"] },
      { key: "canales", label: "Canales", type: "text", placeholder: "Ej: Instagram y blog" },
    ],
    prompt: `Arma un calendario editorial de 4 semanas con {{frecuencia}} publicaciones por semana en: {{canales}}. Para cada pieza: día, canal, formato, tema, objetivo (atraer, confiar o vender) y idea de gancho. Mezcla los objetivos y deja una semana con foco en venta.`,
    help: "Qué es un calendario editorial y por qué evita la pregunta diaria de qué publicar; cuántas publicaciones por semana son realistas para una sola persona; por qué conviene empezar con menos y sostenerlo.",
  },

  // ───── Isa: redes ─────
  {
    id: "carrusel-instagram",
    name: "Carrusel de Instagram",
    description: "Texto de cada lámina de un carrusel que se guarda y comparte.",
    agent: "isa",
    fields: [
      { key: "tema", label: "Tema del carrusel", type: "text" },
      { key: "laminas", label: "Cantidad de láminas", type: "select", options: ["5", "7", "10"] },
    ],
    prompt: `Escribe el texto de un carrusel de Instagram de {{laminas}} láminas sobre "{{tema}}". Para cada lámina: texto en pocas palabras y sugerencia visual. La primera debe ser un gancho fuerte y la última un llamado a la acción. Añade el pie de foto y 5 hashtags.`,
    help: "Qué es un carrusel (varias imágenes deslizables) y por qué funciona para educar; cuántas láminas elegir; que el texto va sobre imágenes que se arman en Canva u otra herramienta.",
  },

  // ───── Santi: video ─────
  {
    id: "guion-video-youtube",
    name: "Guion de video para YouTube",
    description: "Guion con gancho, desarrollo y cierre para un video largo.",
    agent: "santi",
    fields: [
      { key: "tema", label: "Tema del video", type: "text" },
      { key: "duracion", label: "Duración", type: "select", options: ["3 a 5 minutos", "8 a 10 minutos", "15 minutos"] },
    ],
    prompt: `Escribe un guion para un video de YouTube de {{duracion}} sobre "{{tema}}". Incluye 3 opciones de título y miniatura, gancho de los primeros 15 segundos, estructura por bloques con tiempo estimado, texto a decir, sugerencias de imágenes de apoyo y cierre con llamado a la acción.`,
    help: "Qué es un gancho y por qué los primeros segundos deciden si siguen mirando; cómo elegir la duración; que el título y la miniatura importan casi tanto como el guion; que no hace falta equipo profesional para empezar.",
  },
];
