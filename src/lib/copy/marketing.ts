// Marketing words, in one place.
//
// Layout lives in the components; the words a visitor reads on the marketing
// pages live here, so the copy can be rewritten without touching layout.
// Owner: the writer (project thread "Write website copy with honest voice").
// First draft by the branding thread, 22 Nov 2026, to the brief in
// docs/design/brand-and-conversion.md. Writer pass the same day, to
// docs/copy/VOICE.md (PR 37): limit first, then the flex.
//
// Rules every line here keeps (climate-home-inspection
// docs/validation/VALIDATION-STATUS.md s.3.1, and docs/design/map-first-brief.md s.7):
//   - never "predict", "accurate", "validated" (of a result), "safe", "risk score" (ours),
//     "will flood", "likely", a dollar figure, a premium, a loss, or a hot-day count;
//   - free readings describe the area, never the house;
//   - model results are "exploratory" until a measurement of the same thing agrees;
//   - no pressure devices: no countdowns, no "only n left", no fake viewers, no fake reviews.
// A line that needs a number gets it from data at render time, never typed here.

export const HERO = {
  kicker: "how it works",
  title: "Your inspector checks the house. Who checks the block?",
  lead:
    "Water, heat, shifting ground and wind don't stop at the property line. Look up what public agencies " +
    "have on record about any US block, free. Then, if you want it, get our models' read on one house.",
  searchHelp: "Free. No account. We use the address to find the block, then we drop it.",
  check: { lead: "Buying or own a home?", link: "Check if we can make a report for it, free" },
  // The second action beside the search (outside review, 10 Dec 2026): what the paid part looks like, one click away.
  sample: "See a sample Field Kit",
  // Shown when the price is public (priceShown()); the price and days come from the catalog (src/app/page.tsx).
  offer: (price: string, days: number) =>
    `The SPARC Labs Field Kit is ${price} for a home, ready within ${days} working days. You pay when it is ready, and it is refunded if materially wrong.`,
  invite: "By invitation while we open.",
};

/** Questions the free record answers. Each is a register we read, named by its publisher. */
export const REMEMBERS = {
  kicker: "what your block remembers",
  title: "Every block has a past. Most people never get to read it.",
  lead:
    "It's all public. It's just scattered across agency websites that were never built for someone buying a house. " +
    "We put it on one page, the way it always should have been.",
  items: [
    { q: "Is it in a FEMA flood zone?", src: "FEMA · National Flood Hazard Layer", hazard: "flood" },
    { q: "Have people nearby made flood insurance claims?", src: "FEMA · OpenFEMA claims, by census tract", hazard: "flood" },
    { q: "How many federal disasters has the county been through?", src: "FEMA · disaster declarations", hazard: "storm" },
    { q: "Which hurricanes and tropical storms passed close?", src: "NOAA · HURDAT2 storm tracks", hazard: "wind" },
    { q: "Is the ground higher or lower than the streets around it?", src: "USGS · 3D Elevation Program", hazard: "flood" },
    { q: "How far is the nearest mapped fault or landslide?", src: "USGS · faults and landslide inventory", hazard: "ground" },
    { q: "How much of the block is trees, and how much is pavement?", src: "USGS and partners · NLCD 2021", hazard: "heat" },
    { q: "How does FEMA rate the tract across eighteen hazards?", src: "FEMA · National Risk Index", hazard: "storm" },
  ],
} as const;

/** The core limit of the paid report, said once, beside the claim and before
 *  purchase: on the sales pages, on the order page above the button, and on
 *  page one of the report (legal pack, second pass, Q11: FTC guidance puts a
 *  needed limit "as close as possible to the claim", not only in the Terms or
 *  back pages). Wording from legal/07-checkout-wording-and-notices.md; keep it
 *  in the same type as the claims, never as small print. */
export const MODEL_LIMIT =
  "This report is made by our models from public data. Nobody visits the house, and no result was measured at this house unless the page says so. " +
  "It is an environmental screening: not a home inspection, an engineering or geology opinion, a survey, an appraisal or a design.";

export const TWO_QUESTIONS = {
  kicker: "free, and paid",
  title: "Two different questions. So the free part never has to hold back.",
  free: {
    name: "The block record",
    tag: "free · no account · any US address",
    question: "What's on public record around here?",
    points: [
      "Every public record we can read, in full. Nothing blurred, nothing behind a sign-up.",
      "Plain-English cards with the source and date on each one.",
      "Questions to take to the seller, the inspector and the insurer.",
      "Save places and compare up to four, kept in your own browser.",
    ],
    cta: "Look up a block",
  },
  paid: {
    name: "The SPARC Labs Field Kit",
    tag: "paid · one house",
    question: "What do our models say about this house?",
    points: [
      "Our flood, heat, ground movement and wind models, run for the neighborhood with your house in the middle.",
      "Findings first, each with its range and a label for how much evidence stands behind it, printed at full size.",
      "What to check at the house, and the limits of every finding, one click away.",
    ],
    limit: MODEL_LIMIT,
    cta: "See a sample report",
  },
};

// Kyle, 23 November 2026 (a reviewer's note he passed on): say plainly that
// the house report simulates physical processes rather than looking up a
// zone, and give people a reason to come back after they buy. Each line below
// is held to what the engine does today (src/lib/engines.ts and each repo's
// README); ground movement is measured by satellite, so it is not called a
// simulation.
export const SIMULATE = {
  kicker: "a lookup, or a simulation",
  title: "A hazard map tells you the zone. We run the physics.",
  lead:
    "We don't just look up whether a house sits in a hazard zone. We simulate how water, heat and wind behave across the streets around it, then read what that means at the house. Where a satellite measures something directly, we say measured, not modeled.",
  lookup: {
    name: "A lookup gives you",
    points: ["One label for a large area, drawn for insurance", "Nothing about which side of the house gets wet", "The same answer for every house on the block"],
  },
  simulation: {
    name: "A simulation gives you",
    points: [
      "Where water runs and stands, meter by meter, storm by storm",
      "How warm the street air stays at night, in sun and in shade",
      "A different answer for houses a few doors apart, when the ground or the buildings differ",
    ],
  },
  items: [
    {
      n: "flood · simulated",
      t: "Rain on a 3 ft (1 m) model of the ground",
      b: "Rain falls on the lidar ground, buildings and curbs. Water runs downhill, pools and drains into the pipes, minute by minute, in design storms and a past storm.",
    },
    {
      n: "heat · simulated",
      t: "The street's energy balance, hour by hour",
      b: "Sun, shade, pavement, trees and wind set the street air temperature through a hot spell, held to the nearest weather station each hour. Outdoor comfort in sun and in shade comes from the same run.",
    },
    {
      n: "wind · simulated",
      t: "Storm gusts, then the buildings",
      b: "A storm's gusts are carried in from decades of airport records through the land cover upwind, then wind between the buildings is worked out on a 3D model of the block.",
    },
    {
      n: "ground · measured",
      t: "Read from satellite radar",
      b: "Not a simulation. NASA's radar measures how the ground moves, pass after pass. We read it for the block against the ground around it.",
    },
  ],
  more: "How each model works, and what it will never say",
};

export const AFTER = {
  kicker: "after you move in",
  title: "Then see what a project would change, before you spend on it.",
  lead:
    "The block record helps you find a house. The Field Kit helps you decide on one. After you buy, the same models can show what a project around the house would change, before you spend on it.",
  items: [
    {
      n: "in the report",
      t: "A what-if page for flood",
      b: "Draw a French drain or a rain garden on your lot, and see the modeled water at your walls change. It is trained on your own house, and offered only where its own check against the full model passes there.",
    },
    {
      n: "for 12 months",
      t: "Updates when something changes",
      b: "When a finding changes or a hazard is added for your place, you get the new version. Corrections are free for as long as we exist.",
    },
    {
      n: "coming",
      t: "Trees, cool roofs, lighter paving",
      b: "Our heat model already runs these as projects. They join the report once their results can be shown with their limits, as a change across the neighborhood, never a promise about one street.",
    },
  ],
  note: "Every what-if result is modeled, not measured, and says so beside the number. It is a way to compare options, not a design or a guarantee.",
};

export const STEPS = {
  kicker: "three steps",
  title: "From an address to something you can act on.",
  items: [
    { n: "01", t: "Type an address", b: "Any address in the US. We find the block and forget the house number." },
    { n: "02", t: "Read the record", b: "Flood, heat, ground and wind, as the agencies publish them, each with where it came from." },
    { n: "03", t: "Ask the models, if you want", b: "The Field Kit runs our own models around one property. Read the sample before you decide." },
  ],
};

export const RECEIPTS = {
  kicker: "our receipts",
  title: "We grade our own homework. In public.",
  lead:
    "A model is only as good as what it's been checked against. Here's where each of ours stands today, " +
    "including the parts that haven't passed yet. We'd rather you hear it from us.",
  // No longer rendered on /how-it-works (24 Nov 2026); the full record is on /how-we-test.
  short:
    "Every model is checked against answers we already know, and every result is published, " +
    "including the parts that haven't passed yet. We'd rather you hear it from us.",
};

// Reworked 30 Nov 2026 (Kyle: the "fine print in big print / things we will
// never tell you" block was good but read oddly). Same promises, said as what
// a buyer can count on rather than a list of refusals; the rules behind them
// (no "safe", no dollar losses, no score of ours, evidence labelled, the
// address kept) are unchanged.
export const NEVER = {
  kicker: "what you can count on",
  title: "Straight answers. No scare tactics.",
  items: [
    { t: "What the models showed, not reassurance.", b: "We show what happened in the storms and heat we ran. We never call a house safe: nobody honestly can." },
    { t: "Real findings, not scare numbers.", b: "No guessed losses or premiums, and no risk score of our own painted red. FEMA's ratings stay labeled as FEMA's." },
    { t: "The evidence, beside every finding.", b: "Each result says how much stands behind it, and how every model is tested is public." },
    { t: "Your address stays yours.", b: "Links carry the block, never the house, and we never sell what you tell us." },
  ],
};

/** Words the landing page's layout prints outside the blocks above. */
export const LANDING_UI = {
  sources: "Every source, with its date",
  pricing: "Pricing",
  map: "Or explore the map",
};

export const CLOSER = {
  title: "Go on. Look up the place you've been wondering about.",
  lead: "Your street, the house you're about to offer on, the place you grew up. No account, no card, no catch.",
  cta: "Look up an address",
};

/** The one line at the end of each free hazard section on a place page:
 *  what the record cannot say, and that the report models it
 *  (docs/design/map-first-brief.md s.7 rule 3). */
export const OPEN_QUESTION: Record<"flood" | "heat" | "ground" | "wind", string> = {
  flood: "The flood map shows the zone. It can't say where water goes around this house in a hard storm. The Field Kit models that, with its range.",
  heat: "Land cover shows trees and pavement. It can't say how warm the street air stays here on a summer night. The Field Kit models that, with its range.",
  ground: "Fault and landslide maps show what's nearby. They can't say whether the ground under this block moves differently from the ground around it. The Field Kit reads that from satellite radar, with its range.",
  wind: "FEMA counts storms for the whole tract. It can't say how wind moves between these buildings. The Field Kit models that, with its range.",
};

/** The record meter at the top of a place page (endowed progress, honestly counted). */
export const METER = {
  label: "this block's record",
  read: (n: number, of: number) => `${n} of ${of} public records answered`,
  open: (n: number) => `${n} questions only a model can answer`,
  openLink: "What the report adds",
};

// ---------------------------------------------------------------------------
// The home page, rethought for clarity (10 Dec 2026; Kyle: "the landing page just feels like it's not broken up
// well, and it just feels like a lot of info to try and digest ... no fear mongering, but we're also realistic
// about changes that are coming"). One idea per screen, in this order: the question (hero), what is free right
// now, one real block shown through four layers, the four steps and what each costs, what you can count on, one
// action. The longer explanation (a lookup against a simulation, each engine in a line, what happens after you
// move in) moved to its own page, /how-it-works. Same rules as the top of this file.
export const HOME = {
  hero: {
    lead:
      "Rain, heat, wind and the ground itself don't stop at the property line. Look up any US block's public record, free. " +
      "Then, if you want, have our models take a closer look at one home.",
  },
  free: {
    kicker: "free, right now",
    title: "Every block has a past. Read yours in a minute.",
    lead: "Eight questions, answered from public records that were never built for someone choosing a home. All of it, on one page, with the source on every line.",
    cta: "Look up a block",
    sources: "Every source, with its date",
  },
  explore: {
    kicker: "one real block · four layers",
    title: "A map gives a block one label. Here is what a block actually does.",
    lead: "A real block in Philadelphia, run through our models the way a Field Kit is made. Pick a layer.",
    record: "The public record",
    ours: "What you are looking at",
    answer: "The answer for this home",
    // What the free record holds for each layer, said generally (never a claim about this block).
    layers: {
      street: { tab: "Flood", tag: "simulated", record: "A flood map gives a block its zone.", view: "Where water collects in a 100-year, 24-hour rainstorm, at its deepest moment." },
      surface: { tab: "Heat", tag: "simulated", record: "Land cover maps show the trees and the pavement.", view: "How hot it feels outdoors at 3 pm on the hottest day of July 2025: sun, shade, wind and humidity together." },
      ground: { tab: "Ground", tag: "measured", record: "Fault and landslide maps show what is nearby.", view: "Ten years of satellite radar, read for this block against the ground around it." },
      air: { tab: "Wind", tag: "simulated", record: "FEMA counts storms for the whole tract.", view: "Wind at head height between the buildings, in the storm of 30 October 2012 (Sandy)." },
    },
    walk: "Walk through this block in 3D",
    sample: "Read the sample report",
    note: "Sample A. The address is withheld and no house is marked.",
  },
  path: {
    kicker: "start free · go as deep as you like",
    title: "Four steps. Stop at any one.",
    lead: "Each step is useful on its own. Nothing is held back to push you to the next.",
  },
  count: {
    kicker: "what you can count on",
    title: "Storms and summers are changing. Straight answers help more than scary ones.",
    lead: "Many blocks were built for milder weather than they get now. That is a reason to know your ground, not a reason to panic. Most of what we find is ordinary, and much of it can be worked with.",
  },
  more: "The longer version: how it works",
};

/** The four steps, used on the home page and as the same closing strip on every main page. */
export type JourneyKey = "lookup" | "kit" | "station" | "whatif";
export const JOURNEY: readonly { key: JourneyKey; n: string; name: string; href: string; line: string; cta: string }[] = [
  { key: "lookup", n: "01", name: "Look up a block", href: "/map", line: "Every public record for any US block on one page: flood zone, claims, storms, ground and tree cover. No account.", cta: "Look up a home" },
  { key: "kit", n: "02", name: "The Field Kit", href: "/field-kit", line: "Six hazards worked out for one home: flood, heat, ground, wind, wildfire, and cold and snow. Findings first, with ranges and maps.", cta: "See the Field Kit" },
  { key: "station", n: "03", name: "Field Station", href: "/field-station", line: "Your home's dashboard after the report, hurricanes included: the official word first, what changed, and one thing worth doing.", cta: "See Field Station" },
  { key: "whatif", n: "04", name: "What If", href: "/what-if", line: "Sketch a rain garden, a tree or a new shed on the lot, and see what the models say would change.", cta: "Try What If" },
];
