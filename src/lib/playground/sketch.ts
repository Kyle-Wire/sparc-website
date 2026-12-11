/**
 * Sketching projects on the house (Kyle, 30 Nov 2026): a buyer draws a French
 * drain, a rain garden, a tree, a fence or a cool roof on the plan of their
 * lot, rather than ticking a box. Each kind carries typical numbers with the
 * source they come from, so a rough sketch still turns into a model input
 * that makes sense. A DIY buyer can open "Change the numbers" and enter their
 * own build; the limits keep each number inside what the models can take.
 *
 * Geometry is in metres on the plan: x to the right (east on a buyer's plan),
 * y downwards (south). A buyer's plan is their house's own flood-model grid
 * (1 m cells, from the emulator export), so the runner can put the sketch back
 * on the ground exactly. The demo plan is a drawing, not a real lot.
 *
 * `toModels` turns a sketch into each engine's own input:
 *  - FloodSim: design features (`bioretention` with FloodSim's property names,
 *    src/design.js DEFAULTS), in grid cells.
 *  - HeatSim: `trees` and `cool_roofs` interventions (src/heatsim/scenarios.py).
 *  - WindSim: proposed solids with `height_m` (windsim/scenario.py).
 * A number a model can't take yet is still recorded, and the runner says so.
 */

export type Pt = [number, number];
/** roof: tap the roof; ring: the strip around the house; none: nothing to draw. */
export type Shape = "line" | "area" | "point" | "roof" | "ring" | "none";

/** Shapes that apply to the house itself: one of each, nothing to draw. */
export const ON_HOUSE: Shape[] = ["roof", "ring", "none"];

export interface Source {
  text: string;
  url: string;
}

/** How a number is shown and entered. Stored values are metric (m, fraction, mm/hr). */
export type Show = "ftin" | "in" | "ft" | "pct" | "inhr" | "gal" | "ratio" | "choice";

export interface Field {
  key: string;
  label: string;
  show: Show;
  def: number | string;
  min?: number;
  max?: number;
  choices?: { value: string; label: string }[];
  help: string;
  /** Where the default comes from, in a few words (the kind's sources list has the links). */
  from: string;
}

export interface Kind {
  id: string;
  name: string;
  /** What to do on the plan, in a few words. */
  how: string;
  shape: Shape;
  colour: string;
  fields: Field[];
  sources: Source[];
}

export interface Item {
  id: string;
  kind: string;
  pts: Pt[];
  vals: Record<string, number | string>;
}

export type Frame = { kind: "floodsim-grid"; i0: number; j0: number; cell: number } | { kind: "demo" };

export interface Plan {
  /** Width and height in cells. */
  w: number;
  h: number;
  /** Metres per cell. */
  cell: number;
  /** Cell indices (j * w + i) of the house, the lot, and neighbours drawn for context. */
  house: number[];
  lot: number[];
  context?: number[];
  /** Paved cells on the lot (drive, patio): they shed rain like the roof. */
  paving?: number[];
  /** Roof height in metres, where known (the sample house). */
  roofH?: number;
  /** Latitude, for the sun's path (the sample house is in Philadelphia). */
  lat?: number;
  frame: Frame;
  /**
   * A real patch of ground (the What If page's sample): height of the ground in
   * each cell, metres above the patch's lowest cell, from the lidar survey.
   */
  z?: number[];
  /** Building height above the ground in each cell, metres (0: open ground). With `z`. */
  tall?: number[];
  /** Street and sidewalk cells. With `z`. */
  street?: number[];
  /** Share of each mapped roof's rain that lands on the ground (the rest goes to the sewer by downspout). With `z`. */
  roofToGround?: number;
  /** The full models' own results on the patch, to draw as the patch is and to check the page's quick models against. */
  full?: {
    /** FloodSim's peak depth, cm, per cell, for the 10-, 100- and 500-year 1-hour storms. */
    flood: number[][];
    /** HeatSim's PET, °C per cell, at 11:00, 15:00 and 19:00 (255: none). */
    pet: number[][];
    /** WindSim's class per cell (0-4 in the report's wind classes, 255: none), and where that wind came from. */
    wind: number[];
    windFrom: number;
  };
  /** Building outlines for drawing: plan metres, height, and the ground under the lowest corner. With `z`. */
  blds?: { r: Pt[]; ht: number; z0: number }[];
  /** The ground's picture (relief and tree canopy), a URL. With `z`. */
  baseImg?: string;
  /** A word for the bottom edge, when known ("Street"). */
  bottom?: string;
  top?: string;
}

export interface Sketch {
  kind: "sparc-sketch";
  version: 1;
  frame: Frame;
  items: Item[];
}

const M_PER_IN = 0.0254;
const M_PER_FT = 0.3048;
/** One US gallon is 231 cubic inches. */
export const M3_PER_GAL = 231 * 0.0254 ** 3;

export const FIELD_UNIT: Record<Show, string> = {
  ftin: "ft",
  in: "in",
  ft: "ft",
  pct: "%",
  inhr: "in/hr",
  gal: "gal",
  ratio: "",
  choice: "",
};

/** Stored value -> the number a homeowner types. */
export function toShown(f: Field, v: number): number {
  switch (f.show) {
    case "ftin":
    case "ft":
      return v / M_PER_FT;
    case "in":
      return v / M_PER_IN;
    case "pct":
      return v * 100;
    case "inhr":
      return v / 25.4;
    case "gal":
      return v / M3_PER_GAL;
    default:
      return v;
  }
}

/** The number a homeowner typed -> stored value. */
export function fromShown(f: Field, n: number): number {
  switch (f.show) {
    case "ftin":
    case "ft":
      return n * M_PER_FT;
    case "in":
      return n * M_PER_IN;
    case "pct":
      return n / 100;
    case "inhr":
      return n * 25.4;
    case "gal":
      return n * M3_PER_GAL;
    default:
      return n;
  }
}

/** 0.457 -> "1 ft 6 in"; 0.15 -> "6 in". */
export function feetInches(m: number): string {
  const totalIn = Math.round(m / M_PER_IN);
  const ft = Math.floor(totalIn / 12),
    inch = totalIn % 12;
  return ft ? (inch ? `${ft} ft ${inch} in` : `${ft} ft`) : `${inch} in`;
}

export function showValue(f: Field, v: number | string): string {
  if (f.show === "choice") return f.choices?.find((c) => c.value === v)?.label ?? String(v);
  const n = Number(v);
  switch (f.show) {
    case "ftin":
      return feetInches(n);
    case "in":
      return `${+(n / M_PER_IN).toFixed(1)} in`;
    case "ft":
      return `${Math.round(n / M_PER_FT)} ft`;
    case "pct":
      return `${Math.round(n * 100)}%`;
    case "inhr":
      return `${+(n / 25.4).toFixed(1)} in/hr`;
    case "gal":
      return `${Math.round(n / M3_PER_GAL)} gal`;
    default:
      return String(+n.toFixed(2));
  }
}

// Sources, opened 30 Nov 2026. Each default below names the one it comes from.
const S = {
  toh: {
    text: "This Old House, French drain installation",
    url: "https://www.thisoldhouse.com/plumbing/french-drain-installation",
  },
  lsu: {
    text: "LSU AgCenter, Installing and maintaining a French drain",
    url: "https://www.lsuagcenter.com/articles/page1684941508413",
  },
  pwd: {
    text: "Philadelphia Water, Stormwater manual 4.4: stone porosity 0.40",
    url: "https://water.phila.gov/development/stormwater-plan-review/manual/chapter-4/4-4-subsurface-infiltration/",
  },
  udel: {
    text: "University of Delaware Extension, Rain garden",
    url: "https://udel.edu/academics/colleges/canr/cooperative-extension/fact-sheets/rain-garden",
  },
  unl: {
    text: "University of Nebraska Extension, How windbreaks work (EC1763)",
    url: "https://extensionpubs.unl.edu/publication/ec1763/2006/pdf/view/ec1763-2006.pdf",
  },
  epaTrench: {
    text: "US EPA, Stormwater BMP fact sheet: infiltration trench",
    url: "https://epa.gov/system/files/documents/2021-11/bmp-infiltration-trench.pdf",
  },
  umd: {
    text: "University of Maryland Extension, Rain gardens (Rainscaping)",
    url: "https://extension.umd.edu/sites/extension.umd.edu/files/2021-03/FC-MGPub%20Rain%20Gardens%20Sizing%20Rainscaping.pdf",
  },
  vt: {
    text: "Virginia Cooperative Extension, Rain gardens (SPES-13)",
    url: "https://pubs.ext.vt.edu/SPES/SPES-13/SPES-13.html",
  },
  crrc: {
    text: "Cool Roof Rating Council, ENERGY STAR roof program alternative (2025)",
    url: "https://coolroofs.org/documents/CRRC_Energy-Star-Roof-Program-Alternative_Jan2025_PRINT.pdf",
  },
  usuTree: {
    text: "Utah State University Extension, Tree characteristics",
    url: "https://extension.usu.edu/treebrowser/tree-characteristics.php",
  },
  ufWind: {
    text: "University of Florida IFAS, Windbreaks (FR289)",
    url: "https://ask.ifas.ufl.edu/publication/FR289",
  },
  nfs: {
    text: "Nebraska Forest Service, How windbreaks work",
    url: "https://nfs.unl.edu/how-windbreaks-work",
  },
  osu: {
    text: "Oregon State University Extension, The home ignition zone (EM 9247)",
    url: "https://extension.oregonstate.edu/catalog/pub/em-9247-home-ignition-zone-protecting-your-property-wildfire",
  },
  ibhs: {
    text: "IBHS and NFPA Firewise, Immediate (noncombustible) zone",
    url: "https://tfsweb.tamu.edu/wp-content/uploads/2025/01/FirewiseFactSheetsImmediateNoncombustible-Zone_wLogo.pdf",
  },
  lbnl: {
    text: "Lawrence Berkeley National Laboratory, Cool roofs",
    url: "https://heatisland.lbl.gov/node/22",
  },
  pwdHome: {
    text: "Philadelphia Water, Homeowner's guide to stormwater management",
    url: "https://water.phila.gov/pool/files/homeowners-stormwater-handbook.pdf",
  },
  floodsimDesign: {
    text: "FloodSim's site design tools: building presets, paving, swales and grading",
    url: "https://sparclabs.co/how-we-test",
  },
  irc: {
    text: "International Residential Code R401.3, Drainage (as adopted in the California Residential Code)",
    url: "https://gocodebook.com/us/california/california-residential-code/foundations/general-requirements/site-drainage-and-grading-near-foundations",
  },
  czmSwale: {
    text: "Massachusetts Office of Coastal Zone Management, Stormwater solutions for homeowners: vegetated swales",
    url: "https://www.mass.gov/doc/stormwater-solutions-for-homeowners-fact-sheet-vegetated-swales/download",
  },
  epaSwale: {
    text: "US EPA, Stormwater best management practice: grassed swales",
    url: "https://www.epa.gov/system/files/documents/2021-11/bmp-grassed-swales.pdf",
  },
  fema511: {
    text: "FEMA 511, Reducing Damage from Localized Flooding, chapter 10: barriers and yard improvements",
    url: "https://www.fema.gov/pdf/fima/FEMA511-11-Chapter10.pdf",
  },
  floodsim: {
    text: "FloodSim's rain garden defaults and our what-if study's French drain",
    url: "https://sparclabs.co/how-we-test",
  },
} satisfies Record<string, Source>;

export const KINDS: Kind[] = [
  {
    id: "french_drain",
    name: "French drain",
    how: "Tap along where the trench runs, then Done.",
    shape: "line",
    colour: "#2f6f9f",
    fields: [
      {
        key: "depth",
        label: "Trench depth (gravel)",
        show: "ftin",
        def: 0.4572,
        min: 0.1524,
        max: 1.2192,
        help: "How deep the stone goes below the ground.",
        from: "LSU AgCenter: 18 to 24 in deep",
      },
      {
        key: "width",
        label: "Trench width",
        show: "in",
        def: 0.3048,
        min: 0.1016,
        max: 0.6096,
        help: "Across the trench.",
        from: "LSU AgCenter: 12 to 18 in wide",
      },
      {
        key: "porosity",
        label: "Open space in the stone",
        show: "pct",
        def: 0.4,
        min: 0.3,
        max: 0.45,
        help: "Washed stone of one size holds about 40% water by volume; mixed or dirty stone holds less.",
        from: "Philadelphia Water: stone 0.40",
      },
      {
        key: "outlet",
        label: "Where the pipe goes",
        show: "choice",
        def: "sewer",
        choices: [
          { value: "sewer", label: "Tied to the sewer or a storm drain" },
          { value: "daylight", label: "Out to the street or a lower spot" },
          { value: "none", label: "No pipe: it only soaks in" },
        ],
        help: "A drain with no way out fills up and stops helping.",
        from: "This Old House and LSU AgCenter: a perforated pipe, typically 4 in",
      },
    ],
    sources: [S.lsu, S.toh, S.pwd, S.floodsim],
  },
  {
    id: "rain_garden",
    name: "Rain garden",
    how: "Tap around its edge, then Done.",
    shape: "area",
    colour: "#3f7d3a",
    fields: [
      {
        key: "ponding",
        label: "Bowl depth (water it holds on top)",
        show: "in",
        def: 0.1524,
        min: 0.05,
        max: 0.3,
        help: "How far the planted bowl sits below the ground around it.",
        from: "Virginia Extension: 6 to 8 in; Maryland Extension: 6 in or less",
      },
      {
        key: "media",
        label: "Garden soil depth",
        show: "ftin",
        def: 0.6096,
        min: 0.15,
        max: 1.0,
        help: "The loose, sandy soil mix under the plants.",
        from: "FloodSim's rain garden default (2 ft)",
      },
      {
        key: "porosity",
        label: "Open space in the soil",
        show: "pct",
        def: 0.35,
        min: 0.2,
        max: 0.45,
        help: "Share of the soil mix that can hold water.",
        from: "FloodSim's rain garden default (35%)",
      },
      {
        key: "mediaRate",
        label: "How fast the soil drinks",
        show: "inhr",
        def: 50,
        min: 12.7,
        max: 203,
        help: "A sandy mix takes about 2 in an hour. Test yours by filling a hole with water and timing it.",
        from: "FloodSim's default; US EPA: soils for infiltration take 0.5 to 3 in an hour",
      },
    ],
    sources: [S.vt, S.umd, S.udel, S.epaTrench, S.floodsim],
  },
  {
    id: "shade_tree",
    name: "Shade tree",
    how: "Tap where the trunk goes.",
    shape: "point",
    colour: "#4e7a2a",
    fields: [
      {
        key: "spread",
        label: "Width of the crown when grown",
        show: "ft",
        def: 9.144,
        min: 2.4,
        max: 18.3,
        help: "How wide the leaves spread, side to side.",
        from: "Our pick for a medium tree",
      },
      {
        key: "height",
        label: "Height when grown",
        show: "ft",
        def: 10.67,
        min: 3,
        max: 24.4,
        help: "A medium tree.",
        from: "Utah State Extension: medium trees grow 20 to 40 ft",
      },
      {
        key: "leaves",
        label: "Leaves",
        show: "choice",
        def: "deciduous",
        choices: [
          { value: "deciduous", label: "Drops its leaves in fall" },
          { value: "evergreen", label: "Evergreen" },
        ],
        help: "A tree that drops its leaves lets winter sun through.",
        from: "Our pick",
      },
    ],
    sources: [S.usuTree],
  },
  {
    id: "windbreak",
    name: "Fence or hedge",
    how: "Tap along where it runs, then Done.",
    shape: "line",
    colour: "#7a5a3a",
    fields: [
      {
        key: "height",
        label: "Height",
        show: "ft",
        def: 1.829,
        min: 0.9,
        max: 2.44,
        help: "Check your town's limit before you build.",
        from: "Our pick: a common back-yard fence",
      },
      {
        key: "type",
        label: "Type",
        show: "choice",
        def: "solid",
        choices: [
          { value: "solid", label: "Solid fence" },
          { value: "hedge", label: "Dense hedge or slatted fence" },
        ],
        help: "A barrier with some gaps shelters a longer stretch behind it than a solid one, which makes eddies.",
        from: "UF and Nebraska Extension: 40 to 60% open shelters the most ground",
      },
    ],
    sources: [S.nfs, S.ufWind, S.unl],
  },
  {
    id: "cool_roof",
    name: "Cool roof",
    how: "Tap your roof.",
    shape: "roof",
    colour: "#b0892b",
    fields: [
      {
        key: "reflectance",
        label: "Sunlight it reflects, after weathering",
        show: "pct",
        def: 0.5,
        min: 0.15,
        max: 0.9,
        help: "A rated flat cool roof starts at 65% or more and still reflects at least 50% after three years outside.",
        from: "Cool Roof Rating Council: low-slope, 0.50 after three years",
      },
    ],
    sources: [S.crrc],
  },
  {
    id: "rain_barrel",
    name: "Rain barrel",
    how: "Tap the downspout it sits under.",
    shape: "point",
    colour: "#3b7fb5",
    fields: [
      {
        key: "gallons",
        label: "How much it holds",
        show: "gal",
        def: 0.2423,
        min: 0.1514,
        max: 1.893,
        help: "One barrel, or several linked together.",
        from: "Philadelphia Water: 3.5 barrels hold 225 gallons, about 64 each",
      },
      {
        key: "share",
        label: "Share of the roof that drains to this downspout",
        show: "pct",
        def: 0.25,
        min: 0.05,
        max: 1,
        help: "A house with four downspouts sends about a quarter of the roof to each.",
        from: "Our pick: one of four downspouts",
      },
    ],
    sources: [S.pwdHome],
  },
  {
    id: "clear_zone",
    name: "Stone strip, 0–5 ft",
    how: "Tap the house: a strip of gravel or stone 5 ft wide all around it.",
    shape: "ring",
    colour: "#8a8577",
    fields: [],
    sources: [S.osu, S.ibhs],
  },
  {
    id: "building",
    name: "New building or addition",
    how: "Tap the corners of its outline, then Done.",
    shape: "area",
    colour: "#9a948a",
    fields: [
      {
        key: "type",
        label: "What it is",
        show: "choice",
        def: "sfr",
        choices: [
          { value: "sfr", label: "Addition or new house, two storeys (25 ft)" },
          { value: "shed", label: "Shed or garage, one storey (10 ft)" },
        ],
        help: "On your own house the full flood model sets it on a pad 6 in above the highest ground at its walls and slopes the ground away from it.",
        from: "FloodSim's building presets: single-family 25 ft (7.5 m), shed 10 ft (3 m)",
      },
    ],
    sources: [S.floodsimDesign],
  },
  {
    id: "paving",
    name: "New paving",
    how: "Tap the corners of the patio or drive, then Done.",
    shape: "area",
    colour: "#8f8a80",
    fields: [],
    sources: [S.floodsimDesign],
  },
  {
    id: "swale",
    name: "Grassed swale",
    how: "Tap along where it runs, downhill, then Done.",
    shape: "line",
    colour: "#4f8a5b",
    fields: [
      {
        key: "depth",
        label: "Depth",
        show: "in",
        def: 0.4572,
        min: 0.2286,
        max: 0.6096,
        help: "About 18 in deep holds 12 in of water with room to spare.",
        from: "Massachusetts CZM: about 18 in deep for 12 in of water",
      },
      {
        key: "bottomW",
        label: "Width at the bottom",
        show: "ft",
        def: 0.6096,
        min: 0.6096,
        max: 3.048,
        help: "Two to ten feet across the base, with gentle sides.",
        from: "Massachusetts CZM: 2 to 10 ft wide at the base",
      },
    ],
    sources: [S.czmSwale, S.epaSwale],
  },
  {
    id: "regrade",
    name: "Slope the ground away",
    how: "Tap the house: the ground falls away from every wall for 10 ft.",
    shape: "ring",
    colour: "#a08b5f",
    fields: [
      {
        key: "fall",
        label: "Drop over the first 10 ft",
        show: "in",
        def: 0.1524,
        min: 0.1524,
        max: 0.3048,
        help: "Building code asks for at least 6 in in the first 10 ft from the foundation.",
        from: "IRC R401.3: at least 6 in within the first 10 ft",
      },
    ],
    sources: [S.irc],
  },
  {
    id: "berm",
    name: "Low wall or berm",
    how: "Tap along where it runs, then Done.",
    shape: "line",
    colour: "#8c6d4f",
    fields: [
      {
        key: "height",
        label: "Height",
        show: "in",
        def: 0.3048,
        min: 0.1016,
        max: 0.9144,
        help: "A low garden wall or a packed-earth ridge that water has to go around. What it turns away goes somewhere else, and the rain that falls behind it needs a way out.",
        from: "Our pick: 1 ft. FEMA 511: local floodwalls and levees are generally kept under 6 ft",
      },
    ],
    sources: [S.fema511],
  },
  {
    id: "shade_sail",
    name: "Shade sail or pergola",
    how: "Tap the corners of the cover, then Done.",
    shape: "area",
    colour: "#b98a3c",
    fields: [
      {
        key: "height",
        label: "Height of the cover",
        show: "ft",
        def: 2.7432,
        min: 2.1336,
        max: 4.2672,
        help: "How high the cloth or slats sit above the ground.",
        from: "Our pick: 9 ft",
      },
    ],
    sources: [],
  },
  {
    id: "backwater_valve",
    name: "Backwater valve",
    how: "Nothing to draw: it goes on the sewer line inside.",
    shape: "none",
    colour: "#555",
    fields: [],
    sources: [],
  },
];

export const KIND: Record<string, Kind> = Object.fromEntries(KINDS.map((k) => [k.id, k]));

export function defaults(kind: string): Record<string, number | string> {
  return Object.fromEntries((KIND[kind]?.fields ?? []).map((f) => [f.key, f.def]));
}

/** A value outside its field's limits is pulled back in; a wrong type falls back to the default. */
export function clampVal(f: Field, v: unknown): number | string {
  if (f.show === "choice") return typeof v === "string" && f.choices?.some((c) => c.value === v) ? v : f.def;
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return f.def;
  return Math.min(f.max ?? n, Math.max(f.min ?? n, n));
}

export function isCustom(item: Item): boolean {
  return (KIND[item.kind]?.fields ?? []).some((f) => item.vals[f.key] !== undefined && item.vals[f.key] !== f.def);
}

// ---------------------------------------------------------------- geometry

export function length(pts: Pt[]): number {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return L;
}

export function area(pts: Pt[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i],
      [x2, y2] = pts[(i + 1) % pts.length];
    a += x1 * y2 - x2 * y1;
  }
  return Math.abs(a) / 2;
}

const SQFT = M_PER_FT * M_PER_FT;

/** One line a homeowner reads under the item: its size and its main numbers. */
export function describe(item: Item, plan: Plan | null): string {
  const k = KIND[item.kind];
  const v = { ...defaults(item.kind), ...item.vals };
  const f = (key: string) => {
    const fd = k.fields.find((x) => x.key === key)!;
    return showValue(fd, v[key]);
  };
  switch (item.kind) {
    case "french_drain":
      return `${Math.round(length(item.pts) / M_PER_FT)} ft long, ${f("depth")} deep, ${f("width")} wide, ${v.outlet === "none" ? "no pipe" : "piped"}`;
    case "rain_garden":
      return `${Math.round(area(item.pts) / SQFT)} sq ft, a ${f("ponding")} bowl over ${f("media")} of garden soil`;
    case "shade_tree":
      return `${f("spread")} across and ${f("height")} tall when grown`;
    case "windbreak":
      return `${Math.round(length(item.pts) / M_PER_FT)} ft of ${v.type === "hedge" ? "hedge" : "solid fence"}, ${f("height")} tall`;
    case "rain_barrel":
      return `${f("gallons")} under a downspout that takes ${f("share")} of the roof`;
    case "clear_zone":
      return "Gravel or stone, no plants or mulch, 5 ft out from every wall";
    case "building":
      return `${Math.round(area(item.pts) / SQFT)} sq ft, ${f("type").toLowerCase()}`;
    case "paving":
      return `${Math.round(area(item.pts) / SQFT)} sq ft of hard surface that sheds rain like a roof`;
    case "swale":
      return `${Math.round(length(item.pts) / M_PER_FT)} ft long, ${f("depth")} deep, ${f("bottomW")} wide at the bottom`;
    case "berm":
      return `${Math.round(length(item.pts) / M_PER_FT)} ft long, ${f("height")} high`;
    case "shade_sail":
      return `${Math.round(area(item.pts) / SQFT)} sq ft of cover, ${f("height")} up`;
    case "regrade":
      return `The ground falls ${f("fall")} over the first 10 ft from every wall`;
    case "cool_roof": {
      const roof = plan ? plan.house.length * plan.cell * plan.cell : 0;
      return `${roof ? `${Math.round(roof / SQFT)} sq ft of roof, ` : ""}reflects ${f("reflectance")} of sunlight`;
    }
    default:
      return k?.how ?? "";
  }
}

function cellAt(plan: Plan, p: Pt): number {
  const i = Math.floor(p[0] / plan.cell),
    j = Math.floor(p[1] / plan.cell);
  return i < 0 || j < 0 || i >= plan.w || j >= plan.h ? -1 : j * plan.w + i;
}

/** Points along a line or around an outline, about every half metre, for the checks below. */
function samples(item: Item): Pt[] {
  const pts = KIND[item.kind]?.shape === "area" && item.pts.length > 2 ? [...item.pts, item.pts[0]] : item.pts;
  if (pts.length < 2) return pts;
  const out: Pt[] = [];
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1],
      [bx, by] = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.5));
    for (let s = 0; s < n; s++) out.push([ax + ((bx - ax) * s) / n, ay + ((by - ay) * s) / n]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** Nearest distance from a point to the house, in metres (cell centres). */
export function toHouse(plan: Plan, p: Pt): number {
  let best = Infinity;
  for (const k of plan.house) {
    const cx = ((k % plan.w) + 0.5) * plan.cell,
      cy = (Math.floor(k / plan.w) + 0.5) * plan.cell;
    best = Math.min(best, Math.hypot(cx - p[0], cy - p[1]) - plan.cell / 2);
  }
  return Math.max(0, best);
}

/**
 * Plain notes about a sketched item: off the lot, inside the house, too close
 * to the foundation. Notes never block a sketch; the runner leaves out what is
 * off the lot and says so.
 */
export function checks(item: Item, plan: Plan | null): string[] {
  if (!plan || ON_HOUSE.includes(KIND[item.kind]?.shape)) return [];
  const lot = new Set(plan.lot),
    house = new Set(plan.house);
  const pts = samples(item);
  const cells = pts.map((p) => cellAt(plan, p));
  const out: string[] = [];
  const off = cells.filter((c) => c < 0 || (!lot.has(c) && !house.has(c))).length;
  if (plan.z) {
    if (off > 0) out.push("Part of it is on the street or sidewalk, which is the city's ground. It is still worked out here, so you can see what a street tree or a curb garden would do.");
  } else if (off === cells.length) out.push("It's off your lot, so the models will leave it out.");
  else if (off > 0) out.push("Part of it is off your lot. The models take only the part on your lot.");
  if (!["windbreak", "building", "berm"].includes(item.kind) && cells.some((c) => house.has(c))) out.push("Part of it is under the house. Move it into the yard.");
  if (item.kind === "swale" && item.pts.length > 1 && Math.min(...pts.map((p) => toHouse(plan, p))) < 3.05)
    out.push("Guidance is to keep a swale at least 10 ft from the foundation.");
  if (item.kind === "rain_garden" && item.pts.length > 2) {
    const near = Math.min(...pts.map((p) => toHouse(plan, p)));
    if (near < 3.05)
      out.push(`It's ${Math.round(near / M_PER_FT)} ft from the house. Guides say at least 10 ft, so water soaking in stays away from the foundation.`);
    if (area(item.pts) < 1.86) out.push("That's smaller than 20 sq ft, which holds little water.");
  }
  if (item.kind === "french_drain" && length(item.pts) < 1.5) out.push("That's under 5 ft long. Draw the full run of the trench.");
  return out;
}

/** Drawn far enough to use. No points at all is allowed too: a project added before the lot's plan exists. */
export function ready(item: Item): boolean {
  const shape = KIND[item.kind]?.shape;
  if (item.pts.length === 0) return true;
  if (shape === "line") return item.pts.length >= 2;
  if (shape === "area") return item.pts.length >= 3;
  if (shape === "point") return item.pts.length === 1;
  return true;
}

// ---------------------------------------------------------------- the sketch file

const ID = /^[a-z0-9]{4,12}$/;
export const MAX_ITEMS = 24;
const MAX_PTS = 64;

/**
 * Checks a sketch sent by a browser: known kinds, finite points inside the
 * plan's box, values clamped to each field's limits. Returns null when it
 * can't be read at all.
 */
export function checkSketch(x: unknown, box?: { w: number; h: number }): Sketch | null {
  const s = x as Sketch;
  if (!s || s.kind !== "sparc-sketch" || s.version !== 1 || !Array.isArray(s.items) || s.items.length > MAX_ITEMS) return null;
  const frame: Frame =
    s.frame?.kind === "floodsim-grid" && [s.frame.i0, s.frame.j0, s.frame.cell].every((n) => Number.isFinite(n))
      ? {
          kind: "floodsim-grid",
          i0: Math.round(s.frame.i0),
          j0: Math.round(s.frame.j0),
          cell: s.frame.cell,
        }
      : { kind: "demo" };
  const items: Item[] = [];
  for (const it of s.items) {
    const k = KIND[it?.kind];
    if (!k || typeof it.id !== "string" || !ID.test(it.id) || !Array.isArray(it.pts) || it.pts.length > MAX_PTS) return null;
    const pts: Pt[] = [];
    for (const p of it.pts) {
      if (!Array.isArray(p) || p.length !== 2 || !p.every((n) => typeof n === "number" && Number.isFinite(n))) return null;
      if (box && (p[0] < -1 || p[1] < -1 || p[0] > box.w + 1 || p[1] > box.h + 1)) return null;
      pts.push([Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100]);
    }
    const vals = Object.fromEntries(k.fields.map((f) => [f.key, clampVal(f, it.vals?.[f.key] ?? f.def)]));
    const item = { id: it.id, kind: k.id, pts, vals };
    if (!ready(item)) return null;
    items.push(item);
  }
  return { kind: "sparc-sketch", version: 1, frame, items };
}

// ---------------------------------------------------------------- engine inputs

type Ring = Pt[];

/** A line as a band of rectangles, one per segment (FloodSim reads a MultiPolygon's rings). */
function band(pts: Pt[], width: number): Ring[] {
  const out: Ring[] = [];
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1],
      [bx, by] = pts[i];
    const L = Math.hypot(bx - ax, by - ay) || 1,
      nx = (-(by - ay) / L) * (width / 2),
      ny = ((bx - ax) / L) * (width / 2);
    out.push([
      [ax + nx, ay + ny],
      [bx + nx, by + ny],
      [bx - nx, by - ny],
      [ax - nx, ay - ny],
      [ax + nx, ay + ny],
    ]);
  }
  return out;
}

function circle(c: Pt, r: number, n = 24): Ring {
  const ring: Ring = [];
  for (let i = 0; i <= n; i++) ring.push([c[0] + r * Math.cos((2 * Math.PI * i) / n), c[1] + r * Math.sin((2 * Math.PI * i) / n)]);
  return ring;
}

export interface ModelInputs {
  /** Coordinates: "floodsim-grid" = cells of the house's flood grid (i, j); "demo" = metres on the demo drawing. */
  frame: Frame;
  flood: {
    type: "Feature";
    id: string;
    properties: Record<string, unknown>;
    geometry: { type: "MultiPolygon" | "Polygon" | "LineString"; coordinates: unknown };
  }[];
  heat: {
    kind: "trees" | "cool_roofs";
    id: string;
    ring?: Ring;
    amount: number;
    height_m?: number;
    albedo?: number;
    leaves?: string;
  }[];
  wind: {
    name: string;
    id: string;
    height_m: number;
    porosity: number;
    ring: Ring;
    kind: "fence" | "hedge" | "tree";
  }[];
  /** Projects no model computes; carried for the record. */
  other: {
    id: string;
    kind: string;
    vals?: Record<string, number | string>;
    note?: string;
  }[];
}

/**
 * What each engine gets from a sketch. FloodSim property names are its own
 * (bioretention: ponding, media, porosity, mediaRate, underdrain, underRate).
 * A French drain goes in the way our what-if study put one in: open stone with
 * a fast intake, a 2 cm dip, and an underdrain when it has a pipe out.
 */
export function toModels(sketch: Sketch): ModelInputs {
  const g = (p: Pt): Pt =>
    sketch.frame.kind === "floodsim-grid" ? [sketch.frame.i0 + p[0] / sketch.frame.cell, sketch.frame.j0 + p[1] / sketch.frame.cell] : p;
  const ring = (r: Ring) => r.map(g);
  const out: ModelInputs = {
    frame: sketch.frame,
    flood: [],
    heat: [],
    wind: [],
    other: [],
  };
  for (const it of sketch.items) {
    const v = { ...defaults(it.kind), ...it.vals } as Record<string, number & string>;
    const drawn = it.pts.length > 0 || KIND[it.kind].shape === "roof" || KIND[it.kind].shape === "ring";
    if (!drawn) {
      out.other.push({
        id: it.id,
        kind: it.kind,
        vals: v,
        note: KIND[it.kind].shape === "none" ? "nothing to draw" : "not drawn: put where it usually goes",
      });
    } else if (it.kind === "french_drain") {
      out.flood.push({
        type: "Feature",
        id: it.id,
        properties: {
          type: "bioretention",
          name: "French drain",
          ponding: 0.02,
          media: v.depth,
          porosity: v.porosity,
          mediaRate: 2000,
          underdrain: v.outlet !== "none",
          underRate: v.outlet === "none" ? 0 : 500,
          node: null,
          sketch: { kind: it.kind, width: v.width, outlet: v.outlet },
        },
        geometry: {
          type: "MultiPolygon",
          coordinates: band(it.pts, Math.max(v.width, 1)).map((r) => [ring(r)]),
        },
      });
    } else if (it.kind === "rain_garden") {
      out.flood.push({
        type: "Feature",
        id: it.id,
        properties: {
          type: "bioretention",
          name: "Rain garden",
          ponding: v.ponding,
          media: v.media,
          porosity: v.porosity,
          mediaRate: v.mediaRate,
          underdrain: false,
          underRate: 25,
          node: null,
        },
        geometry: {
          type: "Polygon",
          coordinates: [ring([...it.pts, it.pts[0]])],
        },
      });
    } else if (it.kind === "shade_tree") {
      const crown = circle(it.pts[0], v.spread / 2);
      out.heat.push({
        kind: "trees",
        id: it.id,
        ring: ring(crown),
        amount: 1,
        height_m: v.height,
        leaves: v.leaves,
      });
      out.wind.push({
        name: "Shade tree",
        id: it.id,
        height_m: v.height,
        porosity: v.leaves === "evergreen" ? 0.3 : 0.5,
        ring: ring(crown),
        kind: "tree",
      });
    } else if (it.kind === "windbreak") {
      out.wind.push({
        name: v.type === "hedge" ? "Hedge" : "Fence",
        id: it.id,
        height_m: v.height,
        porosity: v.type === "hedge" ? 0.5 : 0,
        ring: band(it.pts, v.type === "hedge" ? 1 : 0.1).flatMap((r) => ring(r)),
        kind: v.type === "hedge" ? "hedge" : "fence",
      });
    } else if (it.kind === "cool_roof") {
      out.heat.push({
        kind: "cool_roofs",
        id: it.id,
        amount: 1,
        albedo: v.reflectance,
      });
    } else if (it.kind === "building") {
      out.flood.push({
        type: "Feature",
        id: it.id,
        properties: { type: "building", name: v.type === "shed" ? "Shed" : "Addition", preset: v.type, ffeMode: "auto" },
        geometry: { type: "Polygon", coordinates: [ring([...it.pts, it.pts[0]])] },
      });
      const H = v.type === "shed" ? 3 : 7.5;
      out.wind.push({ name: v.type === "shed" ? "Shed" : "Addition", id: it.id, height_m: H, porosity: 0, ring: ring([...it.pts, it.pts[0]]), kind: "fence" });
    } else if (it.kind === "paving") {
      out.flood.push({
        type: "Feature",
        id: it.id,
        properties: { type: "paved", name: "New paving", use: "driveway", surface: "concrete" },
        geometry: { type: "Polygon", coordinates: [ring([...it.pts, it.pts[0]])] },
      });
    } else if (it.kind === "swale") {
      out.flood.push({
        type: "Feature",
        id: it.id,
        properties: { type: "swale", name: "Grassed swale", depth: v.depth, bottomW: v.bottomW, sideSlope: 3, n: 0.035, invertUp: null, invertDn: null },
        geometry: { type: "LineString", coordinates: ring(it.pts) },
      });
    } else if (it.kind === "regrade") {
      out.other.push({ id: it.id, kind: it.kind, vals: v, note: "flood: grade the ground around the house to fall this much over 3.05 m (FloodSim's apron rule)" });
    } else if (it.kind === "rain_barrel") {
      out.other.push({ id: it.id, kind: it.kind, vals: v, note: "storage only: counted against the roof's runoff, not placed in the flood grid" });
    } else if (it.kind === "clear_zone") {
      out.other.push({ id: it.id, kind: it.kind, vals: v, note: "fire: no fuel within 5 ft of the walls" });
    } else if (it.kind === "berm") {
      out.flood.push({
        type: "Feature",
        id: it.id,
        properties: { type: "barrier", name: "Low wall or berm", height: v.height },
        geometry: { type: "LineString", coordinates: ring(it.pts) },
      });
    } else if (it.kind === "shade_sail") {
      out.other.push({ id: it.id, kind: it.kind, vals: v, note: "heat: an opaque cover at this height; shade only" });
    } else {
      out.other.push({
        id: it.id,
        kind: it.kind,
        vals: v,
        note: "no model computes it",
      });
    }
  }
  return out;
}

/** The project ids a sketch turns on (the charts' run sets use them). */
export function projectsOn(sketch: Sketch): string[] {
  return [...new Set(sketch.items.filter(ready).map((i) => i.kind))].sort();
}

// ---------------------------------------------------------------- plans

/**
 * The demo's plan: a drawing of a row-house lot, 5 m wide, with the house at
 * the street and the yard behind, between two neighbours. Not Sample A's real
 * lot: the public sample never shows the house (paid maps mark it).
 */
export function demoPlan(): Plan {
  const w = 21,
    h = 30;
  const house: number[] = [],
    lot: number[] = [],
    context: number[] = [];
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const k = j * w + i;
      const mine = i >= 8 && i < 13;
      const built = j >= 14 && j < 27;
      if (mine && built) house.push(k);
      else if (mine && j < 27) lot.push(k);
      else if (!mine && built && (i < 7 || i > 13)) context.push(k);
      else if (!mine && j >= 14 && j < 27) context.push(k);
    }
  return {
    w,
    h,
    cell: 1,
    house,
    lot,
    context,
    frame: { kind: "demo" },
    bottom: "Street",
    top: "Back alley",
  };
}

/**
 * The public sample: a made-up detached house on a 79 by 105 ft lot, street to
 * the south, north up, a drive along the east side. Its sun is Philadelphia's.
 * It is a drawing, not a real place, so anyone can play with it.
 */
export function samplePlan(): Plan {
  const w = 36,
    h = 40;
  const house: number[] = [],
    lot: number[] = [],
    context: number[] = [],
    paving: number[] = [];
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const k = j * w + i;
      const inLot = i >= 6 && i < 30 && j >= 4 && j < 36;
      if (inLot && i >= 12 && i < 24 && j >= 20 && j < 29) house.push(k);
      else if (inLot) {
        lot.push(k);
        if (i >= 25 && i < 28 && j >= 22) paving.push(k);
      } else if ((i < 4 && j >= 18 && j < 28) || (i >= 32 && j >= 19 && j < 29)) context.push(k);
    }
  return { w, h, cell: 1, house, lot, context, paving, roofH: 7, lat: 39.95, frame: { kind: "demo" }, bottom: "Street", top: "↑ N" };
}

/**
 * A buyer's plan from their flood what-if export (1 m cells, row 0 north):
 * the box around the lot and the house, with 4 m of margin.
 */
export function planFromMap(map: { nx: number; ny: number; house: number[]; lot: number[] }, cell = 1): Plan | null {
  const all = [...map.house, ...map.lot];
  if (!all.length) return null;
  let i0 = Infinity,
    i1 = -Infinity,
    j0 = Infinity,
    j1 = -Infinity;
  for (const k of all) {
    const i = k % map.nx,
      j = Math.floor(k / map.nx);
    i0 = Math.min(i0, i);
    i1 = Math.max(i1, i);
    j0 = Math.min(j0, j);
    j1 = Math.max(j1, j);
  }
  const pad = 4;
  i0 = Math.max(0, i0 - pad);
  j0 = Math.max(0, j0 - pad);
  i1 = Math.min(map.nx - 1, i1 + pad);
  j1 = Math.min(map.ny - 1, j1 + pad);
  const w = i1 - i0 + 1,
    h = j1 - j0 + 1;
  const re = (k: number) => {
    const i = k % map.nx,
      j = Math.floor(k / map.nx);
    return i < i0 || i > i1 || j < j0 || j > j1 ? -1 : (j - j0) * w + (i - i0);
  };
  return {
    w,
    h,
    cell,
    house: map.house.map(re).filter((k) => k >= 0),
    lot: map.lot.map(re).filter((k) => k >= 0),
    frame: { kind: "floodsim-grid", i0, j0, cell },
  };
}

export function emptySketch(plan: Plan | null): Sketch {
  return {
    kind: "sparc-sketch",
    version: 1,
    frame: plan?.frame ?? { kind: "demo" },
    items: [],
  };
}

export function newId(): string {
  return Math.random().toString(36).slice(2, 10).padEnd(6, "0");
}
