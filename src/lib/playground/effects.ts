/**
 * What a sketched project changes, worked out on the spot for the public
 * sample house (Kyle, 1 Dec 2026: "if you add a tree, it'll show how the wind
 * changes moving around it, the temperature changing, how it could make your
 * home more vulnerable to fires, how flooding would change").
 *
 * Only closed-form physics and published guidance live here, never a model
 * run, so every answer carries a tier:
 *  A  arithmetic or geometry: storage volumes, where a shadow falls. The only
 *     error is in the sizes entered, so the range comes from those.
 *  B  an established field formula or published guidance: a windbreak's
 *     sheltered reach in heights, roof surface temperature from reflectance,
 *     home-ignition-zone distances.
 * The paid playground runs our flood, heat, wind and fire models on the
 * buyer's own house (tier C); that never happens here.
 *
 * Sources (opened 1 Dec 2026) are on each panel; the numbers used:
 *  - 1 US gallon = 231 cubic inches, so 1 inch of rain on 1 sq ft = 0.623 gal.
 *  - Nebraska Forest Service: wind is slowed 2-5 H upwind and up to 30 H
 *    downwind; 40-60% dense shelters the most ground; over 80% dense, eddies
 *    can cut the shelter beyond 8 H; under 20%, no useful shelter; the
 *    unbroken length should be at least 10 times the height.
 *  - LBNL: a roof reflecting 35% stays about 12 °C cooler than one reflecting
 *    10%; one reflecting 80% stays about 31 °C cooler than one reflecting 20%.
 *    That is 0.48 to 0.52 °C per point of reflectance, used as the range.
 *  - OSU EM 9247 and IBHS/NFPA: zones 0-5, 5-30, 30-100 ft; no trees or shrubs
 *    in the first 5 ft; canopies at least 10 ft from the home; 15-20 ft
 *    between tree tops in the 5-30 ft zone; prune up 6-10 ft.
 *  - Philadelphia Water: rain gardens at least 10 ft from a basement.
 */
import { KIND, M3_PER_GAL, area, defaults, length, ready, toHouse, type Item, type Plan, type Pt, type Sketch, type Source } from "./sketch";

const FT = 0.3048;
const C_TO_F = 9 / 5;
/** Gallons from 1 inch of rain on 1 sq ft: 144 cubic inches over 231 to the gallon. */
export const GAL_PER_SQFT_INCH = 144 / 231;

export type Hazard = "wind" | "heat" | "fire" | "flood";
export type Verdict = "better" | "worse" | "mixed" | "none";
export type Tier = "A" | "B" | "M";

export interface Panel {
  hazard: Hazard;
  verdict: Verdict;
  /** One sentence: the answer. */
  head: string;
  /** The number, ready to print, with its range ("120 gal (95–140)"). */
  big?: string;
  /** What the number is. */
  label?: string;
  notes: string[];
  tiers: Tier[];
  sources: Source[];
}

export interface Options {
  /** Rain in inches (the flood panel). */
  rainIn: number;
  /** Where the wind comes from, degrees clockwise from north (the wind panel). */
  windFrom: number;
}

export const DEFAULT_OPTIONS: Options = { rainIn: 2, windFrom: 315 };

const SRC = {
  nfs: { text: "Nebraska Forest Service, How windbreaks work", url: "https://nfs.unl.edu/how-windbreaks-work" },
  osu: {
    text: "Oregon State University Extension, The home ignition zone (EM 9247)",
    url: "https://extension.oregonstate.edu/catalog/pub/em-9247-home-ignition-zone-protecting-your-property-wildfire",
  },
  ibhs: {
    text: "IBHS and NFPA Firewise, Immediate (noncombustible) zone",
    url: "https://tfsweb.tamu.edu/wp-content/uploads/2025/01/FirewiseFactSheetsImmediateNoncombustible-Zone_wLogo.pdf",
  },
  lbnl: { text: "Lawrence Berkeley National Laboratory, Cool roofs", url: "https://heatisland.lbl.gov/node/22" },
  czm: {
    text: "Massachusetts CZM, Vegetated swales for homeowners",
    url: "https://www.mass.gov/doc/stormwater-solutions-for-homeowners-fact-sheet-vegetated-swales/download",
  },
  irc: {
    text: "IRC R401.3, Drainage",
    url: "https://gocodebook.com/us/california/california-residential-code/foundations/general-requirements/site-drainage-and-grading-near-foundations",
  },
  pwd: { text: "Philadelphia Water, Homeowner's guide to stormwater management", url: "https://water.phila.gov/pool/files/homeowners-stormwater-handbook.pdf" },
} satisfies Record<string, Source>;

const vals = (it: Item) => ({ ...defaults(it.kind), ...it.vals }) as Record<string, number & string>;
const items = (s: Sketch, kind?: string) => s.items.filter((i) => ready(i) && (!kind || i.kind === kind));
const drawn = (s: Sketch, kind?: string) => items(s, kind).filter((i) => i.pts.length > 0);
const ft = (m: number) => Math.round(m / FT);
const gal = (m3: number) => m3 / M3_PER_GAL;
const round = (n: number, to = 1) => Math.round(n / to) * to;
const fmt = (n: number) => n.toLocaleString("en-US");

/** "120 gal (95–140)": rounded so the range never claims more than it knows. */
export function rangeText(mid: number, lo: number, hi: number, unit: string, to = 5): string {
  const [a, b, c] = [round(lo, to), round(mid, to), round(hi, to)];
  return a === c ? `${fmt(b)} ${unit}` : `${fmt(b)} ${unit} (${fmt(a)}–${fmt(c)})`;
}

function centre(plan: Plan, k: number): Pt {
  return [((k % plan.w) + 0.5) * plan.cell, (Math.floor(k / plan.w) + 0.5) * plan.cell];
}

// ---------------------------------------------------------------- the sun

/**
 * The sun's place at a solar hour: elevation and azimuth (degrees, azimuth
 * clockwise from north), from the standard declination and hour-angle
 * formulas. Day 196 is 15 July.
 */
export function sun(lat: number, hour: number, day = 196): { el: number; az: number } {
  const r = Math.PI / 180;
  const dec = 23.44 * Math.sin((2 * Math.PI * (284 + day)) / 365) * r;
  const H = 15 * (hour - 12) * r,
    phi = lat * r;
  const el = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(H));
  return { el: el / r, az: ((az / r) % 360 + 360) % 360 };
}

export const SUN_HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17];

export interface Shadow {
  hour: number;
  c: Pt;
  r: number;
}

/**
 * Where a tree's crown throws its shadow at height z (m), each hour. The crown
 * is a ball of the tree's spread, its top at the tree's height; its shadow on
 * a level surface is taken as a disc of the same radius (the true ellipse is
 * longer toward the sun's far side, so this is the smaller, safer reading).
 */
export function treeShadows(it: Item, lat: number, z = 0): Shadow[] {
  const v = vals(it);
  const r = v.spread / 2,
    hc = Math.max(r, v.height - r);
  const out: Shadow[] = [];
  if (hc <= z) return out;
  for (const hour of SUN_HOURS) {
    const s = sun(lat, hour);
    if (s.el <= 2) continue;
    const d = (hc - z) / Math.tan((s.el * Math.PI) / 180);
    const a = (s.az * Math.PI) / 180;
    // toward the sun on the plan is (sin az, -cos az); the shadow goes the other way
    out.push({ hour, c: [it.pts[0][0] - Math.sin(a) * d, it.pts[0][1] + Math.cos(a) * d], r });
  }
  return out;
}

/** Share of the house shaded, averaged over the hours (0..1), at mid-wall height. */
export function houseShade(plan: Plan, trees: Item[]): number {
  if (!trees.length || !plan.house.length) return 0;
  const z = (plan.roofH ?? 6) / 2,
    lat = plan.lat ?? 40;
  const shadows = trees.map((t) => treeShadows(t, lat, z));
  let sum = 0;
  for (let h = 0; h < SUN_HOURS.length; h++) {
    let n = 0;
    for (const k of plan.house) {
      const [x, y] = centre(plan, k);
      if (shadows.some((sh) => sh.some((s) => s.hour === SUN_HOURS[h] && Math.hypot(x - s.c[0], y - s.c[1]) <= s.r))) n++;
    }
    sum += n / plan.house.length;
  }
  return sum / SUN_HOURS.length;
}

// ---------------------------------------------------------------- panels

function flood(plan: Plan, sk: Sketch, o: Options): Panel {
  const cellSqft = (plan.cell * plan.cell) / (FT * FT);
  const roofSqft = plan.house.length * cellSqft,
    paveSqft = (plan.paving?.length ?? 0) * cellSqft;
  const runoff = (roofSqft + paveSqft) * o.rainIn * GAL_PER_SQFT_INCH;
  const roofGal = roofSqft * o.rainIn * GAL_PER_SQFT_INCH;
  let lo = 0,
    mid = 0,
    hi = 0;
  const notes: string[] = [];
  const porosityRange = (key: string, it: Item, v: Record<string, number>) => {
    const f = KIND[it.kind].fields.find((x) => x.key === key)!;
    // a number the buyer set is theirs; a typical one spans the field's real-world range
    return it.vals[key] !== undefined ? [v[key], v[key]] : [f.min!, f.max!];
  };
  for (const it of drawn(sk, "french_drain")) {
    const v = vals(it);
    const [nLo, nHi] = porosityRange("porosity", it, v);
    const vol = (n: number) => gal(length(it.pts) * v.width * v.depth * n);
    mid += vol(v.porosity);
    lo += vol(nLo);
    hi += vol(nHi);
  }
  for (const it of drawn(sk, "rain_garden")) {
    const v = vals(it);
    const [nLo, nHi] = porosityRange("porosity", it, v);
    const a = area(it.pts);
    const vol = (n: number) => gal(a * (v.ponding + v.media * n));
    mid += vol(v.porosity);
    lo += vol(nLo);
    hi += vol(nHi);
    const near = Math.min(...it.pts.map((p) => toHouse(plan, p)));
    if (near < 10 * FT) notes.push(`The rain garden is ${ft(near)} ft from the house. Philadelphia Water says at least 10 ft from a basement, so the water it soaks in stays away from the foundation.`);
  }
  for (const it of drawn(sk, "swale")) {
    const v = vals(it);
    // water stands 6 in below the top (Massachusetts CZM: 4-6 in of freeboard); sides 3:1 to 4:1 (25-33%)
    const y = Math.max(0, v.depth - 6 * 0.0254);
    const vol = (z: number) => gal(length(it.pts) * (v.bottomW * y + z * y * y));
    mid += vol(3);
    lo += vol(3);
    hi += vol(4);
    const near = Math.min(...it.pts.map((p) => toHouse(plan, p)));
    if (near < 10 * FT) notes.push(`The swale comes within ${ft(near)} ft of the house. Guidance is at least 10 ft from a foundation.`);
    notes.push("A swale mostly carries water along it, slowly, and soaks some in. What it holds at one time is counted here.");
  }
  let barrelGal = 0;
  for (const it of drawn(sk, "rain_barrel")) {
    const v = vals(it);
    const fill = Math.min(gal(v.gallons), roofGal * v.share);
    barrelGal += fill;
    mid += fill;
    lo += fill;
    hi += fill;
    if (fill < gal(v.gallons) - 1) notes.push(`This storm fills the barrel only part way: ${Math.round(fill)} of ${Math.round(gal(v.gallons))} gallons.`);
  }
  if (barrelGal && o.rainIn >= 2) notes.push("A barrel fills in the first part of a big storm and then overflows. Empty it between storms or it holds nothing next time.");
  if (items(sk, "backwater_valve").length) notes.push("The backwater valve stops sewer water from backing up through floor drains. It changes nothing outside, so it isn't counted here.");
  if (drawn(sk, "shade_tree").length) notes.push("Trees catch some rain on their leaves. It's small in a big storm, so it isn't counted.");
  // what a project adds: rain on a new roof or new paving runs off like the rest
  let added = 0;
  for (const it of [...drawn(sk, "building"), ...drawn(sk, "paving")]) added += (area(it.pts) / (FT * FT)) * o.rainIn * GAL_PER_SQFT_INCH;
  if (added > 0)
    notes.unshift(`The new ${drawn(sk, "building").length ? "roof" : "paving"} adds about ${fmt(round(added, 10))} gallons of runoff in this storm. On your house, the full flood model builds it into the ground and reruns the storm.`);
  const grade = items(sk, "regrade")[0];
  let apronGal = 0;
  if (grade) {
    const v = vals(grade);
    const lot = new Set(plan.lot);
    let cells = 0;
    for (const k of lot) if (toHouse(plan, centre(plan, k)) < 10 * FT) cells++;
    apronGal = cells * cellSqft * o.rainIn * GAL_PER_SQFT_INCH;
    notes.push(
      `With the ground falling ${Math.round(v.fall / 0.0254)} in over the first 10 ft, the ${fmt(round(apronGal, 10))} gallons of rain that land within 10 ft of the walls run away from the house instead of toward it.`,
    );
    if (plan.paving?.some((k) => toHouse(plan, centre(plan, k)) < 10 * FT))
      notes.push("Paving within 10 ft of the house should slope at least 2% away from it, the code's rule for hard surfaces.");
  }
  const any = mid > 0;
  if (any) notes.push("Water that soaks into the ground during the storm isn't counted, so storage is the least these hold. Whether rain actually reaches each one depends on where water runs, which the full flood model works out on your house.");

  const total = runoff + added;
  const flagged = notes.some((n) => n.includes("10 ft from a") || n.includes("from a basement"));
  const verdict: Verdict = !any && !added && !grade ? "none" : added > mid ? (any || grade ? "mixed" : "worse") : flagged ? "mixed" : "better";
  const sources = [SRC.pwd];
  if (drawn(sk, "swale").length) sources.push(SRC.czm);
  if (grade) sources.push(SRC.irc);
  return {
    hazard: "flood",
    verdict,
    head: any
      ? mid >= total
        ? `There's room for all ${fmt(round(total, 10))} gallons that run off the roof and paving in a ${o.rainIn}-inch storm, if downspouts and slopes lead the water there.`
        : `There's room for about ${Math.round((100 * mid) / total)}% of the ${fmt(round(total, 10))} gallons that run off the roof and paving in a ${o.rainIn}-inch storm, if the water is led there.`
      : added > 0
        ? `The new ${drawn(sk, "building").length ? "building" : "paving"} adds about ${fmt(round(added, 10))} gallons to the ${fmt(round(runoff, 10))} that already run off in a ${o.rainIn}-inch storm.`
        : grade
          ? `The ground now sheds rain away from the walls instead of toward them.`
          : `In a ${o.rainIn}-inch storm, about ${fmt(round(runoff, 10))} gallons run off this roof and drive. Add a project to hold some of it.`,
    big: any ? rangeText(mid, lo, hi, "gal", mid > 200 ? 10 : 5) : added > 0 ? `+${fmt(round(added, 10))} gal` : grade ? `${fmt(round(apronGal, 10))} gal` : undefined,
    label: any ? "room to hold water, at least" : added > 0 ? "more runoff in this storm" : grade ? "of rain turned away from the walls" : undefined,
    notes,
    tiers: ["A"],
    sources,
  };
}

function heat(plan: Plan, sk: Sketch): Panel {
  const trees = drawn(sk, "shade_tree");
  const notes: string[] = [];
  let head = "No shade or roof project yet. A tree on the west or south side shades the house in the afternoon.";
  let big: string | undefined, label: string | undefined;
  let verdict: Verdict = "none";
  const tiers: Tier[] = [];
  const sources: Source[] = [];
  if (trees.length) {
    const s = houseShade(plan, trees);
    const hours = s * SUN_HOURS.length;
    verdict = s > 0.005 ? "better" : "none";
    big = `${Math.round(s * 100)}%`;
    label = "of the house in shade, 9 AM to 5 PM, mid-July";
    head =
      s > 0.005
        ? `${trees.length > 1 ? "The trees shade" : "The tree shades"} the house for the equivalent of ${hours.toFixed(1)} of the ${SUN_HOURS.length} hours of a mid-July day.`
        : "The tree's shadow misses the house. Move it west or south of the house to shade the walls in the afternoon.";
    notes.push("Shadows come from the sun's path at this latitude in mid-July, solar time. Shade on a wall keeps it cooler, and standing in shade feels far cooler than in sun. The full heat model puts a number on that for your house.");
    if (trees.some((t) => vals(t).leaves === "deciduous")) notes.push("A tree that drops its leaves lets the winter sun back onto the house.");
    tiers.push("A");
  }
  const roof = items(sk, "cool_roof")[0];
  if (roof) {
    const r = vals(roof).reflectance;
    const base = 0.1; // LBNL's "traditional roof" example
    const d = Math.max(0, r - base) * 100;
    const lo = d * 0.48 * C_TO_F,
      hi = d * 0.52 * C_TO_F;
    notes.unshift(
      `A roof reflecting ${Math.round(r * 100)}% of sunlight runs about ${Math.round(lo)}–${Math.round(hi)} °F cooler on its surface on a sunny summer afternoon than a dark roof reflecting 10%. That is the roof's surface, not the air or the rooms below.`,
    );
    if (!trees.length) {
      verdict = d > 0 ? "better" : "none";
      head = "A cool roof keeps the roof surface much cooler in summer sun.";
      big = `${Math.round((lo + hi) / 2)} °F`;
      label = `cooler roof surface (${Math.round(lo)}–${Math.round(hi)})`;
    }
    tiers.push("B");
    sources.push(SRC.lbnl);
  }
  if (drawn(sk, "building").length)
    notes.push("A new building casts its own shade: the 3D view shows its shadow at each hour. The full heat model counts that shade on your house.");
  if (drawn(sk, "paving").length) notes.push("Paving in sun gets hotter than lawn, and it gives that heat back in the evening.");
  const strip = items(sk, "clear_zone")[0];
  if (strip) notes.push("Stone against the walls gets hotter in sun than lawn or plants, so the walls warm a little more in summer.");
  return { hazard: "heat", verdict, head, big, label, notes, tiers: tiers.length ? tiers : ["A"], sources };
}

/** Distance in heights from a barrier to the house, along the wind, and whether the house is behind it. */
export function behind(plan: Plan, it: Item, windFrom: number): { minH: number; maxH: number; hit: boolean; H: number; len: number; dense: number } {
  const v = vals(it);
  const a = (windFrom * Math.PI) / 180;
  const u: Pt = [-Math.sin(a), Math.cos(a)]; // where the wind goes, on the plan (y is south)
  const n: Pt = [-u[1], u[0]];
  const tree = it.kind === "shade_tree",
    bld = it.kind === "building";
  const H = bld ? buildingHeight(it) : v.height;
  // the barrier's footprint across the wind, sampled every half metre
  const pts: Pt[] = [];
  if (tree) {
    const r = v.spread / 2;
    for (let s = -r; s <= r; s += 0.5) pts.push([it.pts[0][0] + n[0] * s, it.pts[0][1] + n[1] * s]);
  } else {
    const line = bld ? [...it.pts, it.pts[0]] : it.pts;
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1],
        [bx, by] = line[i];
      const m = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.5));
      for (let s = 0; s <= m; s++) pts.push([ax + ((bx - ax) * s) / m, ay + ((by - ay) * s) / m]);
    }
  }
  // its width across the wind
  const across = pts.map((p) => p[0] * n[0] + p[1] * n[1]);
  const len = across.length ? Math.max(...across) - Math.min(...across) : 0;
  const dense = tree ? (v.leaves === "evergreen" ? 0.6 : 0.5) : bld ? 1 : v.type === "hedge" ? 0.5 : 0.95;
  let minH = Infinity,
    maxH = -Infinity;
  for (const k of plan.house) {
    const c = centre(plan, k);
    for (const p of pts) {
      const dx = c[0] - p[0],
        dy = c[1] - p[1];
      const along = dx * u[0] + dy * u[1],
        side = Math.abs(dx * n[0] + dy * n[1]);
      if (along > 0 && side <= 0.5) {
        minH = Math.min(minH, along / H);
        maxH = Math.max(maxH, along / H);
      }
    }
  }
  return { minH, maxH, hit: minH < Infinity, H, len, dense };
}

/** A drawn building's height: FloodSim's presets, single-family 7.5 m and shed 3 m. */
export const buildingHeight = (it: Item) => (vals(it).type === "shed" ? 3 : 7.5);

const COMPASS = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
export const compass = (deg: number) => COMPASS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];

function wind(plan: Plan, sk: Sketch, o: Options): Panel {
  const barriers = [...drawn(sk, "windbreak"), ...drawn(sk, "shade_tree"), ...drawn(sk, "building")];
  const from = compass(o.windFrom);
  const notes: string[] = [];
  let best: ReturnType<typeof behind> | null = null,
    bestItem: Item | null = null;
  // the barrier that shelters the house best: longest for its height (up to 10:1), then about half open, then nearest
  const score = (b: ReturnType<typeof behind>) => -Math.min(b.len / b.H, 10) + (b.dense > 0.8 ? 3 : 0) + Math.min(b.minH, 30) / 30;
  for (const it of barriers) {
    const b = behind(plan, it, o.windFrom);
    const reach = b.dense > 0.8 ? 8 : 30;
    if (b.hit && b.minH <= reach && (!best || score(b) < score(best))) {
      best = b;
      bestItem = it;
    }
  }
  if (!barriers.length)
    return {
      hazard: "wind",
      verdict: "none",
      head: `Nothing stands between the house and a wind from the ${from}. A hedge or a row of trees upwind slows it.`,
      notes: [],
      tiers: ["B"],
      sources: [SRC.nfs],
    };
  if (!best || !bestItem) {
    notes.push(`Shelter reaches downwind of a barrier, so put it on the ${from} side of the house, between the house and the wind.`);
    return { hazard: "wind", verdict: "none", head: `Nothing you drew is upwind of the house for a wind from the ${from}.`, notes, tiers: ["B"], sources: [SRC.nfs] };
  }
  const name = bestItem.kind === "shade_tree" ? "tree" : bestItem.kind === "building" ? "new building" : best.dense > 0.8 ? "fence" : "hedge";
  const lo = best.minH < 0.25 ? "0" : best.minH.toFixed(1),
    hi = best.maxH.toFixed(1);
  notes.push("Wind is slowed most close behind a barrier and comes back gradually with distance. It is slowed a little upwind of it too, for 2 to 5 heights.");
  if (bestItem.kind === "building") notes.push("A building is a solid barrier: wind speeds up around its corners and swirls behind it, so its shelter is patchy close in.");
  else if (best.dense > 0.8) notes.push("A solid fence makes eddies behind it, so its shelter can fade beyond about 8 heights. A hedge or slatted fence about half open shelters the most ground.");
  if (best.len < 10 * best.H && bestItem.kind !== "building")
    notes.push(
      `It is ${ft(best.len)} ft across the wind and ${ft(best.H)} ft tall. A windbreak works best when it runs at least 10 times as long as it is tall; a shorter one lets the wind wrap around its ends, so its shelter is a narrow patch.`,
    );
  if (bestItem.kind === "shade_tree" && vals(bestItem).leaves === "deciduous")
    notes.push("A tree that drops its leaves lets most of the winter wind through. An evergreen shelters more in winter.");
  return {
    hazard: "wind",
    verdict: best.len < 10 * best.H || bestItem.kind === "building" ? "mixed" : "better",
    head:
      lo === "0"
        ? `The ${name} stands right against the house, which sits up to ${hi} of its heights behind it, inside the ground it shelters from a ${from} wind.`
        : `The house is ${lo} to ${hi} heights downwind of the ${name}, inside the ground it shelters from a ${from} wind.`,
    big: `${lo}–${hi} H`,
    label: `house's distance behind the ${name}, in its heights`,
    notes,
    tiers: ["B"],
    sources: [SRC.nfs],
  };
}

function fire(plan: Plan, sk: Sketch): Panel {
  const worse: string[] = [],
    better: string[] = [],
    notes: string[] = [];
  const trees = drawn(sk, "shade_tree");
  for (const t of trees) {
    const v = vals(t);
    const trunk = toHouse(plan, t.pts[0]);
    const edge = trunk - v.spread / 2;
    if (trunk < 5 * FT) worse.push(`A tree trunk ${ft(trunk)} ft from the house is inside the first 5 ft, where trees and shrubs aren't recommended.`);
    else if (edge < 10 * FT)
      worse.push(
        edge <= 0
          ? "The tree's branches reach over the house. Guidance is to keep the canopy at least 10 ft from the home."
          : `The tree's branches come within ${ft(edge)} ft of the house. Guidance is to keep the canopy at least 10 ft from the home.`,
      );
    else if (trunk < 30 * FT) notes.push("The tree is in the 5–30 ft zone: keep it pruned up 6–10 ft from the ground so a ground fire can't climb into it.");
  }
  for (let i = 0; i < trees.length; i++)
    for (let j = i + 1; j < trees.length; j++) {
      const a = trees[i],
        b = trees[j];
      const gap = Math.hypot(a.pts[0][0] - b.pts[0][0], a.pts[0][1] - b.pts[0][1]) - vals(a).spread / 2 - vals(b).spread / 2;
      const near = Math.min(toHouse(plan, a.pts[0]), toHouse(plan, b.pts[0]));
      if (near < 30 * FT && gap < 15 * FT) worse.push(`Two tree tops are ${Math.max(0, ft(gap))} ft apart near the house. Guidance is 15–20 ft between tree tops within 30 ft of the house.`);
    }
  for (const h of drawn(sk, "windbreak").filter((x) => vals(x).type === "hedge")) {
    const near = Math.min(...h.pts.map((p) => toHouse(plan, p)));
    if (near < 5 * FT) worse.push(`The hedge comes within ${ft(near)} ft of the house, inside the first 5 ft where shrubs aren't recommended.`);
  }
  for (const b of drawn(sk, "building")) {
    const near = Math.min(...b.pts.map((p) => toHouse(plan, p)));
    if (near < 30 * FT)
      worse.push(
        near < 1
          ? "The addition joins the house, so the walls and roof to keep clear grow with it."
          : `The new building is ${ft(near)} ft from the house, inside 30 ft: one more thing embers can light, close enough to pass fire on.`,
      );
  }
  for (const p of drawn(sk, "paving")) {
    if (Math.min(...p.pts.map((q) => toHouse(plan, q))) < 5 * FT) better.push("The paving reaches the first 5 ft around the house, where a hard surface leaves embers nothing to burn.");
  }
  if (items(sk, "clear_zone").length) better.push("Stone 5 ft out from every wall means embers that land against the house find nothing to burn.");
  const verdict: Verdict = worse.length && better.length ? "mixed" : worse.length ? "worse" : better.length ? "better" : "none";
  notes.push("Most homes lost to wildfire are lit by embers and small fires right beside them. That is why the first 5 ft, and the next 30, matter most.");
  notes.push("This sample house is in a place where wildfire is rare. Your report shows the same panel with your area's wildfire level printed on it.");
  return {
    hazard: "fire",
    verdict,
    head:
      verdict === "none"
        ? "Nothing you drew changes what could carry fire to the house."
        : verdict === "better"
          ? "Less to burn beside the house."
          : verdict === "worse"
            ? "More to burn close to the house."
            : "Some of what you drew helps, and some adds fuel close to the house.",
    big:
      worse.length || better.length
        ? [worse.length ? `${worse.length} adds fuel` : "", better.length ? `${better.length} removes fuel` : ""].filter(Boolean).join(", ")
        : undefined,
    label: worse.length || better.length ? "within 30 ft of the house" : undefined,
    notes: [...worse, ...better, ...notes],
    tiers: ["B"],
    sources: [SRC.osu, SRC.ibhs],
  };
}

export function effects(plan: Plan, sk: Sketch, o: Options = DEFAULT_OPTIONS): Record<Hazard, Panel> {
  return { wind: wind(plan, sk, o), heat: heat(plan, sk), fire: fire(plan, sk), flood: flood(plan, sk, o) };
}

/** Lot cells by fire zone: 0 = within 5 ft of a wall, 1 = 5–30 ft, for the fire layer. */
export function fireZones(plan: Plan): { near: number[]; mid: number[] } {
  const near: number[] = [],
    mid: number[] = [];
  const house = new Set(plan.house);
  for (let k = 0; k < plan.w * plan.h; k++) {
    if (house.has(k)) continue;
    const d = toHouse(plan, centre(plan, k));
    if (d < 5 * FT) near.push(k);
    else if (d < 30 * FT) mid.push(k);
  }
  return { near, mid };
}
