/** Un flujo es una secuencia de tareas: cada paso recibe como contexto los resultados de los anteriores. */
export type Workflow = {
  id: string;
  name: string;
  description: string;
  steps: { taskId: string; why: string }[];
};

export const WORKFLOWS: Workflow[] = [
  {
    id: "lanzar-oferta",
    name: "Lanzar una oferta",
    description: "De conocer a tu cliente a tener el texto de la página de ventas.",
    steps: [
      { taskId: "cliente-ideal", why: "Definir a quién le hablás" },
      { taskId: "propuesta-valor", why: "Decidir por qué te eligen" },
      { taskId: "posicionamiento", why: "Ubicarte frente a la competencia" },
      { taskId: "pagina-ventas", why: "Convertirlo en una página que vende" },
    ],
  },
  {
    id: "campana-anuncios",
    name: "Campaña de anuncios",
    description: "Investigar, definir el mensaje y armar anuncios y remarketing.",
    steps: [
      { taskId: "analisis-competencia", why: "Ver qué hace tu competencia" },
      { taskId: "propuesta-valor", why: "Definir tu mensaje central" },
      { taskId: "anuncios-meta", why: "Escribir los anuncios" },
      { taskId: "remarketing", why: "Volver a hablarle a quien ya te vio" },
    ],
  },
  {
    id: "contenido-del-mes",
    name: "Contenido del mes",
    description: "Plan, calendario y piezas para publicar sin improvisar.",
    steps: [
      { taskId: "plan-contenidos", why: "Elegir canales y temas" },
      { taskId: "calendario-editorial", why: "Ordenar qué publicar y cuándo" },
      { taskId: "ideas-reels", why: "Ideas de videos cortos" },
      { taskId: "carrusel-instagram", why: "Armar un carrusel" },
    ],
  },
  {
    id: "sistema-seguimiento",
    name: "Sistema de seguimiento de ventas",
    description: "Del recorrido del cliente a los mensajes y la llamada de cierre.",
    steps: [
      { taskId: "embudo-simple", why: "Dibujar el recorrido del cliente" },
      { taskId: "seguimiento-leads", why: "No perder a quien mostró interés" },
      { taskId: "mensajes-whatsapp", why: "Plantillas para responder rápido" },
      { taskId: "guion-llamada", why: "Preparar la llamada de ventas" },
    ],
  },
];

export const getWorkflow = (id: string) => WORKFLOWS.find((w) => w.id === id);
