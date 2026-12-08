export type TaskField = {
  key: string;
  label: string;
  type: "text" | "textarea" | "select";
  placeholder?: string;
  options?: string[];
  optional?: boolean;
};

export type Task = {
  id: string;
  name: string;
  description: string;
  agent: string; // id de agente (ver agents.ts)
  model?: string; // si no se indica, se usa el del agente o el por defecto
  fields: TaskField[];
  /** Plantilla con {{campo}}. Se completa con lo que escribe el usuario. */
  prompt: string;
  /** Puntos que el asistente de ayuda debe cubrir al explicar la tarea. */
  help: string;
};

import { MORE_TASKS } from "./tasks-more";

const BASE_TASKS: Task[] = [
  {
    id: "plan-marketing",
    name: "Plan de marketing a 90 días",
    description: "Estrategia por etapas alineada con tu oferta, cliente y objetivos.",
    agent: "brio",
    fields: [
      { key: "presupuesto", label: "Presupuesto mensual aproximado", type: "text", placeholder: "Ej: USD 500, o 'casi nada'" },
      { key: "actual", label: "¿Qué estás haciendo hoy en marketing?", type: "textarea", optional: true, placeholder: "Canales, frecuencia, resultados" },
      { key: "prioridad", label: "¿Qué es lo más urgente?", type: "textarea", optional: true },
    ],
    prompt: `Arma un plan de marketing a 90 días dividido en 3 etapas de 30 días. Para cada etapa: objetivo, acciones concretas por semana, canales y métrica de éxito. Cierra con los 3 riesgos principales y cómo mitigarlos.
Presupuesto mensual: {{presupuesto}}
Qué hace hoy: {{actual}}
Prioridad: {{prioridad}}`,
    help: "Qué es un plan a 90 días y por qué se divide en etapas; cómo estimar el presupuesto si la persona no lo sabe (dar rangos orientativos según el tipo de negocio); qué contar de lo que hace hoy aunque sea poco; cómo elegir la prioridad.",
  },
  {
    id: "plan-contenidos",
    name: "Plan de contenidos",
    description: "Calendario de publicaciones con ideas, formatos y ganchos.",
    agent: "toni",
    fields: [
      { key: "periodo", label: "Período", type: "select", options: ["1 semana", "2 semanas", "1 mes"] },
      { key: "canales", label: "Canales", type: "text", placeholder: "Ej: Instagram, LinkedIn" },
      { key: "objetivo", label: "Objetivo del contenido", type: "textarea", optional: true, placeholder: "Ej: conseguir consultas, ganar autoridad" },
    ],
    prompt: `Crea un plan de contenidos en formato de tabla (día, canal, formato, tema, gancho/primera línea y llamado a la acción).
Período: {{periodo}}
Canales: {{canales}}
Objetivo: {{objetivo}}
Mezcla contenido educativo, de prueba social y de venta, y explica brevemente la lógica de esa mezcla al final.`,
    help: "Qué es un plan de contenidos y para qué sirve; cómo elegir canales según dónde está el cliente ideal; ejemplos de objetivos (conseguir consultas, ganar autoridad, construir comunidad); por qué se mezcla contenido educativo, prueba social y venta.",
  },
  {
    id: "anuncios-meta",
    name: "Anuncios para Meta Ads",
    description: "Textos de anuncio con distintos ángulos, listos para probar.",
    agent: "pablo",
    fields: [
      { key: "objetivo", label: "Objetivo del anuncio", type: "select", options: ["Ventas", "Captar contactos", "Tráfico a la web"] },
      { key: "cantidad", label: "Cuántas variantes", type: "select", options: ["3", "5"] },
      { key: "extra", label: "Algo más a destacar", type: "textarea", optional: true, placeholder: "Promoción, fecha límite, testimonio…" },
    ],
    prompt: `Escribe {{cantidad}} variantes de anuncio para Meta Ads (Facebook e Instagram). Objetivo: {{objetivo}}.
Cada variante con: ángulo (qué emoción o argumento usa), texto principal, título, descripción y llamado a la acción.
A destacar: {{extra}}
Al final sugiere cuál probar primero y por qué.`,
    help: "Qué es Meta Ads (publicidad paga en Facebook e Instagram) explicado desde cero; la diferencia entre los objetivos Ventas, Captar contactos y Tráfico a la web y cuál conviene según el negocio de la persona; qué es un ángulo y por qué conviene probar varias variantes; que lo normal es testear con poco presupuesto; qué poner en 'Algo más a destacar'; qué hacer después con el resultado (cargarlo en el Administrador de Anuncios de Meta).",
  },
  {
    id: "guion-vsl",
    name: "Guion de VSL",
    description: "Guion de video de ventas con estructura persuasiva.",
    agent: "santi",
    fields: [
      { key: "duracion", label: "Duración", type: "select", options: ["3 minutos", "5 minutos", "8 minutos"] },
      { key: "precio", label: "Precio de la oferta", type: "text", placeholder: "Ej: USD 97" },
      { key: "garantia", label: "Garantía", type: "text", optional: true },
    ],
    prompt: `Escribe un guion de video de ventas (VSL) de {{duracion}}. Estructura: gancho, problema, agitación, solución, prueba, oferta con precio ({{precio}}), garantía ({{garantia}}), cierre y llamado a la acción.
Indica entre corchetes las sugerencias visuales. Usa solo datos que estén en el Cerebro o que el usuario dio; si falta una prueba social o un resultado, deja un marcador [COMPLETAR] y no lo inventes.`,
    help: "Qué es una VSL (video de ventas) y cuándo sirve; cómo elegir la duración según el precio y la complejidad de la oferta; por qué importan el precio y la garantía; que las pruebas sociales no se inventan y quedan como [COMPLETAR].",
  },
  {
    id: "guion-llamada",
    name: "Guion de llamada de ventas",
    description: "Guía de conversación con preguntas y respuestas a objeciones.",
    agent: "sonia",
    fields: [
      { key: "tipo", label: "Tipo de llamada", type: "select", options: ["Descubrimiento", "Venta", "Seguimiento"] },
      { key: "objeciones", label: "Objeciones frecuentes", type: "textarea", optional: true, placeholder: "Ej: 'es caro', 'lo voy a pensar'" },
    ],
    prompt: `Escribe un guion para una llamada de tipo {{tipo}}: apertura, preguntas clave en orden, cómo presentar la oferta y cierre.
Incluye respuestas sugeridas a estas objeciones y a las 3 más comunes del rubro: {{objeciones}}`,
    help: "Diferencia entre llamada de descubrimiento, de venta y de seguimiento y cuál usar; qué es una objeción y cómo identificar las del rubro de la persona.",
  },
  {
    id: "analisis-competencia",
    name: "Análisis de competencia",
    description: "Comparación de mensajes y posicionamiento frente a tus competidores.",
    agent: "nora",
    fields: [
      { key: "competidores", label: "Competidores", type: "textarea", placeholder: "Nombres o webs, uno por línea" },
      { key: "foco", label: "Qué quieres comparar", type: "select", options: ["Mensajes", "Precios", "Canales", "Todo"] },
    ],
    prompt: `Analiza a estos competidores y compáralos con mi negocio. Foco: {{foco}}.
Competidores:
{{competidores}}
No puedes navegar por internet: trabaja solo con lo que se indicó aquí, el Cerebro y tu conocimiento general. Marca con claridad qué es un dato dado y qué es una suposición tuya. Termina con 3 oportunidades de diferenciación.`,
    help: "Qué es un análisis de competencia y para qué sirve; cómo elegir 2 a 4 competidores relevantes; qué foco elegir; aclarar que la herramienta no navega por internet y trabaja con lo que la persona escriba.",
  },
  {
    id: "ideas-reels",
    name: "Ideas para reels",
    description: "Ideas de videos cortos con gancho y estructura.",
    agent: "santi",
    model: "claude-haiku-5-5",
    fields: [
      { key: "cantidad", label: "Cuántas ideas", type: "select", options: ["5", "10", "15"] },
      { key: "tema", label: "Tema o enfoque", type: "text", optional: true, placeholder: "Ej: errores comunes de mis clientes" },
    ],
    prompt: `Dame {{cantidad}} ideas de reels. Para cada una: gancho de los primeros 3 segundos, desarrollo en 3 pasos y llamado a la acción.
Tema o enfoque: {{tema}}`,
    help: "Qué es un reel y por qué importa el gancho de los primeros segundos; cuántas ideas pedir; cómo elegir un tema si la persona no tiene uno.",
  },
];

export const TASKS: Task[] = [...BASE_TASKS, ...MORE_TASKS];

export const getTask = (id: string) => TASKS.find((t) => t.id === id);

/** Reemplaza {{campo}} por el valor ingresado. */
export function renderPrompt(task: Task, inputs: Record<string, string>) {
  return task.prompt.replace(/\{\{(\w+)\}\}/g, (_, k: string) => inputs[k]?.trim() || "(no indicado)");
}
