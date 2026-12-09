/** Plantillas de Cerebro por rubro. Son ejemplos editables: lo que va entre [corchetes] hay que reemplazarlo. */
export type BrainTemplate = {
  key: string; name: string; hint: string;
  offer: string; audience: string; brand_voice: string; competitors: string; goals: string;
};

export const TEMPLATES: BrainTemplate[] = [
  {
    key: "gastronomia", name: "Restaurante o cafetería", hint: "Local gastronómico con clientes del barrio",
    offer: "[Nombre] es un [restaurante / café / rotisería] en [barrio o ciudad] que sirve [tipo de comida]. Lo que nos distingue: [ingrediente, receta o servicio especial]. Se puede comer en el local, retirar o pedir por [WhatsApp / app].",
    audience: "Vecinos y trabajadores de la zona, entre [25 y 55] años, que buscan [comer rico sin complicarse]. Familias los fines de semana y gente de oficina al mediodía. Hoy eligen por cercanía, precio y recomendaciones.",
    brand_voice: "Cercana, cálida y directa, como un buen mozo del barrio. Hablamos de vos, sin formalidades. Evitamos tecnicismos gastronómicos y los modismos forzados.",
    competitors: "Otros locales de la zona y las apps de delivery. Nos diferenciamos por [calidad, atención personalizada, precio o ambiente].",
    goals: "Aumentar los pedidos de lunes a jueves en un [20%], sumar [100] seguidores nuevos por mes en Instagram y conseguir que [30%] de los clientes vuelvan en 30 días.",
  },
  {
    key: "tienda", name: "Tienda online", hint: "E-commerce de productos físicos",
    offer: "Vendemos [tipo de producto] por internet a todo [el país / la región]. Nuestro diferencial: [calidad, diseño, precio, envío rápido o garantía]. Los clientes reciben su pedido en [X] días.",
    audience: "Personas de [edad] que compran online habitualmente, buscan [necesidad principal] y comparan precios antes de decidir. Les preocupa [confianza, plazos de entrega, devoluciones].",
    brand_voice: "Clara, confiable y amigable. Explicamos beneficios concretos y evitamos promesas exageradas. Hablamos de vos.",
    competitors: "Marketplaces grandes (precio) y otras tiendas del rubro. Nos diferenciamos por [curaduría, atención, envío, garantía].",
    goals: "Subir las ventas mensuales un [25%], bajar el abandono de carrito y lograr que [20%] de los compradores repita en 90 días.",
  },
  {
    key: "servicios", name: "Servicios profesionales", hint: "Consultoría, estudio, freelance",
    offer: "Ofrecemos [servicio: contabilidad, abogacía, arquitectura, diseño, etc.] para [tipo de cliente]. Resolvemos [problema principal] con [método o diferencial]. Trabajamos por [proyecto / abono mensual].",
    audience: "[Dueños de pymes / familias / profesionales] de [zona o sector] que necesitan [resolver el problema] y no quieren perder tiempo. Suelen llegar por recomendación y dudan de a quién contratar.",
    brand_voice: "Profesional, clara y cercana. Explicamos en lenguaje simple, sin jerga técnica, y somos directos sobre lo que podemos lograr.",
    competitors: "Otros profesionales y estudios de la zona, y soluciones de bajo costo online. Nos diferenciamos por [especialización, trato personal, experiencia en el rubro].",
    goals: "Conseguir [5] consultas calificadas por mes, convertir [40%] en clientes y aumentar los clientes con abono recurrente.",
  },
  {
    key: "agencia", name: "Agencia o consultora", hint: "Servicios B2B a otras empresas",
    offer: "Somos una [agencia / consultora] que ayuda a [tipo de empresa] a lograr [resultado: más ventas, procesos más eficientes, etc.] mediante [servicio principal]. Entregamos [qué recibe el cliente] en [plazo].",
    audience: "Empresas de [sector] con [tamaño o facturación] que necesitan [resolver un problema] y hoy lo hacen con [procesos manuales / otro proveedor]. Quien decide es [cargo].",
    brand_voice: "Experta pero sin soberbia. Hablamos con datos y ejemplos concretos, evitamos el exceso de siglas y explicamos el impacto en el negocio.",
    competitors: "Otras agencias y los equipos internos de las empresas. Nos diferenciamos por [especialización, velocidad, resultados medibles].",
    goals: "Cerrar [3] clientes nuevos en 90 días, generar [10] reuniones calificadas por mes y mejorar la tasa de cierre de las propuestas.",
  },
  {
    key: "salud", name: "Salud y bienestar", hint: "Consultorio, gimnasio, estética, terapias",
    offer: "[Nombre] ofrece [servicio: consultas, entrenamiento, tratamientos, terapias] en [lugar o modalidad online]. Acompañamos a las personas a [objetivo: mejorar su salud, sentirse mejor, moverse sin dolor] con [enfoque o método].",
    audience: "Personas de [edad] que quieren [objetivo] pero se sienten [desmotivadas / sin tiempo / con dudas]. Buscan un trato humano y resultados realistas.",
    brand_voice: "Empática, motivadora y responsable. No hacemos promesas milagrosas ni usamos miedo. Explicamos con palabras simples y respetamos lo que cada persona necesita.",
    competitors: "Otros profesionales y centros de la zona, y contenido gratuito en redes. Nos diferenciamos por [seguimiento personalizado, formación, trato].",
    goals: "Llenar [X] turnos semanales, lograr que [60%] continúe después del primer mes y sumar reseñas positivas.",
  },
  {
    key: "educacion", name: "Cursos y educación", hint: "Academias, cursos online, mentorías",
    offer: "Enseñamos [tema] a través de [cursos online / clases en vivo / mentorías]. Quien termina puede [resultado concreto: conseguir empleo, vender más, aprender un oficio]. Formato: [duración, modalidad, nivel].",
    audience: "Personas de [edad / perfil] que quieren [lograr el resultado] pero no saben por dónde empezar o no tienen tiempo. Ya probaron [videos gratuitos, otros cursos] sin terminar.",
    brand_voice: "Didáctica, cercana y exigente a la vez. Explicamos paso a paso, celebramos los avances y evitamos prometer resultados garantizados.",
    competitors: "Plataformas de cursos masivos y contenido gratuito. Nos diferenciamos por [acompañamiento, práctica real, comunidad, certificación].",
    goals: "Llenar la próxima cohorte de [X] alumnos, subir la tasa de finalización a [70%] y generar referidos entre los egresados.",
  },
];

export const getTemplate = (key: string) => TEMPLATES.find((t) => t.key === key);
