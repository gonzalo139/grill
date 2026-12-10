export type MissionDef = {
  id: string;
  name: string;
  description: string;
  lead: string;                       // id del agente que coordina y escribe el informe
  team: { agent: string; job: string }[];
  synth: string;                      // instrucciones del informe final
  /** De dónde salen los borradores para la cola: lo que entrega Noa como integrante, o el informe final. */
  drafts?: "member" | "lead";
  capUsd: number;                     // tope de costo real de la misión
  schedulable: boolean;
  /** Puede programarse todos los días (solo las baratas). */
  daily?: boolean;
};

const DATA = "Usa SOLO las cifras y datos del contexto; si faltan datos (por ejemplo, no hay cuentas publicitarias conectadas), dilo y no inventes. Máximo 300 palabras.";

export const MISSIONS: MissionDef[] = [
  {
    id: "semanal",
    name: "Reunión semanal del equipo",
    description: "Brío reúne a Dante, Rafa y Noa: revisan tus anuncios con los datos reales, proponen experimentos y dejan borradores de contenido en la cola.",
    lead: "brio",
    team: [
      { agent: "pablo", job: `Revisa el rendimiento de las campañas con los datos del Panel: qué funciona, qué no y qué cambiarías esta semana. ${DATA} Si necesitas una hipótesis de crecimiento, consulta a Rafa.` },
      { agent: "max", job: `Propone 3 experimentos pequeños priorizados por impacto y esfuerzo, con hipótesis y métrica, basados en los datos y en los objetivos del negocio. ${DATA}` },
      { agent: "noa", job: `Prepara el contenido de la próxima semana: 5 piezas para redes (variá formatos y redes según el negocio). Considera lo que ya hay en la cola para no repetir. Primero, en 80 palabras, explica el enfoque. Luego termina con un bloque \`\`\`json con {"items":[{"title","network","format","caption","hashtags","notes"}]} y nada después. Los epígrafes deben estar listos para publicar y no inventar precios ni promociones.` },
    ],
    synth: `Escribe el INFORME SEMANAL para el dueño del negocio, en español simple y sin jerga, con estas secciones: 1) Lo más importante (3 líneas). 2) Anuncios: lo que muestran los números. 3) Experimentos recomendados. 4) Contenido de la semana (qué quedó en la cola y por qué). 5) Lo que tenés que hacer vos: máximo 5 acciones concretas, ordenadas, con quién interviene y cuánto lleva. 6) Dudas o desacuerdos del equipo, si los hubo. No repitas el bloque json. No prometas resultados; separa dato de suposición.`,
    drafts: "member", capUsd: 0.9, schedulable: true,
  },
  {
    id: "anuncios",
    name: "Revisión de anuncios",
    description: "Dante analiza tus campañas con los datos reales, Rafa propone qué probar y Vera escribe variantes nuevas para lo que peor rinde.",
    lead: "pablo",
    team: [
      { agent: "max", job: `Con los datos del Panel, propone 3 hipótesis para mejorar el costo por resultado y cómo probarlas. ${DATA}` },
      { agent: "luna", job: `Escribe 3 variantes nuevas de anuncio (titular, texto y llamado a la acción) para la campaña que peor rinde según los datos, alineadas con la voz de marca. No inventes ofertas ni cifras. ${DATA}` },
    ],
    synth: `Escribe el INFORME DE ANUNCIOS: 1) Resumen de resultados con cifras y moneda. 2) Qué está funcionando. 3) Qué no, y por qué crees que pasa (señala si es suposición). 4) Qué haría esta semana (3 acciones, con las hipótesis de Rafa y las variantes de Vera incluidas). 5) Qué datos faltan para decidir mejor. Los cambios los hace la persona en la plataforma.`,
    capUsd: 0.7, schedulable: true, daily: true,
  },
  {
    id: "contenido",
    name: "Contenido de la semana",
    description: "Noa coordina a Teo, Cleo y Mateo y deja 7 piezas listas para aprobar en tu cola de contenido.",
    lead: "noa",
    team: [
      { agent: "toni", job: `Propone 5 temas para la semana (con palabra clave o ángulo de búsqueda) alineados con el negocio. ${DATA}` },
      { agent: "isa", job: `Propone formatos y enfoques de comunidad para esos temas (preguntas, carruseles, historias, interacción). ${DATA}` },
      { agent: "santi", job: `Escribe 2 guiones breves de reel (gancho, desarrollo, cierre con llamado a la acción) para los mejores temas. ${DATA}` },
    ],
    synth: `Arma el plan de contenido de la semana: una explicación breve (120 palabras) de cómo se organizó y por qué, y luego termina con un bloque \`\`\`json con {"items":[...7 piezas...]} donde cada item tiene title, network, format, caption (listo para publicar), hashtags y notes (guion o detalle de producción). No inventes precios, promociones ni fechas. Nada después del bloque json.`,
    drafts: "lead", capUsd: 0.7, schedulable: true,
  },
];

export const getMission = (id: string) => MISSIONS.find((m) => m.id === id);
