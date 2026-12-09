// Field Station, the home hub (Kyle, 9 Dec 2026: Storm Ahead becomes the hub and monitoring service for every
// hazard and was renamed Field Station; "the report is the introductory product, the hub is the continuing
// service"). Design: project files home-hazard-hub/HOME-HAZARD-HUB-APPROACH.md.
//
// Rules this copy keeps:
// - Official word first. An evacuation order is the only message, word for word, with the county's link.
//   Never "safe", "all clear", "stay" or "leave".
// - A model number appears only after that model has passed its tests. Until then it sits under "coming", not
//   "at launch" (fire spread chance waits on FireSim; forecast runs for wind and heat wait on theirs).
// - Air temperature (the station's) and feels-like (PET, on the lot) are different numbers. Never swapped.

export const HUB_NAME = "Field Station";
export const HUB_PATH = "/field-station";

export type HubHazard = {
  key: "rain" | "wind" | "fire" | "heat" | "cold" | "ground";
  color: string;
  img?: string;
  img2?: string;
  alt: string;
  alt2?: string;
  /** A one-line key to the picture, since the scenes carry no labels. */
  legend?: string;
  name: string;
  watches: string;
  now: string[];
  coming: string[];
};

export type HubCopy = {
  lang: "en" | "es";
  title: string;
  description: string;
  badge: string;
  h1: string;
  lead: string[];
  notStarted: string;
  sceneLabel: string;
  sceneCaption: string;
  split: { kicker: string; h2: string; report: { tag: string; t: string; b: string; items: string[] }; hub: { tag: string; t: string; b: string; items: string[] } };
  hazards: { kicker: string; h2: string; lead: string; nowLabel: string; comingLabel: string; list: HubHazard[]; illus: string };
  lot: { kicker: string; h2: string; lead: string; example: string; station: string; stationVal: string; stationNote: string; lotLabel: string; shade: string; sun: string; shadeVal: string; sunVal: string; lotNote: string; never: string };
  fire: { kicker: string; h2: string; lead: string; ladder: { t: string; b: string }[]; phone: { from: string; official: string; order: string; link: string; note: string }; caption: string };
  stages: { kicker: string; h2: string; list: { t: string; b: string }[] };
  voice: { kicker: string; h2: string; tells: string[]; neverKicker: string; never: string[] };
  price: { kicker: string; free: string; freeNote: string; after: string; afterNote: string; body: string; cta: string; plans: string };
  acorn: { kicker: string; h2: string; b: string; link: string };
};

const C = { rain: "var(--flood)", wind: "var(--wind)", fire: "var(--fire)", heat: "var(--heat)", cold: "var(--flood)", ground: "var(--ground)" };

export const HUB_EN: HubCopy = {
  lang: "en",
  title: "Field Station, the home hub",
  description:
    "Your SPARC Labs Field Kit report is the start. Field Station keeps watch on your house after it: rain and flooding, wind, wildfire, heat, cold and the ground, with the official word always first. First year free with every report, then $79 a year.",
  badge: "field station · your home hub",
  h1: "Your report is the start. Field Station keeps watch.",
  lead: [
    "Your report is a fixed profile of your house: how water runs on the block, which walls take the wind, how hot the lot gets, what could burn near it and how the ground moves. Field Station is what comes after. It watches the official feeds for every one of those hazards, every day, and tells you what has changed for your house.",
    "When something is on course for you, it puts the official word first and then shows what your house's own models say about it. It is extra information, not an emergency alert service. It can miss things and it can be late, so official warnings always come first: weather.gov and your local officials. No message from us does not mean no danger.",
  ],
  notStarted: "Messages have not started yet. Your free year starts the day they do.",
  sceneLabel:
    "Illustration: a model of a neighborhood of white row houses. A line of rain cells, shown as radar colors on the ground and roofs, moves across it toward one house, with rain falling under the heaviest cells. Below, the five stages light up in turn as it comes: quiet, watching, preparing (the house's models run on a lighter, middle and heavier version of the storm), storm here, and after, when the rain that fell is left on the ground.",
  sceneCaption: "Rain, one of the six things Field Station watches. An illustration drawn from a made-up storm, not a forecast.",
  split: {
    kicker: "two parts",
    h2: "The report once. Field Station every day after.",
    report: {
      tag: "the report",
      t: "Your house's profile",
      b: "Made once, before you buy or soon after. It stays as it is, so you can go back to it.",
      items: ["Every hazard on one 3D model of your block", "The lot in detail: walls, trees, low spots, fuel", "A ranked list of fixes, with sources"],
    },
    hub: {
      tag: "field station",
      t: "Your house, watched",
      b: "Starts the day your report is delivered and keeps going for as long as you want it.",
      items: ["The official word for your area, first", "What changed since your report", "Your house's models on what is coming, once each model has passed its tests"],
    },
  },
  hazards: {
    kicker: "every hazard, one watch",
    h2: "Six things it watches, drawn on your block.",
    lead: "Each panel is drawn the way your report is: a 3D model of the block, seen from above. What it does at launch is listed first. What comes later is listed as coming, and stays that way until the model behind it has passed its tests.",
    nowLabel: "At launch",
    comingLabel: "Coming",
    illus: "Illustration, not a real place.",
    list: [
      {
        key: "rain", color: C.rain, alt: "", name: "Rain and flooding",
        watches: "Flash flood and flood watches and warnings, river gauges near you, and the rain forecast.",
        now: ["The official watch or warning, word for word", "Nearby river and tide gauges against their flood stages", "Your house's flood model on the storm as forecast: lighter, middle and heavier"],
        coming: ["The rain that actually fell, run through your house's model after the storm"],
      },
      {
        key: "wind", color: C.wind, legend: "Dashed lines: the wind, speeding up where the street funnels it. Dark house: yours.", img: "/hub/block-wind.svg", name: "Wind",
        alt: "Illustration: a 3D block of row houses from above, with wind lines curving around the buildings and speeding up at the street ends.",
        watches: "High wind and hurricane watches and warnings, and the gust forecast for your area.",
        now: ["The official warning and the forecast gusts", "Which of your walls and trees face that direction, from your report"],
        coming: ["Your house's wind model run on the forecast storm, once it passes its street test"],
      },
      {
        key: "fire", color: C.fire, legend: "Left: dashed rings at 10 and 25 miles from the house (black pin), the fire (orange) and satellite heat spots (red), arrows for the forecast wind. Right: your lot with rings at 5, 30 and 100 feet, and the dry grass on its edge.", img: "/hub/area-fire.svg", img2: "/hub/lot-fire.svg", name: "Wildfire",
        alt: "Illustration: a 3D map of hills around a town. A fire's outline sits to one side, with satellite heat spots near it and rings at 10 and 25 miles from one house.",
        alt2: "Illustration: one lot in 3D with three rings around the house at 5, 30 and 100 feet, trees inside the rings and a fence touching the house.",
        watches: "Active fires and satellite heat spots within 25 miles, Red Flag Warnings, and official evacuation orders.",
        now: ["How far the nearest fire is, and which way the forecast wind blows", "Red Flag Warnings and Fire Weather Watches for your area", "An evacuation order, word for word, with your county's link, and nothing else"],
        coming: ["The chance a fire reaches within a mile of your house in 6, 12 and 24 hours, once our fire model passes its tests"],
      },
      {
        key: "heat", color: C.heat, legend: "Feels-like across the lot on a hot afternoon: pale under the trees, deep red on open paving in full sun.", img: "/hub/lot-heat.svg", name: "Heat",
        alt: "Illustration: one lot in 3D, shaded from cooler under the trees to hotter on the open paving, with the sun's direction shown.",
        watches: "Heat advisories and warnings, and the nearest weather station.",
        now: ["The official heat alert", "The station's air temperature, beside the feels-like range your report found across your lot for days like it"],
        coming: ["Tomorrow's feels-like range on your lot, from your house's heat model run on the forecast"],
      },
      {
        key: "cold", color: C.cold, legend: "Cold-wind exposure on a winter day: darker blue takes more of the wind, the pale strip is where snow drifts in.", img: "/hub/lot-cold.svg", name: "Cold and snow",
        alt: "Illustration: one lot in 3D in winter, with the cold wind's side of the house marked and snow drifting against one wall.",
        watches: "Winter storm and extreme cold watches and warnings.",
        now: ["The official warning and the forecast low", "Which walls take the cold wind and where snow piles, from your report"],
        coming: ["Drifts and the cold wind run on the storm as forecast"],
      },
      {
        key: "ground", color: C.ground, legend: "Ground movement over ten years: darker brown has settled a little more.", img: "/hub/block-ground.svg", name: "The ground",
        alt: "Illustration: a 3D block from above with the ground shaded by how much it has moved, slightly more under one corner of the block.",
        watches: "Satellite radar passes over your block.",
        now: ["The ground reading from your report, with what it means"],
        coming: ["The reading updated with each new radar pass, about every six days, against ten years of the block's own history"],
      },
    ],
  },
  lot: {
    kicker: "on your lot, not just the airport",
    h2: "The station says one number. Your lot has a range.",
    lead: "Weather reports give the air temperature at a station, often miles away. What you feel standing in your yard depends on sun, shade, paving and wind. Field Station shows both, side by side, and never mixes them up.",
    example: "Example with made-up numbers",
    station: "Nearest station",
    stationVal: "91°F",
    stationNote: "air temperature, measured in the shade",
    lotLabel: "Your lot feels like",
    shade: "under the trees",
    sun: "on the open driveway",
    shadeVal: "86°F",
    sunVal: "104°F",
    lotNote: "feels-like temperature (PET), from your house's heat model. Not the same thing as air temperature.",
    never: "Indoors is different again. Field Station never says how hot it is inside your house.",
  },
  fire: {
    kicker: "fire, step by step",
    h2: "For wildfire, the stages read like this.",
    lead: "When a fire is near, there is often no time for a long message. Each stage says one thing, and once an evacuation order covers your area, that order is all we send.",
    ladder: [
      { t: "Quiet", b: "No fire within 25 miles and no fire weather warning." },
      { t: "Watching", b: "A fire or satellite heat spots within 25 miles, or a Red Flag Warning for your area." },
      { t: "Preparing", b: "A fire within 10 miles, or within 25 miles with the forecast wind blowing toward your house." },
      { t: "Order in effect", b: "The official evacuation order, word for word, with your county's link. Nothing else." },
      { t: "After", b: "The order is lifted, or no new heat spots for three days." },
    ],
    phone: {
      from: "Field Station",
      official: "Official: evacuation order",
      order: "[The county's order for your zone, word for word.]",
      link: "Open your county's evacuation page",
      note: "That is the whole message.",
    },
    caption: "How an evacuation-order message is laid out. Illustration only.",
  },
  stages: {
    kicker: "five stages",
    h2: "Quiet most of the year. Busy when it counts.",
    list: [
      { t: "Quiet", b: "Nothing threatening. We keep reading the official feeds." },
      { t: "Watching", b: "An official forecast or a nearby fire puts your area in the way. Your house's pre-run cases are ready." },
      { t: "Preparing", b: "The odds climb. Where a model has passed its tests, we run it for your block on what is forecast." },
      { t: "Here", b: "What the models showed, beside the official word. Follow your local officials." },
      { t: "After", b: "We compare what happened with what the models showed. Your photos make them better." },
    ],
  },
  voice: {
    kicker: "how it talks to you",
    h2: "The official word comes first. Always.",
    tells: [
      "Every message opens with what the National Weather Service, the National Hurricane Center or your local officials have issued.",
      "It never contradicts them. When they and our models differ, they win.",
      "If an evacuation order covers your area, that is the only thing the message says.",
      "It tells you what the models show for your block, in plain words, with their range.",
    ],
    neverKicker: "what it never says",
    never: ["That you are safe, or that it is all clear", "Whether to stay or leave: that is for your local officials"],
  },
  price: {
    kicker: "price",
    free: "Free",
    freeNote: "for the first year, with every SPARC Labs Field Kit report",
    after: "$79",
    afterNote: "a year after that, if you choose to keep it",
    body: "It watches the house your report is for, using the models already built for it. Nothing renews unless you choose to.",
    cta: "Get a report",
    plans: "All plans",
  },
  acorn: {
    kicker: "coming next",
    h2: "Field Station, with an Acorn in your yard.",
    b: "Acorn is our small home sensor. With one in your yard, Field Station reads rain, wind, heat and water at your own house as they happen.",
    link: "Meet Acorn",
  },
};

export const HUB_ES: HubCopy = {
  lang: "es",
  title: "Field Station, el centro de su casa",
  description:
    "Su informe SPARC Labs Field Kit es el comienzo. Field Station vigila su casa después: lluvia e inundaciones, viento, incendios forestales, calor, frío y el suelo, siempre con el aviso oficial primero. El primer año es gratis con cada informe; después, $79 al año.",
  badge: "field station · el centro de su casa",
  h1: "Su informe es el comienzo. Field Station vigila.",
  lead: [
    "Su informe es un perfil fijo de su casa: cómo corre el agua en la cuadra, qué paredes reciben el viento, cuánto se calienta el terreno, qué podría arder cerca y cómo se mueve el suelo. Field Station es lo que viene después. Vigila cada día las fuentes oficiales de cada uno de esos peligros y le dice qué ha cambiado para su casa.",
    "Cuando algo viene hacia usted, pone primero el aviso oficial y después muestra lo que dicen los modelos de su propia casa. Es información adicional, no un servicio de alertas de emergencia. Puede pasar algo por alto y puede llegar tarde, así que los avisos oficiales siempre van primero: weather.gov y sus autoridades locales. Que no reciba un mensaje nuestro no significa que no haya peligro.",
  ],
  notStarted: "Los mensajes aún no han comenzado. Su año gratis empieza el día que comiencen.",
  sceneLabel:
    "Ilustración: una maqueta de un barrio de casas adosadas blancas. Una línea de celdas de lluvia, en colores de radar sobre el suelo y los techos, avanza hacia una casa, con lluvia bajo las celdas más intensas. Abajo, las cinco etapas se encienden una tras otra: calma, vigilancia, preparación (los modelos de la casa corren con una versión más ligera, media y más fuerte de la tormenta), tormenta aquí y después, cuando la lluvia caída queda en el suelo.",
  sceneCaption: "La lluvia, una de las seis cosas que vigila Field Station. Ilustración hecha con una tormenta inventada, no un pronóstico.",
  split: {
    kicker: "dos partes",
    h2: "El informe, una vez. Field Station, cada día después.",
    report: {
      tag: "el informe",
      t: "El perfil de su casa",
      b: "Se hace una vez, antes de comprar o poco después. No cambia, así que puede volver a consultarlo.",
      items: ["Todos los peligros sobre una maqueta 3D de su cuadra", "El terreno en detalle: paredes, árboles, zonas bajas, combustible", "Una lista ordenada de mejoras, con fuentes"],
    },
    hub: {
      tag: "field station",
      t: "Su casa, vigilada",
      b: "Empieza el día que recibe su informe y sigue mientras usted quiera.",
      items: ["Primero, el aviso oficial para su zona", "Qué ha cambiado desde su informe", "Los modelos de su casa sobre lo que viene, cuando cada modelo haya pasado sus pruebas"],
    },
  },
  hazards: {
    kicker: "todos los peligros, una sola vigilancia",
    h2: "Seis cosas que vigila, dibujadas sobre su cuadra.",
    lead: "Cada panel se dibuja como su informe: una maqueta 3D de la cuadra, vista desde arriba. Primero va lo que hace desde el inicio. Lo que llega más tarde aparece como próximamente, y así sigue hasta que el modelo que lo respalda pase sus pruebas.",
    nowLabel: "Desde el inicio",
    comingLabel: "Próximamente",
    illus: "Ilustración, no un lugar real.",
    list: [
      {
        key: "rain", color: C.rain, alt: "", name: "Lluvia e inundaciones",
        watches: "Vigilancias y avisos de inundación repentina e inundación, medidores de ríos cercanos y el pronóstico de lluvia.",
        now: ["La vigilancia o el aviso oficial, palabra por palabra", "Medidores de ríos y mareas cercanos frente a sus niveles de inundación", "El modelo de inundación de su casa con la tormenta pronosticada: más ligera, media y más fuerte"],
        coming: ["La lluvia que realmente cayó, pasada por el modelo de su casa después de la tormenta"],
      },
      {
        key: "wind", color: C.wind, legend: "Líneas discontinuas: el viento, que acelera donde la calle lo encauza. Casa oscura: la suya.", img: "/hub/block-wind.svg", name: "Viento",
        alt: "Ilustración: una cuadra 3D de casas adosadas vista desde arriba, con líneas de viento que rodean los edificios y aceleran en los extremos de la calle.",
        watches: "Vigilancias y avisos de viento fuerte y de huracán, y el pronóstico de ráfagas para su zona.",
        now: ["El aviso oficial y las ráfagas pronosticadas", "Qué paredes y árboles de su casa miran hacia esa dirección, según su informe"],
        coming: ["El modelo de viento de su casa con la tormenta pronosticada, cuando pase su prueba de calle"],
      },
      {
        key: "fire", color: C.fire, legend: "Izquierda: anillos a 10 y 25 millas de la casa (alfiler negro), el incendio (naranja) y puntos de calor satelitales (rojo), flechas para el viento pronosticado. Derecha: su terreno con anillos a 5, 30 y 100 pies, y el pasto seco en su borde.", img: "/hub/area-fire.svg", img2: "/hub/lot-fire.svg", name: "Incendios forestales",
        alt: "Ilustración: un mapa 3D de colinas alrededor de un pueblo. El contorno de un incendio a un lado, con puntos de calor satelitales cerca y anillos a 10 y 25 millas de una casa.",
        alt2: "Ilustración: un terreno en 3D con tres anillos alrededor de la casa a 5, 30 y 100 pies, árboles dentro de los anillos y una cerca que toca la casa.",
        watches: "Incendios activos y puntos de calor satelitales a menos de 25 millas, avisos de bandera roja y órdenes oficiales de evacuación.",
        now: ["A qué distancia está el incendio más cercano y hacia dónde sopla el viento pronosticado", "Avisos de bandera roja y vigilancias de tiempo de incendio para su zona", "Una orden de evacuación, palabra por palabra, con el enlace de su condado, y nada más"],
        coming: ["La probabilidad de que un incendio llegue a menos de una milla de su casa en 6, 12 y 24 horas, cuando nuestro modelo de incendios pase sus pruebas"],
      },
      {
        key: "heat", color: C.heat, legend: "Sensación térmica en el terreno una tarde de calor: claro bajo los árboles, rojo intenso en el pavimento al sol.", img: "/hub/lot-heat.svg", name: "Calor",
        alt: "Ilustración: un terreno en 3D, sombreado de más fresco bajo los árboles a más caliente sobre el pavimento abierto, con la dirección del sol.",
        watches: "Advertencias y avisos de calor, y la estación meteorológica más cercana.",
        now: ["La alerta oficial de calor", "La temperatura del aire de la estación, junto al rango de sensación térmica que su informe encontró en su terreno para días así"],
        coming: ["El rango de sensación térmica de mañana en su terreno, con el modelo de calor de su casa sobre el pronóstico"],
      },
      {
        key: "cold", color: C.cold, legend: "Exposición al viento frío un día de invierno: el azul más oscuro recibe más viento; la franja clara es donde se acumula la nieve.", img: "/hub/lot-cold.svg", name: "Frío y nieve",
        alt: "Ilustración: un terreno en 3D en invierno, con el lado de la casa que recibe el viento frío marcado y nieve acumulada contra una pared.",
        watches: "Vigilancias y avisos de tormenta invernal y de frío extremo.",
        now: ["El aviso oficial y la mínima pronosticada", "Qué paredes reciben el viento frío y dónde se acumula la nieve, según su informe"],
        coming: ["Acumulaciones de nieve y viento frío con la tormenta pronosticada"],
      },
      {
        key: "ground", color: C.ground, legend: "Movimiento del suelo en diez años: el marrón más oscuro se ha asentado un poco más.", img: "/hub/block-ground.svg", name: "El suelo",
        alt: "Ilustración: una cuadra 3D vista desde arriba con el suelo sombreado según cuánto se ha movido, un poco más bajo una esquina.",
        watches: "Pasadas de radar satelital sobre su cuadra.",
        now: ["La lectura del suelo de su informe, con lo que significa"],
        coming: ["La lectura actualizada con cada nueva pasada de radar, cada seis días aproximadamente, frente a diez años de historia de la propia cuadra"],
      },
    ],
  },
  lot: {
    kicker: "en su terreno, no solo en el aeropuerto",
    h2: "La estación da un número. Su terreno tiene un rango.",
    lead: "Los partes del tiempo dan la temperatura del aire en una estación, a menudo a millas de distancia. Lo que usted siente en su patio depende del sol, la sombra, el pavimento y el viento. Field Station muestra ambas cosas, una al lado de la otra, sin mezclarlas nunca.",
    example: "Ejemplo con números inventados",
    station: "Estación más cercana",
    stationVal: "91°F",
    stationNote: "temperatura del aire, medida a la sombra",
    lotLabel: "Su terreno se siente a",
    shade: "bajo los árboles",
    sun: "en la entrada al sol",
    shadeVal: "86°F",
    sunVal: "104°F",
    lotNote: "sensación térmica (PET), del modelo de calor de su casa. No es lo mismo que la temperatura del aire.",
    never: "Dentro de la casa es otra cosa. Field Station nunca dice qué temperatura hace dentro de su casa.",
  },
  fire: {
    kicker: "incendios, paso a paso",
    h2: "Para incendios forestales, las etapas son así.",
    lead: "Cuando un incendio está cerca, a menudo no hay tiempo para un mensaje largo. Cada etapa dice una sola cosa, y cuando una orden de evacuación cubre su zona, esa orden es lo único que enviamos.",
    ladder: [
      { t: "Calma", b: "Ningún incendio a menos de 25 millas y ningún aviso de tiempo de incendio." },
      { t: "Vigilancia", b: "Un incendio o puntos de calor satelitales a menos de 25 millas, o un aviso de bandera roja para su zona." },
      { t: "Preparación", b: "Un incendio a menos de 10 millas, o a menos de 25 con el viento pronosticado soplando hacia su casa." },
      { t: "Orden vigente", b: "La orden oficial de evacuación, palabra por palabra, con el enlace de su condado. Nada más." },
      { t: "Después", b: "Se levanta la orden, o pasan tres días sin nuevos puntos de calor." },
    ],
    phone: {
      from: "Field Station",
      official: "Oficial: orden de evacuación",
      order: "[La orden del condado para su zona, palabra por palabra.]",
      link: "Abrir la página de evacuación de su condado",
      note: "Ese es el mensaje completo.",
    },
    caption: "Cómo se presenta un mensaje de orden de evacuación. Solo ilustración.",
  },
  stages: {
    kicker: "cinco etapas",
    h2: "En calma casi todo el año. Activo cuando importa.",
    list: [
      { t: "Calma", b: "Nada amenazante. Seguimos leyendo las fuentes oficiales." },
      { t: "Vigilancia", b: "Un pronóstico oficial o un incendio cercano pone a su zona en el camino. Los casos precalculados de su casa están listos." },
      { t: "Preparación", b: "Aumentan las probabilidades. Donde un modelo ha pasado sus pruebas, lo corremos para su cuadra con lo pronosticado." },
      { t: "Aquí", b: "Lo que mostraron los modelos, junto al aviso oficial. Siga a sus autoridades locales." },
      { t: "Después", b: "Comparamos lo que pasó con lo que mostraron los modelos. Sus fotos los mejoran." },
    ],
  },
  voice: {
    kicker: "cómo le habla",
    h2: "El aviso oficial va primero. Siempre.",
    tells: [
      "Cada mensaje empieza con lo que han emitido el Servicio Meteorológico Nacional, el Centro Nacional de Huracanes o sus autoridades locales.",
      "Nunca los contradice. Cuando ellos y nuestros modelos difieren, ellos ganan.",
      "Si una orden de evacuación cubre su zona, es lo único que dice el mensaje.",
      "Le dice lo que muestran los modelos para su cuadra, en palabras sencillas y con su rango.",
    ],
    neverKicker: "lo que nunca dice",
    never: ["Que usted está a salvo, o que ya pasó todo", "Si quedarse o irse: eso lo deciden sus autoridades locales"],
  },
  price: {
    kicker: "precio",
    free: "Gratis",
    freeNote: "el primer año, con cada informe SPARC Labs Field Kit",
    after: "$79",
    afterNote: "al año después, si decide mantenerlo",
    body: "Vigila la casa de su informe, con los modelos ya construidos para ella. Nada se renueva a menos que usted lo decida.",
    cta: "Pedir un informe",
    plans: "Todos los planes",
  },
  acorn: {
    kicker: "lo que viene",
    h2: "Field Station, con un Acorn en su patio.",
    b: "Acorn es nuestro pequeño sensor para el hogar. Con uno en su patio, Field Station lee la lluvia, el viento, el calor y el agua en su propia casa en el momento.",
    link: "Conozca Acorn",
  },
};
