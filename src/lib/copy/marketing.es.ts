// Spanish marketing words, the same shape as marketing.ts (types in components/marketing/Landing.tsx).
//
// Written 29 Nov 2026 by the accessibility and Spanish thread (Kyle approved
// "Spanish-language reports and accessibility ... for Philly"). Every line is a
// translation of marketing.ts as it stood that day, held to the same rules as
// the English (no "predict", "safe", scores, dollar figures or hot-day counts;
// free readings describe the area, never the house). Register: formal *usted*,
// US Spanish. Not yet read by a native speaker: REVIEW_STATE says so and the
// page prints it. Terms to check are in docs/copy/ES-REVIEW.md.
//
// When marketing.ts changes, change this file in the same PR, or the Spanish
// page says something the English no longer does. src/lib/i18n.test.ts checks the
// two have the same shape.

export const REVIEW_STATE: "machine" | "native" = "machine";

export const HERO = {
  kicker: "cómo funciona",
  title: "Su inspector revisa la casa. ¿Quién revisa la cuadra?",
  lead:
    "El agua, el calor, el movimiento del suelo y el viento no se detienen en el límite de la propiedad. Consulte gratis lo que " +
    "las agencias públicas tienen registrado sobre cualquier cuadra de EE. UU. Luego, si lo desea, obtenga la lectura de nuestros modelos sobre una casa.",
  searchHelp: "Gratis. Sin cuenta. Usamos la dirección para encontrar la cuadra y luego la descartamos.",
  // /check is in English for now; the link says so.
  check: { lead: "¿Va a comprar o ya tiene una casa?", link: "Vea gratis si podemos hacer un informe para ella (en inglés)" },
  sample: "Vea un Field Kit de muestra",
  offer: (price: string, days: number) =>
    `El SPARC Labs Field Kit cuesta ${price} por casa y está listo en un máximo de ${days} días hábiles. Usted paga cuando está listo, y se le reembolsa si tiene un error importante.`,
  invite: "Por invitación mientras abrimos.",
};

export const REMEMBERS = {
  kicker: "lo que recuerda su cuadra",
  title: "Cada cuadra tiene un pasado. Casi nadie llega a leerlo.",
  lead:
    "Todo es público. Solo que está repartido en sitios web de agencias que nunca se hicieron para alguien que compra una casa. " +
    "Lo reunimos en una sola página, como siempre debió estar.",
  items: [
    { q: "¿Está en una zona de inundación de FEMA?", src: "FEMA · National Flood Hazard Layer", hazard: "flood" },
    { q: "¿Han presentado los vecinos reclamaciones al seguro de inundación?", src: "FEMA · reclamaciones de OpenFEMA, por sector censal", hazard: "flood" },
    { q: "¿Cuántos desastres federales ha vivido el condado?", src: "FEMA · declaraciones de desastre", hazard: "storm" },
    { q: "¿Qué huracanes y tormentas tropicales pasaron cerca?", src: "NOAA · trayectorias HURDAT2", hazard: "wind" },
    { q: "¿Está el terreno más alto o más bajo que las calles de alrededor?", src: "USGS · 3D Elevation Program", hazard: "flood" },
    { q: "¿A qué distancia está la falla o el deslizamiento mapeado más cercano?", src: "USGS · fallas e inventario de deslizamientos", hazard: "ground" },
    { q: "¿Cuánto de la cuadra son árboles y cuánto es pavimento?", src: "USGS y socios · NLCD 2021", hazard: "heat" },
    { q: "¿Cómo califica FEMA el sector censal en dieciocho peligros?", src: "FEMA · National Risk Index", hazard: "storm" },
  ],
};

/** MODEL_LIMIT in Spanish (the Spanish sales page carries its limits in Spanish, in the same place). */
export const MODEL_LIMIT =
  "Este informe lo hacen nuestros modelos a partir de datos públicos. Nadie visita la casa, y ningún resultado se midió en esta casa salvo que la página lo diga.";

export const TWO_QUESTIONS = {
  kicker: "gratis, y de pago",
  title: "Dos preguntas distintas. Así la parte gratuita nunca tiene que guardarse nada.",
  free: {
    name: "El registro de la cuadra",
    tag: "gratis · sin cuenta · cualquier dirección de EE. UU.",
    question: "¿Qué hay en el registro público por aquí?",
    points: [
      "Todos los registros públicos que podemos leer, completos. Nada borroso, nada detrás de un registro.",
      "Tarjetas en lenguaje sencillo con la fuente y la fecha de cada una.",
      "Preguntas para llevarle al vendedor, al inspector y a la aseguradora.",
      "Guarde lugares y compare hasta cuatro, guardados en su propio navegador.",
    ],
    cta: "Consultar una cuadra",
  },
  paid: {
    name: "El SPARC Labs Field Kit",
    tag: "de pago · una casa",
    question: "¿Qué dicen nuestros modelos sobre esta casa?",
    points: [
      "Nuestros modelos de inundación, calor, movimiento del suelo y viento, corridos para el vecindario con su casa en el centro.",
      "Primero los hallazgos, cada uno con su rango y una etiqueta de cuánta evidencia lo respalda, impresos a tamaño completo.",
      "Qué revisar en la casa y los límites de cada hallazgo, a un clic.",
      "El informe en español, con las mismas cifras que el informe en inglés.",
    ],
    limit: MODEL_LIMIT,
    cta: "Ver un informe de muestra",
  },
};

export const SIMULATE = {
  kicker: "una consulta, o una simulación",
  title: "Un mapa de peligros le dice la zona. Nosotros corremos la física.",
  lead:
    "No solo consultamos si una casa está en una zona de peligro. Simulamos cómo se comportan el agua, el calor y el viento en las calles de alrededor y luego leemos lo que eso significa en la casa. Donde un satélite mide algo directamente, decimos medido, no modelado.",
  lookup: {
    name: "Una consulta le da",
    points: ["Una sola etiqueta para un área grande, trazada para el seguro", "Nada sobre qué lado de la casa se moja", "La misma respuesta para todas las casas de la cuadra"],
  },
  simulation: {
    name: "Una simulación le da",
    points: [
      "Por dónde corre y dónde se estanca el agua, metro a metro, tormenta a tormenta",
      "Qué tan cálido se mantiene el aire de la calle de noche, al sol y a la sombra",
      "Una respuesta distinta para casas a pocas puertas, cuando el terreno o los edificios cambian",
    ],
  },
  items: [
    {
      n: "inundación · simulada",
      t: "Lluvia sobre un modelo del terreno de 3 pies (1 m)",
      b: "La lluvia cae sobre el terreno de lidar, los edificios y los bordillos. El agua baja, se estanca y entra a las tuberías, minuto a minuto, en tormentas de diseño y en una tormenta pasada.",
    },
    {
      n: "calor · simulado",
      t: "El balance de energía de la calle, hora por hora",
      b: "El sol, la sombra, el pavimento, los árboles y el viento fijan la temperatura del aire de la calle durante una ola de calor, ajustada cada hora a la estación meteorológica más cercana. El confort al aire libre al sol y a la sombra sale de la misma corrida.",
    },
    {
      n: "viento · simulado",
      t: "Las ráfagas de tormenta, y luego los edificios",
      b: "Las ráfagas de una tormenta se traen desde décadas de registros de aeropuerto a través de la cobertura del suelo, y luego el viento entre los edificios se calcula sobre un modelo 3D de la cuadra.",
    },
    {
      n: "suelo · medido",
      t: "Leído del radar satelital",
      b: "No es una simulación. El radar de la NASA mide cómo se mueve el suelo, pasada tras pasada. Lo leemos para la cuadra frente al suelo que la rodea.",
    },
  ],
  more: "Cómo funciona cada modelo y lo que nunca dirá (en inglés)",
};

export const AFTER = {
  kicker: "después de mudarse",
  title: "Luego, vea qué cambiaría un arreglo antes de gastar en él.",
  lead:
    "El registro de la cuadra le ayuda a encontrar una casa. El informe de la casa le ayuda a decidirse. Después de comprar, los mismos modelos pueden mostrar qué cambiaría un proyecto alrededor de la casa, antes de que gaste en él.",
  items: [
    {
      n: "en el informe",
      t: "Una página de «qué pasaría si» para inundaciones",
      b: "Dibuje un drenaje francés o un jardín de lluvia en su terreno, y vea cómo cambia el agua modelada en sus paredes. Se entrena con su propia casa y solo se ofrece donde su propia prueba de precisión pasa allí.",
    },
    {
      n: "durante 12 meses",
      t: "Actualizaciones cuando algo cambia",
      b: "Cuando cambia un hallazgo o se añade un peligro para su lugar, recibe la nueva versión. Las correcciones son gratis mientras existamos.",
    },
    {
      n: "próximamente",
      t: "Árboles, techos frescos, pavimento más claro",
      b: "Nuestro modelo de calor ya corre estos proyectos. Se sumarán al informe cuando sus resultados se puedan mostrar con sus límites, como un cambio en todo el vecindario, nunca como una promesa sobre una calle.",
    },
  ],
  note: "Cada resultado de «qué pasaría si» es modelado, no medido, y lo dice junto al número. Es una forma de comparar opciones, no un diseño ni una garantía.",
};

export const STEPS = {
  kicker: "tres pasos",
  title: "De una dirección a algo que puede usar.",
  items: [
    { n: "01", t: "Escriba una dirección", b: "Cualquier dirección de EE. UU. Encontramos la cuadra y olvidamos el número de la casa." },
    { n: "02", t: "Lea el registro", b: "Inundación, calor, suelo y viento, tal como los publican las agencias, cada uno con su procedencia." },
    { n: "03", t: "Consulte a los modelos, si quiere", b: "El informe de la casa corre nuestros propios modelos alrededor de una propiedad. Lea la muestra antes de decidir." },
  ],
};

export const NEVER = {
  kicker: "con qué puede contar",
  title: "Respuestas claras. Sin alarmismo.",
  items: [
    { t: "Lo que mostraron los modelos, no consuelo.", b: "Mostramos lo que pasó en las tormentas y el calor que corrimos. Nunca decimos que una casa es segura: nadie puede decirlo con honestidad." },
    { t: "Hallazgos reales, no cifras para asustar.", b: "Ni pérdidas ni primas calculadas al tanteo, ni una puntuación de riesgo propia pintada de rojo. Las calificaciones de FEMA siguen marcadas como de FEMA." },
    { t: "La evidencia, junto a cada hallazgo.", b: "Cada resultado dice cuánto lo respalda, y cómo se prueba cada modelo es público." },
    { t: "Su dirección es suya.", b: "Los enlaces llevan la cuadra, nunca la casa, y nunca vendemos lo que nos dice." },
  ],
};

export const CLOSER = {
  title: "Adelante. Consulte el lugar en el que ha estado pensando.",
  lead: "Su calle, la casa por la que está a punto de ofertar, el lugar donde creció. Sin cuenta, sin tarjeta, sin trampa.",
  cta: "Consultar una dirección",
};

/** Words the landing page's layout prints outside the blocks above. */
export const UI = {
  sources: "Todas las fuentes, con su fecha (en inglés)",
  pricing: "Precios (en inglés)",
  map: "O explore el mapa",
  /** Said once, near the top, so no one is surprised when they land on an English page. */
  partial:
    "En español: esta página, el informe de muestra y el informe de su casa. El mapa, el registro de cada cuadra y el resto del sitio están en inglés por ahora.",
  review: "Traducción aún no revisada por un hablante nativo. Si algo no se entiende, escríbanos y lo corregimos.",
  english: "English",
  englishLabel: "Read this page in English",
};

export const SEARCH = {
  label: "Dirección, ciudad, estado",
  placeholder: "Cualquier dirección en Estados Unidos",
  button: "Consultar",
  busy: "Buscando…",
  short: "Escriba una dirección con su ciudad y estado.",
  failed: "La búsqueda no funcionó. Inténtelo de nuevo.",
  offline: "La búsqueda no funcionó. Revise su conexión e inténtelo de nuevo.",
};
