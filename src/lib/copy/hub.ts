// Field Station, the home hub (Kyle, 9 Dec 2026: Storm Ahead becomes the hub and monitoring service for every
// hazard and was renamed Field Station; "the report is the introductory product, the hub is the continuing
// service"). Design: project files home-hazard-hub/HOME-HAZARD-HUB-APPROACH.md and mockups/01-hub-home.png.
//
// Round 2 (Kyle, 9 Dec: "feels a bit disorganized ... present it as the dashboard that they would see ... key
// tabs on the top", everything bird's-eye): the page is a sample dashboard with tabs, framed by what research on
// selling a continuing service says (PR 147): a house you can click through, the year as separate moments, the
// price shown plainly, free months that never turn into a charge on their own, every hazard paired with one
// thing to do, outside sources as the proof, and no fear selling.
//
// Rules this copy keeps:
// - Official word first. An evacuation order is the only message, word for word, with the county's link.
//   Never "safe", "all clear", "stay" or "leave".
// - A model number appears only after that model has passed its tests; until then it sits under "coming"
//   (fire spread chance waits on FireSim; forecast runs for wind and heat wait on theirs; ground updates wait on
//   our own radar processing).
// - Air temperature (the station's) and feels-like (PET, on the lot) are different numbers. Never swapped.
// - The sample is made up and says so. It is the same made-up house and block as every scene on the page
//   (components/stormahead/town3d.ts): a house on the last street before open hillside (round 4, Kyle, 9 Dec 2026).
// - Price (Kyle, 9 Dec 2026): 3 months free with a report, then $10 a month or $96 a year; a plan renews until
//   cancelled, in one click; the free months never turn into a charge on their own.

import type { HazardSceneWords } from "@/components/hub/HazardScene";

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
  thumb: string;
  alt: string;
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
  plans: { free: string; freeNote: string; month: string; monthNote: string; year: string; yearNote: string; promise: string; cta: string; all: string };
  scene: HazardSceneWords;
  notStarted: string;
  band: { kicker: string; h2: string; end: string };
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
  price: { kicker: string; h2: string; body: string; reminderTitle: string; reminderFrom: string; reminder: string };
  acorn: { b: string; link: string };
};

const C = { rain: "var(--flood)", wind: "var(--wind)", fire: "var(--fire)", heat: "var(--heat)", cold: "var(--flood)", ground: "var(--ground)" };

export const HUB_EN: HubCopy = {
  lang: "en",
  title: "Field Station, the home hub",
  description:
    "Your SPARC Labs Field Kit report is the start. Field Station is your house's own dashboard after it: rain, wind, wildfire, heat, cold and the ground, with the official word always first. Free for 3 months with every report, then $10 a month or $96 a year, only if you choose it.",
  badge: "field station · your home hub",
  h1: "Your house, watched every day after the report.",
  lead:
    "The report is your house's profile, made once. Field Station is its dashboard from then on: the official word for your area first, what changed since your report, and one thing worth doing about it. Click through the sample below.",
  offer: "3 months free with every report. Then $10 a month or $96 a year, only if you choose it.",
  plans: {
    free: "3 months free", freeNote: "with every SPARC Labs Field Kit report. No card asked.",
    month: "$10", monthNote: "a month after that, cancel any time",
    year: "$96", yearNote: "a year: 20% less, about $8 a month",
    promise: "The free months never turn into a charge on their own. A plan you choose renews until you cancel, in one click from your account.",
    cta: "Get a report", all: "All plans",
  },
  scene: {
    house: "your house",
    fireEdge: ["", "← Ridge Fire, 18 mi WSW, off the map", "← Ridge Fire, 9 mi WSW, off the map", "← fire perimeter, from the official map", "← burned ground"],
    play: "Play", pause: "Pause",
    chip: { wind: "Wind across the street", fire: "Wildfire at the edge of town", heat: "How it feels outdoors (PET), not air temperature", cold: "Cold wind and snow", ground: "Satellite radar passes over the street" },
    line: {
      wind: ["Quiet · a light breeze", "Watching · gusts to 45 mph forecast for Thursday", "Preparing · gusts building from the west-southwest", "Here · strongest across the open hillside and down the street", "After · gusts easing; check the fence and the trees"],
      fire: ["Quiet · no fire within 25 miles; the hillside grass is drying", "Watching · Ridge Fire 18 miles west; Red Flag Warning issued", "Preparing · fire inside 10 miles, the forecast wind blows toward the house", "Order in effect · your county's evacuation order, word for word", "After · order lifted; no new heat spots for 72 hours"],
      heat: ["Quiet · a warm afternoon", "Watching · a heat advisory is forecast", "Preparing · hottest on the street and the dry hillside", "Here · heat warning: coolest under the yard trees", "After · evening, cooling off"],
      cold: ["Quiet · a cold, clear night", "Watching · winter storm watch issued", "Preparing · the cold wind picks up from the north-west", "Here · snow falling and drifting behind the houses", "After · snow lying in the lee; the streets plowed"],
      ground: ["Quiet · each sweep is one radar pass, about every six days", "Watching · one pass reads a little more settling east of the house", "Preparing · the next passes agree", "Here · settling faster than your report showed: we note it on your dashboard", "After · back to the report's slow rate"],
    },
    legend: { wind: ["calm", "strong"], fire: ["100 ft zone", "5 ft zone"], heat: ["feels cooler", "hotter"], cold: ["sheltered", "exposed"], ground: ["steady", "settled more"] },
  },
  notStarted: "Messages have not started yet. Your free months start the day they do.",
  band: { kicker: "The sample", h2: "A made-up house at the edge of town, with made-up storms and a made-up fire. Click through the tabs.", end: "End of the sample" },
  sceneLabel:
    "Illustration, seen from straight above: a suburban street of white houses at the edge of an open hillside. A line of rain cells, shown as radar colors on the ground and roofs, moves across it toward one house. The five stages light up in turn as it comes: quiet, watching, preparing (the house's models run on a lighter, middle and heavier version of the storm), storm here, and after.",
  dash: {
    label: "Sample Field Station dashboard",
    sample: "Sample · made-up house, fire and storm",
    house: "Sample house · at the wildland edge",
    houseSub: "A made-up house on the last street before open hillside, the same one in every picture. Every hazard we watch for it, on one screen.",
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
      { t: "Tue 9 AM", b: "Season: plants around the block are drier than 9 years in 10 for early December.", src: "gridMET fuel moisture" },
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
      thumb: "/hub/thumb-fire.jpg",
      alt: "Seen from straight above: the street at the edge of town, with the hillside to the west. Through five stages, smoke drifts in, a fire crosses the hillside and stops short of the road, then the burned ground. Three zones are drawn around the house at 5, 30 and 100 feet.",
      legend: "Today the Ridge Fire is 9 miles west-southwest, off this map. The picture plays all five stages on a made-up fire: smoke, the official perimeter on the hillside, then burned ground. Around the house: the 5, 30 and 100 ft zones.",
      official: "Red Flag Warning until Thu 8 PM. No evacuation order for this zone. If one comes, it is the only thing we send, word for word, with your county's link.",
      house: "Open hillside starts across the road, about 60 ft west. A wooden fence and a yard tree sit within 5 ft of the house.",
      todo: "Clear what burns from the first 5 ft: the woodpile, the doormat and dry leaves.",
      now: ["Fires and satellite heat spots within 25 miles, and which way the forecast wind blows", "Red Flag Warnings and Fire Weather Watches", "Evacuation orders, word for word, with your county's link"],
      coming: ["The chance a fire reaches within a mile in 6, 12 and 24 hours"],
      src: "NIFC · NASA FIRMS · NWS · your county",
    },
    {
      key: "rain", color: C.rain, name: "Rain and flooding", stage: 0, big: "0.0", bigUnit: "in, last 72 h",
      tile: "Dry. No flood watch. Your house's storms are pre-run and ready.",
      thumb: "/hub/thumb-rain.jpg",
      alt: "",
      legend: "When a storm does come: radar colors move across the street and the five stages light up as it passes. A made-up storm.",
      official: "No flood watch or warning for this area.",
      house: "In a heavy storm, runoff off the hillside reaches the edge road first, then the low corner by the house.",
      todo: "Clear the storm drain at the corner of the edge road before heavy rain.",
      now: ["Flood watches and warnings, word for word", "River and tide gauges near you against their flood stages", "Your house's flood model on the storm as forecast: lighter, middle and heavier"],
      coming: ["The rain that actually fell, run through your house's model after the storm"],
      src: "NWS · USGS gauges · NOAA radar",
    },
    {
      key: "wind", color: C.wind, name: "Wind", stage: 1, big: "45", bigUnit: "mph gusts Thu",
      tile: "Official forecast. Your house's direction runs are on file.",
      thumb: "/hub/thumb-wind.jpg",
      alt: "Seen from straight above: the street at the edge of town, colored by wind speed, fastest across the open hillside and along the streets, slower behind the houses, through five stages from a breeze to the storm and after.",
      legend: "Darker green and amber are faster: across the open hillside and down the streets. Pale is behind the houses. Plays all five stages on a made-up storm.",
      official: "Forecast gusts to 45 mph Thursday afternoon, from the west-southwest.",
      house: "First house past the open hillside: nothing breaks this wind before it reaches the west wall.",
      todo: "Bring in or tie down what sits on the west side of the yard before Thursday.",
      now: ["High wind and hurricane warnings, and the forecast gusts", "Which of your walls and trees face that direction"],
      coming: ["Your house's wind model run on the forecast storm"],
      src: "NWS forecast grid",
    },
    {
      key: "heat", color: C.heat, name: "Heat", stage: 0, big: "68°", bigUnit: "air at the station",
      tile: "On afternoons like this, your report found the street feels about 79°, the shaded back yard about 61°.",
      thumb: "/hub/thumb-heat.jpg",
      alt: "Seen from straight above: the street at the edge of town, colored by how hot it feels outdoors, deep red on paving and the dry hillside and pale under trees, through five stages of a hot spell.",
      legend: "How it feels outdoors (PET): hottest on paving and the dry hillside, coolest under trees. Plays all five stages of a made-up hot spell.",
      official: "No heat alert.",
      house: "On hot afternoons the street and pavement in front are the hottest spots; the back yard under the tree is the coolest.",
      todo: "On a heat-alert day, use the back yard's shade, not the front steps.",
      range: { lo: "61°", hi: "79°", loLabel: "back yard, in shade", hiLabel: "street in front", note: "How it feels outdoors (PET) on afternoons like this, from your report's heat model. Not air temperature, and not the temperature indoors." },
      now: ["Heat advisories and warnings", "The station's air temperature beside your block's feels-like range"],
      coming: ["Tomorrow's feels-like range on your block, from the forecast"],
      src: "NWS · nearest airport station · HeatSim",
    },
    {
      key: "cold", color: C.cold, name: "Cold and snow", stage: 0, big: "41°", bigUnit: "station low tonight",
      tile: "On nights like this, your report found the open street feels coldest, about 33°. No freeze forecast.",
      thumb: "/hub/thumb-cold.jpg",
      alt: "Seen from straight above: the street at the edge of town, darker blue where the cold wind hits, through five stages of a winter storm, with snow falling and drifting behind the houses.",
      legend: "Darker blue takes more of the cold wind. Snow falls in the storm stage and drifts behind the houses. A made-up storm, all five stages.",
      official: "No winter storm or freeze warning.",
      house: "The cold wind comes off the hillside from the north-west; snow drifts into the back yards on the sheltered side.",
      todo: "If a freeze is forecast, open the cabinet doors under sinks on outside walls.",
      now: ["Winter storm and extreme cold warnings, and the forecast low", "Which walls take the cold wind and where snow piles"],
      coming: ["Drifts and the cold wind run on the storm as forecast"],
      src: "NWS · nearest airport station",
    },
    {
      key: "ground", color: C.ground, name: "The ground", stage: 0, big: "12", bigUnit: "days since the last radar pass",
      tile: "Your report's ground reading is on file. The next satellite pass is due in a few days.",
      thumb: "/hub/thumb-ground.jpg",
      alt: "Seen from straight above: the street at the edge of town, with satellite radar passes sweeping over it and the ground shaded slightly darker east of the house, through five stages.",
      legend: "Radar passes, one sweep at a time: darker brown has settled a little more, east of the house. Plays all five stages on a made-up reading.",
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
    kicker: "before you decide",
    h2: "One reminder, then your choice.",
    body: "About 14 days before your free months end, we send one email. Pick monthly or yearly to keep it, or do nothing and it stops.",
    reminderTitle: "Your 3 free months of Field Station end on 9 Mar",
    reminderFrom: "From SPARC Labs, about 14 days before",
    reminder: "Keep it for $10 a month or $96 a year, or do nothing and it simply stops. Your report stays yours either way.",
  },
  acorn: { b: "Coming next: with an Acorn sensor in your yard, Field Station reads rain, wind, heat and water at your own house.", link: "Meet Acorn" },
};

export const HUB_ES: HubCopy = {
  lang: "es",
  title: "Field Station, el centro de su casa",
  description:
    "Su informe SPARC Labs Field Kit es el comienzo. Field Station es el panel propio de su casa después: lluvia, viento, incendios, calor, frío y el suelo, siempre con el aviso oficial primero. Gratis 3 meses con cada informe; después, $10 al mes o $96 al año, solo si usted lo decide.",
  badge: "field station · el centro de su casa",
  h1: "Su casa, vigilada cada día después del informe.",
  lead:
    "El informe es el perfil de su casa, hecho una vez. Field Station es su panel a partir de entonces: primero el aviso oficial para su zona, qué cambió desde su informe y una cosa que vale la pena hacer. Recorra el ejemplo de abajo.",
  offer: "3 meses gratis con cada informe. Después, $10 al mes o $96 al año, solo si usted lo decide.",
  plans: {
    free: "3 meses gratis", freeNote: "con cada informe SPARC Labs Field Kit. Sin pedir tarjeta.",
    month: "$10", monthNote: "al mes después, cancele cuando quiera",
    year: "$96", yearNote: "al año: 20% menos, unos $8 al mes",
    promise: "Los meses gratis nunca se convierten solos en un cobro. Un plan que usted elige se renueva hasta que lo cancele, con un clic desde su cuenta.",
    cta: "Pedir un informe", all: "Todos los planes",
  },
  scene: {
    house: "su casa",
    fireEdge: ["", "← Incendio Ridge, 18 mi al OSO, fuera del mapa", "← Incendio Ridge, 9 mi al OSO, fuera del mapa", "← perímetro del incendio, del mapa oficial", "← terreno quemado"],
    play: "Reproducir", pause: "Pausa",
    chip: { wind: "El viento sobre la calle", fire: "Incendio al borde del pueblo", heat: "Cómo se siente afuera (PET), no la temperatura del aire", cold: "Viento frío y nieve", ground: "Pasadas de radar satelital sobre la calle" },
    line: {
      wind: ["Calma · una brisa ligera", "Vigilancia · ráfagas de 45 mph pronosticadas para el jueves", "Preparación · crecen las ráfagas del oeste-suroeste", "Aquí · más fuertes sobre la ladera abierta y por la calle", "Después · bajan las ráfagas; revise la cerca y los árboles"],
      fire: ["Calma · ningún incendio a 25 millas; el pasto de la ladera se seca", "Vigilancia · incendio Ridge a 18 millas al oeste; aviso de bandera roja", "Preparación · incendio a menos de 10 millas; el viento pronosticado sopla hacia la casa", "Orden vigente · la orden de evacuación del condado, palabra por palabra", "Después · orden levantada; sin nuevos puntos de calor en 72 horas"],
      heat: ["Calma · una tarde templada", "Vigilancia · se pronostica un aviso de calor", "Preparación · más caliente en la calle y la ladera seca", "Aquí · advertencia de calor: más fresco bajo los árboles del patio", "Después · anochece y refresca"],
      cold: ["Calma · una noche fría y despejada", "Vigilancia · vigilancia de tormenta invernal", "Preparación · sube el viento frío del noroeste", "Aquí · nieva y la nieve se acumula detrás de las casas", "Después · nieve al resguardo; calles despejadas"],
      ground: ["Calma · cada barrido es una pasada de radar, cada seis días", "Vigilancia · una pasada lee un poco más de asentamiento al este de la casa", "Preparación · las pasadas siguientes coinciden", "Aquí · se asienta más rápido de lo que mostró su informe: lo anotamos en su panel", "Después · vuelve al ritmo lento del informe"],
    },
    legend: { wind: ["calma", "fuerte"], fire: ["zona de 100 pies", "zona de 5 pies"], heat: ["más fresco", "más caliente"], cold: ["resguardado", "expuesto"], ground: ["estable", "se asentó más"] },
  },
  notStarted: "Los mensajes aún no han comenzado. Sus meses gratis empiezan el día que comiencen.",
  band: { kicker: "El ejemplo", h2: "Una casa inventada al borde del pueblo, con tormentas y un incendio inventados. Recorra las pestañas.", end: "Fin del ejemplo" },
  sceneLabel:
    "Ilustración vista desde arriba: una calle suburbana de casas blancas al borde de una ladera abierta. Una línea de celdas de lluvia, en colores de radar, avanza hacia una casa. Las cinco etapas se encienden una tras otra: calma, vigilancia, preparación (los modelos de la casa corren con una versión más ligera, media y más fuerte), tormenta aquí y después.",
  dash: {
    label: "Ejemplo del panel de Field Station",
    sample: "Ejemplo · casa, incendio y tormenta inventados",
    house: "Casa de ejemplo · al borde del monte",
    houseSub: "Una casa inventada en la última calle antes de la ladera abierta, la misma en cada imagen. Cada peligro que vigilamos para ella, en una pantalla.",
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
      { t: "mar 9 a. m.", b: "Temporada: las plantas de la cuadra están más secas que 9 de cada 10 años a principios de diciembre.", src: "Humedad de combustible gridMET" },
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
      thumb: "/hub/thumb-fire.jpg",
      alt: "Visto desde arriba: la cuadra, con humo que llega del oeste-suroeste y tres zonas dibujadas alrededor de la casa a 5, 30 y 100 pies.",
      legend: "El humo del incendio Ridge, a 9 millas al oeste-suroeste y fuera de este mapa, cruza la cuadra con el viento pronosticado. Alrededor de la casa: las zonas de 5, 30 y 100 pies.",
      official: "Aviso de bandera roja hasta el jue a las 8 p. m. No hay orden de evacuación para esta zona. Si llega una, es lo único que enviamos, palabra por palabra, con el enlace de su condado.",
      house: "La ladera abierta empieza al otro lado del camino, a unos 60 pies al oeste. Una cerca de madera y un árbol del patio están a menos de 5 pies de la casa.",
      todo: "Quite lo que arde de los primeros 5 pies: la leña, el felpudo y las hojas secas.",
      now: ["Incendios y puntos de calor satelitales a menos de 25 millas, y hacia dónde sopla el viento", "Avisos de bandera roja y vigilancias de tiempo de incendio", "Órdenes de evacuación, palabra por palabra, con el enlace de su condado"],
      coming: ["La probabilidad de que un incendio llegue a menos de una milla en 6, 12 y 24 horas"],
      src: "NIFC · NASA FIRMS · NWS · su condado",
    },
    {
      key: "rain", color: C.rain, name: "Lluvia e inundaciones", stage: 0, big: "0.0", bigUnit: "pulg., últimas 72 h",
      tile: "Seco. No hay vigilancia de inundación. Las tormentas de su casa están precalculadas.",
      thumb: "/hub/thumb-rain.jpg",
      alt: "",
      legend: "Cuando llega una tormenta: los colores del radar cruzan la cuadra y las cinco etapas se encienden al pasar. Una tormenta inventada.",
      official: "No hay vigilancia ni aviso de inundación para esta zona.",
      house: "En una tormenta fuerte, el agua que baja de la ladera llega primero al camino del borde y luego a la esquina baja junto a la casa.",
      todo: "Quite las hojas del desagüe de la esquina antes de una lluvia fuerte.",
      now: ["Vigilancias y avisos de inundación, palabra por palabra", "Medidores de ríos y mareas cercanos frente a sus niveles de inundación", "El modelo de inundación de su casa con la tormenta pronosticada: más ligera, media y más fuerte"],
      coming: ["La lluvia que realmente cayó, pasada por el modelo de su casa después de la tormenta"],
      src: "NWS · medidores USGS · radar NOAA",
    },
    {
      key: "wind", color: C.wind, name: "Viento", stage: 1, big: "45", bigUnit: "mph de ráfagas el jue",
      tile: "Pronóstico oficial. Los cálculos por dirección de su casa están archivados.",
      thumb: "/hub/thumb-wind.jpg",
      alt: "Visto desde arriba: la calle al borde del pueblo, coloreada por la velocidad del viento, más rápido sobre la ladera y por las calles, más lento detrás de las casas, en cinco etapas.",
      legend: "Verde oscuro y ámbar son más rápidos: sobre la ladera abierta y por las calles. Claro es detrás de las casas. Recorre las cinco etapas de una tormenta inventada.",
      official: "Ráfagas pronosticadas de hasta 45 mph el jueves por la tarde, del oeste-suroeste.",
      house: "La primera casa después de la ladera abierta: nada frena este viento antes de la pared oeste.",
      todo: "Guarde lo que haya en la entrada y en el patio antes del jueves.",
      now: ["Avisos de viento fuerte y de huracán, y las ráfagas pronosticadas", "Qué paredes y árboles de su casa miran hacia esa dirección"],
      coming: ["El modelo de viento de su casa con la tormenta pronosticada"],
      src: "Pronóstico NWS",
    },
    {
      key: "heat", color: C.heat, name: "Calor", stage: 0, big: "68°", bigUnit: "aire en la estación",
      tile: "En tardes como esta, su informe encontró que la calle se siente unos 79° y el patio a la sombra unos 61°.",
      thumb: "/hub/thumb-heat.jpg",
      alt: "Visto desde arriba: la cuadra coloreada por cómo se siente el calor afuera, rojo intenso en el pavimento abierto y claro bajo los árboles, con sombras que se mueven por la tarde.",
      legend: "Cómo se siente afuera durante una tarde (PET): más caliente en el pavimento abierto, más fresco bajo los árboles. Las sombras se mueven con el sol.",
      official: "No hay alerta de calor.",
      house: "En las tardes calurosas la calle y la ladera seca son lo más caliente; el patio bajo el árbol es lo más fresco.",
      todo: "En un día con alerta de calor, use la sombra del patio, no la entrada.",
      range: { lo: "61°", hi: "79°", loLabel: "patio, a la sombra", hiLabel: "la calle", note: "Cómo se siente afuera (PET) en tardes como esta, del modelo de calor de su informe. No es la temperatura del aire ni la de adentro." },
      now: ["Advertencias y avisos de calor", "La temperatura del aire de la estación junto al rango de sensación térmica de su cuadra"],
      coming: ["El rango de sensación térmica de mañana en su cuadra, con el pronóstico"],
      src: "NWS · estación del aeropuerto · HeatSim",
    },
    {
      key: "cold", color: C.cold, name: "Frío y nieve", stage: 0, big: "41°", bigUnit: "mínima de la estación esta noche",
      tile: "En noches como esta, su informe encontró que la calle abierta es lo más frío, unos 33°. No se pronostica helada.",
      thumb: "/hub/thumb-cold.jpg",
      alt: "Visto desde arriba: la calle al borde del pueblo, azul más oscuro donde pega el viento frío, en cinco etapas de una tormenta invernal, con nieve que se acumula detrás de las casas.",
      legend: "El azul más oscuro recibe más viento frío. La nieve cae en la etapa de tormenta y se acumula detrás de las casas. Una tormenta inventada, las cinco etapas.",
      official: "No hay aviso de tormenta invernal ni de helada.",
      house: "El viento frío baja por la calle desde el noroeste; la nieve se acumula en los patios del lado resguardado.",
      todo: "Si se pronostica helada, abra las puertas de los gabinetes bajo los fregaderos en paredes exteriores.",
      now: ["Avisos de tormenta invernal y frío extremo, y la mínima pronosticada", "Qué paredes reciben el viento frío y dónde se acumula la nieve"],
      coming: ["Acumulaciones de nieve y viento frío con la tormenta pronosticada"],
      src: "NWS · estación del aeropuerto",
    },
    {
      key: "ground", color: C.ground, name: "El suelo", stage: 0, big: "12", bigUnit: "días desde la última pasada de radar",
      tile: "La lectura del suelo de su informe está archivada. La próxima pasada satelital llega en unos días.",
      thumb: "/hub/thumb-ground.jpg",
      alt: "Visto desde arriba: la calle al borde del pueblo, con pasadas de radar satelital que la barren y el suelo un poco más oscuro al este de la casa, en cinco etapas.",
      legend: "Pasadas de radar, un barrido a la vez: el marrón más oscuro se ha asentado un poco más, al este de la casa. Recorre las cinco etapas con una lectura inventada.",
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
    kicker: "antes de decidir",
    h2: "Un recordatorio, y usted decide.",
    body: "Unos 14 días antes de que terminen sus meses gratis le enviamos un correo. Elija mensual o anual para mantenerlo, o no haga nada y se detiene.",
    reminderTitle: "Sus 3 meses gratis de Field Station terminan el 9 de mar",
    reminderFrom: "De SPARC Labs, unos 14 días antes",
    reminder: "Manténgalo por $10 al mes o $96 al año, o no haga nada y simplemente se detiene. Su informe sigue siendo suyo de todos modos.",
  },
  acorn: { b: "Lo que viene: con un sensor Acorn en su patio, Field Station lee la lluvia, el viento, el calor y el agua en su propia casa.", link: "Conozca Acorn" },
};
