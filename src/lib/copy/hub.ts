// Field Station, the home hub (Kyle, 9 Dec 2026: Storm Ahead becomes the hub and monitoring service for every
// hazard and was renamed Field Station; "the report is the introductory product, the hub is the continuing
// service"). Design: project files home-hazard-hub/HOME-HAZARD-HUB-APPROACH.md and mockups/01-hub-home.png.
//
// Round 2 (Kyle, 9 Dec: "feels a bit disorganized ... present it as the dashboard that they would see ... key
// tabs on the top", everything bird's-eye): the page is a sample dashboard with tabs, framed by what research on
// selling a continuing service says (PR 147): a house you can click through, the year as separate moments, the
// yearly price shown plainly with a monthly reference, opt-in renewal as a feature, every hazard paired with one
// thing to do, outside sources as the proof, and no fear selling.
//
// Rules this copy keeps:
// - Official word first. An evacuation order is the only message, word for word, with the county's link.
//   Never "safe", "all clear", "stay" or "leave".
// - A model number appears only after that model has passed its tests; until then it sits under "coming"
//   (fire spread chance waits on FireSim; forecast runs for wind and heat wait on theirs; ground updates wait on
//   our own radar processing).
// - Air temperature (the station's) and feels-like (PET, on the lot) are different numbers. Never swapped.
// - The sample is made up and says so.

export const HUB_NAME = "Field Station";
export const HUB_PATH = "/field-station";

export type HubKey = "rain" | "wind" | "fire" | "heat" | "cold" | "ground";

export type HubHazard = {
  key: HubKey;
  color: string;
  name: string;
  /** Stage index 0-4 in the sample. */
  stage: number;
  big: string;
  bigUnit: string;
  tile: string;
  img?: string;
  img2?: string;
  alt: string;
  alt2?: string;
  legend: string;
  official: string;
  house: string;
  todo: string;
  range?: { lo: string; hi: string; loLabel: string; hiLabel: string; note: string };
  now: string[];
  coming: string[];
  src: string;
};

export type HubCopy = {
  lang: "en" | "es";
  title: string;
  description: string;
  badge: string;
  h1: string;
  lead: string;
  offer: string;
  notStarted: string;
  sceneLabel: string;
  dash: {
    label: string;
    sample: string;
    house: string;
    houseSub: string;
    updated: string;
    officialTag: string;
    officialLine: string;
    officialSub: string;
    weather: string;
    county: string;
    overview: string;
    changedTitle: string;
    changed: { t: string; b: string; src: string }[];
    openTab: string;
    official: string;
    house_: string;
    todo: string;
    atLaunch: string;
    coming: string;
    sources: string;
    footer: string;
    stagesLabel: string;
  };
  stages: string[];
  fireStages: string[];
  stageLines: string[];
  hazards: HubHazard[];
  voice: { kicker: string; h2: string; tells: string[]; neverKicker: string; never: string[] };
  price: {
    kicker: string; h2: string; free: string; freeNote: string; after: string; afterNote: string; body: string;
    reminderTitle: string; reminderFrom: string; reminder: string; cta: string; plans: string;
  };
  acorn: { b: string; link: string };
};

const C = { rain: "var(--flood)", wind: "var(--wind)", fire: "var(--fire)", heat: "var(--heat)", cold: "var(--flood)", ground: "var(--ground)" };

export const HUB_EN: HubCopy = {
  lang: "en",
  title: "Field Station, the home hub",
  description:
    "Your SPARC Labs Field Kit report is the start. Field Station is your house's own dashboard after it: rain, wind, wildfire, heat, cold and the ground, with the official word always first. Free for the first year with every report, then $79 a year only if you choose it.",
  badge: "field station · your home hub",
  h1: "Your house, watched every day after the report.",
  lead:
    "The report is your house's profile, made once. Field Station is its dashboard from then on: the official word for your area first, what changed since your report, and one thing worth doing about it. Click through the sample below.",
  offer: "Free for the first year with every report. Then $79 a year (about $6.60 a month), only if you choose it.",
  notStarted: "Messages have not started yet. Your free year starts the day they do.",
  sceneLabel:
    "Illustration, seen from straight above: a neighborhood of white row houses. A line of rain cells, shown as radar colors on the ground and roofs, moves across it toward one house. The five stages light up in turn as it comes: quiet, watching, preparing (the house's models run on a lighter, middle and heavier version of the storm), storm here, and after.",
  dash: {
    label: "Sample Field Station dashboard",
    sample: "Sample · made-up house, fire and storm",
    house: "Sample C · hillside lot",
    houseSub: "A made-up lot on a foothill street. Every hazard we watch for this house, on one screen.",
    updated: "Updated Wed 2:10 PM",
    officialTag: "Official",
    officialLine: "National Weather Service: Red Flag Warning for this area until Thu 8 PM.",
    officialSub: "Evacuation orders come only from your county. None is in effect for this zone.",
    weather: "weather.gov",
    county: "Your county's alerts",
    overview: "Overview",
    changedTitle: "What changed",
    changed: [
      { t: "2:10 PM", b: "Fire moved to Preparing. Ridge Fire inside 10 miles, and Thursday's forecast wind blows from it toward the house.", src: "NIFC perimeter · NWS forecast" },
      { t: "1:55 PM", b: "Wind moved to Watching. Gusts to 45 mph forecast Thursday afternoon.", src: "NWS forecast grid" },
      { t: "10:12 AM", b: "Official: NWS Red Flag Warning issued for this area, until Thu 8 PM.", src: "api.weather.gov" },
      { t: "Tue 9 AM", b: "Season: plants around the lot are drier than 9 years in 10 for early December.", src: "gridMET fuel moisture" },
    ],
    openTab: "Open",
    official: "Official now",
    house_: "Your house, from your report",
    todo: "One thing worth doing",
    atLaunch: "At launch",
    coming: "Coming, once its model passes its tests",
    sources: "Sources",
    footer: "A sample made for this page: the house, the fires, the warning and the wind are made up. SPARC Labs is not an alerting authority. Follow your county and the National Weather Service first.",
    stagesLabel: "Stage",
  },
  stages: ["Quiet", "Watching", "Preparing", "Here", "After"],
  fireStages: ["Quiet", "Watching", "Preparing", "Order in effect", "After"],
  stageLines: [
    "Nothing on course. We keep reading the official feeds.",
    "An official forecast, a nearby fire or a new reading puts your area in the way.",
    "The odds climb. Where a model has passed its tests, we run it for your block.",
    "The official word, and what the models showed, side by side.",
    "We compare what happened with what the models showed.",
  ],
  hazards: [
    {
      key: "fire", color: C.fire, name: "Wildfire", stage: 2, big: "2", bigUnit: "fires within 25 mi",
      tile: "Nearest: Ridge Fire, 9 mi WSW. Thursday's wind blows from it toward the house.",
      img: "/hub/area-fire.svg", img2: "/hub/lot-fire.svg",
      alt: "Seen from above: hills around the house, with rings at 10 and 25 miles, a fire to the west-southwest, satellite heat spots near it, and arrows for the forecast wind.",
      alt2: "Seen from above: the lot, with rings at 5, 30 and 100 feet around the house and dry grass along one edge.",
      legend: "Left: rings at 10 and 25 miles from the house (black pin), the fire (orange), satellite heat spots (red), forecast wind (arrows). Right: your lot, with rings at 5, 30 and 100 feet.",
      official: "Red Flag Warning until Thu 8 PM. No evacuation order for this zone. If one comes, it is the only thing we send, word for word, with your county's link.",
      house: "Brush 140 ft west, upslope. Plants within 5 ft of the house on 3 of 4 sides.",
      todo: "Clear the first 5 ft around the house: move the woodpile and the doormat.",
      now: ["Fires and satellite heat spots within 25 miles, and which way the forecast wind blows", "Red Flag Warnings and Fire Weather Watches", "Evacuation orders, word for word, with your county's link"],
      coming: ["The chance a fire reaches within a mile in 6, 12 and 24 hours"],
      src: "NIFC · NASA FIRMS · NWS · your county",
    },
    {
      key: "rain", color: C.rain, name: "Rain and flooding", stage: 0, big: "0.0", bigUnit: "in, last 72 h",
      tile: "Dry. The first heavy rain after a fire brings a burn-scar flood watch.",
      alt: "",
      legend: "When a storm does come: radar colors move across the block and the five stages light up as it passes. A made-up storm.",
      official: "No flood watch or warning for this area.",
      house: "In a heavy storm, water gathers first in the gully behind the lot.",
      todo: "Clear the gully drain before the wet season.",
      now: ["Flood watches and warnings, word for word", "River and tide gauges near you against their flood stages", "Your house's flood model on the storm as forecast: lighter, middle and heavier"],
      coming: ["The rain that actually fell, run through your house's model after the storm"],
      src: "NWS · USGS gauges · NOAA radar",
    },
    {
      key: "wind", color: C.wind, name: "Wind", stage: 1, big: "45", bigUnit: "mph gusts Thu",
      tile: "Official forecast. Your house's direction runs are on file.",
      img: "/hub/block-wind.svg",
      alt: "Seen from above: a block of houses, with wind lines curving around them and speeding up at the street ends.",
      legend: "Dashed lines: the wind, speeding up where the street funnels it. Dark house: yours.",
      official: "Forecast gusts to 45 mph Thursday afternoon, from the west-southwest.",
      house: "The west wall takes the strongest gusts from this direction.",
      todo: "Bring in or tie down what sits on the west side before Thursday.",
      now: ["High wind and hurricane warnings, and the forecast gusts", "Which of your walls and trees face that direction"],
      coming: ["Your house's wind model run on the forecast storm"],
      src: "NWS forecast grid",
    },
    {
      key: "heat", color: C.heat, name: "Heat", stage: 0, big: "68°", bigUnit: "air at the station",
      tile: "On afternoons like this, your report found the lot feels 61° in the oak's shade to 79° on the sunny patio.",
      img: "/hub/lot-heat.svg",
      alt: "Seen from above: the lot, shaded from cooler under the trees to hotter on the open paving.",
      legend: "How it feels outdoors on an afternoon like this: pale under the trees, deep red on paving in full sun.",
      official: "No heat alert.",
      house: "On hot afternoons the patio is the hottest spot on the lot, and the oak's shade the coolest.",
      todo: "On a heat-alert day, use the shaded side, not the patio.",
      range: { lo: "61°", hi: "79°", loLabel: "under the oak", hiLabel: "sunny patio", note: "How it feels outdoors (PET) on afternoons like this, from your report's heat model. Not air temperature, and not the temperature indoors." },
      now: ["Heat advisories and warnings", "The station's air temperature beside your lot's feels-like range"],
      coming: ["Tomorrow's feels-like range on your lot, from the forecast"],
      src: "NWS · nearest airport station · HeatSim",
    },
    {
      key: "cold", color: C.cold, name: "Cold and snow", stage: 0, big: "41°", bigUnit: "station low tonight",
      tile: "On nights like this, your report found the open lawn is the coldest spot, feeling about 33°. No freeze forecast.",
      img: "/hub/lot-cold.svg",
      alt: "Seen from above: the lot on a winter morning, darker blue where the cold wind hits, a pale strip in the lee of the house.",
      legend: "Before dawn: darker blue takes more of the cold wind; the pale strip is sheltered, and where snow drifts in.",
      official: "No winter storm or freeze warning.",
      house: "The north wall and the open lawn take the cold wind. Snow drifts against the south side.",
      todo: "If a freeze is forecast, cover the pipes on the north wall.",
      now: ["Winter storm and extreme cold warnings, and the forecast low", "Which walls take the cold wind and where snow piles"],
      coming: ["Drifts and the cold wind run on the storm as forecast"],
      src: "NWS · nearest airport station",
    },
    {
      key: "ground", color: C.ground, name: "The ground", stage: 0, big: "12", bigUnit: "days since the last radar pass",
      tile: "Your report's ground reading is on file. The next satellite pass is due in a few days.",
      img: "/hub/block-ground.svg",
      alt: "Seen from above: the block, with the ground shaded by how much it has moved over ten years, slightly more under one corner.",
      legend: "Ground movement over ten years: darker brown has settled a little more.",
      official: "No official ground notice for this area.",
      house: "The report's ten-year reading for your block, with what it means.",
      todo: "If you see new cracks, photograph them with a date: they help us check the readings.",
      now: ["The ground reading from your report, with what it means"],
      coming: ["The reading updated with each new radar pass, about every six days"],
      src: "ESA Sentinel-1 · your report",
    },
  ],
  voice: {
    kicker: "how it talks to you",
    h2: "The official word comes first. Always.",
    tells: [
      "Every message opens with what the National Weather Service or your local officials have issued.",
      "It never contradicts them. When they and our models differ, they win.",
      "If an evacuation order covers your area, that is the only thing the message says.",
      "It is extra information, not an emergency alert service. It can miss things or be late. No message from us does not mean no danger.",
    ],
    neverKicker: "what it never says",
    never: ["That you are safe, or that it is all clear", "Whether to stay or leave: that is for your local officials"],
  },
  price: {
    kicker: "the offer",
    h2: "Included for a year. Yours to keep after that.",
    free: "Free",
    freeNote: "for the first year, with every SPARC Labs Field Kit report. No card asked.",
    after: "$79 a year",
    afterNote: "about $6.60 a month, billed once a year, only if you choose it",
    body: "Nothing renews on its own. Thirty days before your year ends we send one email, and you decide.",
    reminderTitle: "Your Field Station year ends on 9 Dec",
    reminderFrom: "From SPARC Labs, 30 days before",
    reminder: "Keep it for another year for $79, or do nothing and it simply stops. Your report stays yours either way.",
    cta: "Get a report",
    plans: "All plans",
  },
  acorn: { b: "Coming next: with an Acorn sensor in your yard, Field Station reads rain, wind, heat and water at your own house.", link: "Meet Acorn" },
};

export const HUB_ES: HubCopy = {
  lang: "es",
  title: "Field Station, el centro de su casa",
  description:
    "Su informe SPARC Labs Field Kit es el comienzo. Field Station es el panel propio de su casa después: lluvia, viento, incendios, calor, frío y el suelo, siempre con el aviso oficial primero. Gratis el primer año con cada informe; después, $79 al año solo si usted lo decide.",
  badge: "field station · el centro de su casa",
  h1: "Su casa, vigilada cada día después del informe.",
  lead:
    "El informe es el perfil de su casa, hecho una vez. Field Station es su panel a partir de entonces: primero el aviso oficial para su zona, qué cambió desde su informe y una cosa que vale la pena hacer. Recorra el ejemplo de abajo.",
  offer: "Gratis el primer año con cada informe. Después, $79 al año (unos $6.60 al mes), solo si usted lo decide.",
  notStarted: "Los mensajes aún no han comenzado. Su año gratis empieza el día que comiencen.",
  sceneLabel:
    "Ilustración vista desde arriba: un barrio de casas adosadas blancas. Una línea de celdas de lluvia, en colores de radar, avanza hacia una casa. Las cinco etapas se encienden una tras otra: calma, vigilancia, preparación (los modelos de la casa corren con una versión más ligera, media y más fuerte), tormenta aquí y después.",
  dash: {
    label: "Ejemplo del panel de Field Station",
    sample: "Ejemplo · casa, incendio y tormenta inventados",
    house: "Ejemplo C · terreno en ladera",
    houseSub: "Un terreno inventado en una calle de colinas. Cada peligro que vigilamos para esta casa, en una pantalla.",
    updated: "Actualizado mié 2:10 p. m.",
    officialTag: "Oficial",
    officialLine: "Servicio Meteorológico Nacional: aviso de bandera roja para esta zona hasta el jue a las 8 p. m.",
    officialSub: "Las órdenes de evacuación solo las da su condado. No hay ninguna vigente para esta zona.",
    weather: "weather.gov",
    county: "Alertas de su condado",
    overview: "Resumen",
    changedTitle: "Qué cambió",
    changed: [
      { t: "2:10 p. m.", b: "Incendio pasó a Preparación. El incendio Ridge está a menos de 10 millas y el viento del jueves sopla desde él hacia la casa.", src: "Perímetro NIFC · pronóstico NWS" },
      { t: "1:55 p. m.", b: "Viento pasó a Vigilancia. Ráfagas de hasta 45 mph el jueves por la tarde.", src: "Pronóstico NWS" },
      { t: "10:12 a. m.", b: "Oficial: el NWS emitió un aviso de bandera roja para esta zona, hasta el jue a las 8 p. m.", src: "api.weather.gov" },
      { t: "mar 9 a. m.", b: "Temporada: las plantas del terreno están más secas que 9 de cada 10 años a principios de diciembre.", src: "Humedad de combustible gridMET" },
    ],
    openTab: "Abrir",
    official: "Lo oficial ahora",
    house_: "Su casa, según su informe",
    todo: "Una cosa que vale la pena hacer",
    atLaunch: "Desde el inicio",
    coming: "Próximamente, cuando su modelo pase sus pruebas",
    sources: "Fuentes",
    footer: "Un ejemplo hecho para esta página: la casa, los incendios, el aviso y el viento son inventados. SPARC Labs no es una autoridad de alertas. Siga primero a su condado y al Servicio Meteorológico Nacional.",
    stagesLabel: "Etapa",
  },
  stages: ["Calma", "Vigilancia", "Preparación", "Aquí", "Después"],
  fireStages: ["Calma", "Vigilancia", "Preparación", "Orden vigente", "Después"],
  stageLines: [
    "Nada en camino. Seguimos leyendo las fuentes oficiales.",
    "Un pronóstico oficial, un incendio cercano o una nueva lectura pone su zona en el camino.",
    "Aumentan las probabilidades. Donde un modelo ha pasado sus pruebas, lo corremos para su cuadra.",
    "El aviso oficial y lo que mostraron los modelos, lado a lado.",
    "Comparamos lo que pasó con lo que mostraron los modelos.",
  ],
  hazards: [
    {
      key: "fire", color: C.fire, name: "Incendios forestales", stage: 2, big: "2", bigUnit: "incendios a menos de 25 mi",
      tile: "El más cercano: incendio Ridge, 9 mi al OSO. El viento del jueves sopla desde él hacia la casa.",
      img: "/hub/area-fire.svg", img2: "/hub/lot-fire.svg",
      alt: "Visto desde arriba: colinas alrededor de la casa, con anillos a 10 y 25 millas, un incendio al oeste-suroeste, puntos de calor satelitales y flechas del viento pronosticado.",
      alt2: "Visto desde arriba: el terreno, con anillos a 5, 30 y 100 pies alrededor de la casa y pasto seco en un borde.",
      legend: "Izquierda: anillos a 10 y 25 millas de la casa (alfiler negro), el incendio (naranja), puntos de calor satelitales (rojo), viento pronosticado (flechas). Derecha: su terreno, con anillos a 5, 30 y 100 pies.",
      official: "Aviso de bandera roja hasta el jue a las 8 p. m. No hay orden de evacuación para esta zona. Si llega una, es lo único que enviamos, palabra por palabra, con el enlace de su condado.",
      house: "Matorral a 140 pies al oeste, cuesta arriba. Plantas a menos de 5 pies de la casa en 3 de 4 lados.",
      todo: "Despeje los primeros 5 pies alrededor de la casa: mueva la leña y el felpudo.",
      now: ["Incendios y puntos de calor satelitales a menos de 25 millas, y hacia dónde sopla el viento", "Avisos de bandera roja y vigilancias de tiempo de incendio", "Órdenes de evacuación, palabra por palabra, con el enlace de su condado"],
      coming: ["La probabilidad de que un incendio llegue a menos de una milla en 6, 12 y 24 horas"],
      src: "NIFC · NASA FIRMS · NWS · su condado",
    },
    {
      key: "rain", color: C.rain, name: "Lluvia e inundaciones", stage: 0, big: "0.0", bigUnit: "pulg., últimas 72 h",
      tile: "Seco. La primera lluvia fuerte después de un incendio trae una vigilancia por inundación en zona quemada.",
      alt: "",
      legend: "Cuando llega una tormenta: los colores del radar cruzan la cuadra y las cinco etapas se encienden al pasar. Una tormenta inventada.",
      official: "No hay vigilancia ni aviso de inundación para esta zona.",
      house: "En una tormenta fuerte, el agua se junta primero en la cañada detrás del terreno.",
      todo: "Limpie el desagüe de la cañada antes de la temporada de lluvias.",
      now: ["Vigilancias y avisos de inundación, palabra por palabra", "Medidores de ríos y mareas cercanos frente a sus niveles de inundación", "El modelo de inundación de su casa con la tormenta pronosticada: más ligera, media y más fuerte"],
      coming: ["La lluvia que realmente cayó, pasada por el modelo de su casa después de la tormenta"],
      src: "NWS · medidores USGS · radar NOAA",
    },
    {
      key: "wind", color: C.wind, name: "Viento", stage: 1, big: "45", bigUnit: "mph de ráfagas el jue",
      tile: "Pronóstico oficial. Los cálculos por dirección de su casa están archivados.",
      img: "/hub/block-wind.svg",
      alt: "Visto desde arriba: una cuadra de casas, con líneas de viento que las rodean y aceleran en los extremos de la calle.",
      legend: "Líneas discontinuas: el viento, que acelera donde la calle lo encauza. Casa oscura: la suya.",
      official: "Ráfagas pronosticadas de hasta 45 mph el jueves por la tarde, del oeste-suroeste.",
      house: "La pared oeste recibe las ráfagas más fuertes desde esa dirección.",
      todo: "Guarde o amarre lo que esté del lado oeste antes del jueves.",
      now: ["Avisos de viento fuerte y de huracán, y las ráfagas pronosticadas", "Qué paredes y árboles de su casa miran hacia esa dirección"],
      coming: ["El modelo de viento de su casa con la tormenta pronosticada"],
      src: "Pronóstico NWS",
    },
    {
      key: "heat", color: C.heat, name: "Calor", stage: 0, big: "68°", bigUnit: "aire en la estación",
      tile: "En tardes como esta, su informe encontró que el terreno se siente 61° a la sombra del roble y 79° en el patio al sol.",
      img: "/hub/lot-heat.svg",
      alt: "Visto desde arriba: el terreno, de más fresco bajo los árboles a más caliente sobre el pavimento abierto.",
      legend: "Cómo se siente afuera en una tarde como esta: claro bajo los árboles, rojo intenso en el pavimento al sol.",
      official: "No hay alerta de calor.",
      house: "En las tardes calurosas el patio es el lugar más caliente del terreno, y la sombra del roble el más fresco.",
      todo: "En un día con alerta de calor, use el lado con sombra, no el patio.",
      range: { lo: "61°", hi: "79°", loLabel: "bajo el roble", hiLabel: "patio al sol", note: "Cómo se siente afuera (PET) en tardes como esta, del modelo de calor de su informe. No es la temperatura del aire ni la de adentro." },
      now: ["Advertencias y avisos de calor", "La temperatura del aire de la estación junto al rango de sensación térmica de su terreno"],
      coming: ["El rango de sensación térmica de mañana en su terreno, con el pronóstico"],
      src: "NWS · estación del aeropuerto · HeatSim",
    },
    {
      key: "cold", color: C.cold, name: "Frío y nieve", stage: 0, big: "41°", bigUnit: "mínima de la estación esta noche",
      tile: "En noches como esta, su informe encontró que el césped abierto es lo más frío, con unos 33° de sensación. No se pronostica helada.",
      img: "/hub/lot-cold.svg",
      alt: "Visto desde arriba: el terreno una mañana de invierno, azul más oscuro donde pega el viento frío y una franja clara al resguardo de la casa.",
      legend: "Antes del amanecer: el azul más oscuro recibe más viento frío; la franja clara está resguardada y ahí se acumula la nieve.",
      official: "No hay aviso de tormenta invernal ni de helada.",
      house: "La pared norte y el césped abierto reciben el viento frío. La nieve se acumula contra el lado sur.",
      todo: "Si se pronostica helada, cubra las tuberías de la pared norte.",
      now: ["Avisos de tormenta invernal y frío extremo, y la mínima pronosticada", "Qué paredes reciben el viento frío y dónde se acumula la nieve"],
      coming: ["Acumulaciones de nieve y viento frío con la tormenta pronosticada"],
      src: "NWS · estación del aeropuerto",
    },
    {
      key: "ground", color: C.ground, name: "El suelo", stage: 0, big: "12", bigUnit: "días desde la última pasada de radar",
      tile: "La lectura del suelo de su informe está archivada. La próxima pasada satelital llega en unos días.",
      img: "/hub/block-ground.svg",
      alt: "Visto desde arriba: la cuadra, con el suelo sombreado según cuánto se ha movido en diez años, un poco más bajo una esquina.",
      legend: "Movimiento del suelo en diez años: el marrón más oscuro se ha asentado un poco más.",
      official: "No hay aviso oficial sobre el suelo para esta zona.",
      house: "La lectura de diez años de su informe para su cuadra, con lo que significa.",
      todo: "Si ve grietas nuevas, fotografíelas con la fecha: nos ayudan a comprobar las lecturas.",
      now: ["La lectura del suelo de su informe, con lo que significa"],
      coming: ["La lectura actualizada con cada nueva pasada de radar, cada seis días aproximadamente"],
      src: "ESA Sentinel-1 · su informe",
    },
  ],
  voice: {
    kicker: "cómo le habla",
    h2: "El aviso oficial va primero. Siempre.",
    tells: [
      "Cada mensaje empieza con lo que han emitido el Servicio Meteorológico Nacional o sus autoridades locales.",
      "Nunca los contradice. Cuando ellos y nuestros modelos difieren, ellos ganan.",
      "Si una orden de evacuación cubre su zona, es lo único que dice el mensaje.",
      "Es información adicional, no un servicio de alertas de emergencia. Puede fallar o llegar tarde. Que no reciba un mensaje nuestro no significa que no haya peligro.",
    ],
    neverKicker: "lo que nunca dice",
    never: ["Que usted está a salvo, o que ya pasó todo", "Si quedarse o irse: eso lo deciden sus autoridades locales"],
  },
  price: {
    kicker: "la oferta",
    h2: "Incluido por un año. Suyo después, si lo quiere.",
    free: "Gratis",
    freeNote: "el primer año, con cada informe SPARC Labs Field Kit. Sin pedir tarjeta.",
    after: "$79 al año",
    afterNote: "unos $6.60 al mes, cobrado una vez al año, solo si usted lo decide",
    body: "Nada se renueva solo. Treinta días antes de que termine su año le enviamos un correo, y usted decide.",
    reminderTitle: "Su año de Field Station termina el 9 de dic",
    reminderFrom: "De SPARC Labs, 30 días antes",
    reminder: "Manténgalo otro año por $79, o no haga nada y simplemente se detiene. Su informe sigue siendo suyo de todos modos.",
    cta: "Pedir un informe",
    plans: "Todos los planes",
  },
  acorn: { b: "Lo que viene: con un sensor Acorn en su patio, Field Station lee la lluvia, el viento, el calor y el agua en su propia casa.", link: "Conozca Acorn" },
};
