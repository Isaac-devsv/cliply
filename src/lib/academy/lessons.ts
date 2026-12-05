/**
 * Academia "Aprende a clipear": guías cortas para cliperos. Contenido propio de Cliply,
 * solo texto por ahora (luego se pueden sumar videos). Sin cifras inventadas.
 */

export type LessonBlock =
  | { type: "p"; text: string }
  | { type: "h"; text: string }
  | { type: "list"; items: string[]; ordered?: boolean }
  | { type: "tip"; text: string }
  | { type: "warn"; text: string };

export type Lesson = {
  slug: string;
  title: string;
  summary: string;
  minutes: number;
  level: "Básico" | "Intermedio";
  blocks: LessonBlock[];
};

export const LESSONS: readonly Lesson[] = [
  {
    slug: "como-funciona",
    title: "Cómo funciona Cliply, de la campaña al pago",
    summary: "El camino completo: elegir campaña, publicar, enviar tu clip y cobrar.",
    minutes: 4,
    level: "Básico",
    blocks: [
      {
        type: "p",
        text: "En Cliply las marcas, streamers y podcasters publican campañas con su material. Tú creas clips cortos con ese material, los publicas en tu TikTok y ganas por cada mil vistas verificadas.",
      },
      { type: "h", text: "El camino paso a paso" },
      {
        type: "list",
        ordered: true,
        items: [
          "Conecta tu TikTok con el login oficial. Así sabemos que la cuenta es tuya y podemos medir tus vistas reales.",
          "Elige una campaña en Explorar. Fíjate en el pago por mil vistas, el tope por clip y la fecha de cierre.",
          "Lee el brief completo: de qué se trata, las reglas del anunciante, los hashtags obligatorios y el material fuente.",
          "Crea tu clip, publícalo en tu TikTok y pega el enlace en la campaña.",
          "Revisamos el clip. Si cumple las reglas, se aprueba y empieza a sumar.",
          "Medimos las vistas con la API oficial de TikTok. Lo que ganas pasa un período de retención y después queda disponible en tu billetera.",
          "Retira tu dinero desde Dinero cuando alcances el mínimo de retiro.",
        ],
      },
      {
        type: "tip",
        text: "Cada clip tiene un tope de pago. Si un clip ya llegó al tope, crea uno nuevo con otro momento del material: varios clips buenos suman más que uno solo.",
      },
      { type: "h", text: "Qué significa «vistas verificadas»" },
      {
        type: "p",
        text: "Solo pagamos vistas que TikTok reporta por su API oficial para clips aprobados. No contamos capturas de pantalla ni números escritos a mano, y las vistas compradas o de bots se detectan y se anulan.",
      },
    ],
  },
  {
    slug: "ideas",
    title: "De dónde sacar ideas para tus clips",
    summary: "Cómo encontrar los mejores momentos del material y convertirlos en clips.",
    minutes: 5,
    level: "Básico",
    blocks: [
      {
        type: "p",
        text: "El material fuente casi siempre es largo: un stream, un podcast, una entrevista o un evento. Tu trabajo es encontrar los 15 a 60 segundos que alguien vería completos sin conocer el contexto.",
      },
      { type: "h", text: "Qué buscar en el material" },
      {
        type: "list",
        items: [
          "Picos de emoción: risas, sorpresa, enojo, una reacción exagerada.",
          "Frases citables: una opinión fuerte, un consejo claro, una frase que la gente repetiría.",
          "Giros: algo que empieza de una forma y termina de otra.",
          "Datos o historias que sorprenden y se entienden solos.",
          "Momentos con mucha gente comentando en el chat del directo.",
        ],
      },
      { type: "h", text: "Formatos que funcionan" },
      {
        type: "list",
        items: [
          "Reacción: el momento exacto y la cara de quien lo vive.",
          "Pregunta y respuesta: muestra la pregunta en texto y corta directo a la respuesta.",
          "Top 3: los tres mejores momentos de un mismo tema en un clip.",
          "Antes y después, o expectativa contra realidad.",
          "Serie: «Parte 1, Parte 2…» con el mismo tema para que la gente vuelva.",
        ],
      },
      {
        type: "tip",
        text: "Revisa los Top clips de cada campaña: te muestran qué tipo de clip está consiguiendo más vistas verificadas con ese mismo material.",
      },
    ],
  },
  {
    slug: "gancho",
    title: "Los primeros 2 segundos: el gancho",
    summary: "Cómo lograr que la gente no deslice tu clip.",
    minutes: 3,
    level: "Básico",
    blocks: [
      {
        type: "p",
        text: "En TikTok la gente decide en un instante si se queda. Si los primeros segundos no atrapan, el resto del clip no importa.",
      },
      { type: "h", text: "Técnicas de gancho" },
      {
        type: "list",
        items: [
          "Empieza en la acción. Nada de intros, logos ni «hola a todos».",
          "Pon un texto en pantalla que genere curiosidad: «No esperaba esta respuesta…».",
          "Abre con la frase más fuerte y después muestra el contexto.",
          "Haz una pregunta directa a quien está viendo.",
          "Usa movimiento: un zoom o un corte rápido en el primer segundo.",
        ],
      },
      {
        type: "warn",
        text: "No prometas algo que el clip no cumple. El clickbait engañoso hace que la gente se vaya a mitad del video y además puede romper las reglas del anunciante.",
      },
    ],
  },
  {
    slug: "capcut",
    title: "Editar con CapCut paso a paso",
    summary: "De un video largo a un clip vertical listo para publicar, en el celular o la PC.",
    minutes: 6,
    level: "Básico",
    blocks: [
      {
        type: "p",
        text: "CapCut es gratis, funciona en celular y en PC y tiene todo lo necesario para clipear. Estos son los pasos básicos.",
      },
      {
        type: "list",
        ordered: true,
        items: [
          "Descarga el material fuente desde el enlace de la campaña.",
          "Crea un proyecto nuevo e importa el video.",
          "Cambia el formato a 9:16 (vertical).",
          "Busca el momento elegido y corta el inicio y el final con la herramienta Dividir.",
          "Reencuadra: acerca la imagen para que la persona que habla quede al centro.",
          "Agrega subtítulos automáticos y corrígelos a mano (mira la guía de subtítulos).",
          "Si usas música, elige sonidos disponibles para uso comercial en TikTok.",
          "Revisa el clip completo una vez más y exporta en 1080p.",
        ],
      },
      {
        type: "tip",
        text: "Guarda una plantilla con tu estilo de subtítulos y tu formato. Así cada clip nuevo te toma minutos y todos se ven consistentes.",
      },
    ],
  },
  {
    slug: "subtitulos",
    title: "Subtítulos que retienen",
    summary: "Mucha gente ve TikTok sin sonido: los subtítulos mantienen la atención.",
    minutes: 4,
    level: "Intermedio",
    blocks: [
      {
        type: "list",
        items: [
          "Pocas palabras a la vez: de 2 a 4 por bloque se leen sin esfuerzo.",
          "Letra grande, gruesa y con buen contraste (texto claro con borde o sombra oscura).",
          "Colócalos en la zona segura: ni muy abajo (los tapa la descripción) ni a la derecha (los tapan los botones).",
          "Resalta con otro color la palabra clave de cada frase.",
          "Revisa la ortografía: los subtítulos automáticos se equivocan con nombres y palabras locales.",
          "Sincronízalos bien: el texto debe aparecer justo cuando se dice.",
        ],
      },
      {
        type: "tip",
        text: "Si la persona habla muy rápido, puedes acortar el texto del subtítulo sin cambiar el sentido. Lo importante es que se entienda.",
      },
    ],
  },
  {
    slug: "reglas",
    title: "Reglas para que aprueben tu clip",
    summary: "Lo que revisamos antes de aprobar y lo que hace que un clip se rechace.",
    minutes: 4,
    level: "Básico",
    blocks: [
      { type: "h", text: "Siempre" },
      {
        type: "list",
        items: [
          "Publica desde la cuenta de TikTok que conectaste en Cliply.",
          "Usa los hashtags obligatorios de la campaña.",
          "Activa la etiqueta de contenido de marca o pagado de TikTok: es obligatoria porque te pagan por el clip.",
          "Sigue las reglas del anunciante que aparecen en el brief.",
          "Usa el material de la campaña. El clip tiene que ser tuyo y nuevo.",
        ],
      },
      { type: "h", text: "Nunca" },
      {
        type: "list",
        items: [
          "Comprar vistas, seguidores o likes, ni usar bots o grupos de intercambio. Lo detectamos y se anulan las ganancias.",
          "Subir clips de otras personas o reutilizar un clip que ya enviaste.",
          "Borrar el clip o hacerlo privado después de que lo aprueben: deja de contar.",
          "Contenido engañoso, ofensivo o que hable mal de la marca.",
        ],
      },
      {
        type: "warn",
        text: "Si algo del brief no te queda claro, pregúntale al anunciante desde «Escribir al anunciante» antes de publicar.",
      },
    ],
  },
  {
    slug: "crecer",
    title: "Haz crecer tu cuenta",
    summary: "Hábitos que hacen que cada clip nuevo llegue a más gente.",
    minutes: 4,
    level: "Intermedio",
    blocks: [
      {
        type: "list",
        items: [
          "Constancia: publicar seguido le enseña al algoritmo de qué trata tu cuenta.",
          "Enfócate en pocos temas: una cuenta de clips de podcasts o de gaming crece mejor que una que mezcla todo.",
          "Publica cuando tu audiencia está activa. Revisa las estadísticas de TikTok de tu cuenta.",
          "Responde comentarios, sobre todo en la primera hora.",
          "Mira qué clips tuyos retienen más y repite lo que funcionó.",
        ],
      },
      {
        type: "tip",
        text: "Tu perfil en Cliply muestra tu rango e insignias. Más clips aprobados y más vistas verificadas te hacen más visible para los anunciantes.",
      },
    ],
  },
];

export function getLesson(slug: string) {
  return LESSONS.find((l) => l.slug === slug) ?? null;
}
