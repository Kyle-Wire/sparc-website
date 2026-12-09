// The free address check: can we make a house report here, and one honest
// line about the place, before anyone pays.
//
// Kyle, 29 Nov 2026 (item 1 of the launch list): a free check that says
// whether we cover the visitor's house and gives a one-line teaser. It also
// stops us selling a report we cannot make. The rules are the order runner's
// own intake checks (Climate Home Inspection tools/runner/intake.py, D50) and
// the business plan's coverage check ("US, lidar, buildings, heat model
// limits"), moved in front of the purchase:
//
//   1. Lower 48 states. FloodSim's rain record (MRMS radar) is a CONUS grid
//      and its land cover (NLCD L48) covers the lower 48 only (FloodSim
//      src/mrms.js, src/ingest.js). Alaska, Hawaii, Puerto Rico and the
//      territories are a plain "not yet".
//   2. 1 m lidar under the box the runner would model. FloodSim builds the
//      street on a 1 m ground model from USGS 3DEP; on 10 or 30 m ground it
//      cannot see a curb or a yard, so a house-level flood answer would
//      mislead. USGS says no: we do not sell the report. USGS does not answer:
//      we say we will confirm before starting, and nothing is charged if not.
//   3. Already modelled: a place box that holds the block (with the runner's
//      60 m margin) means the neighbourhood's flood model exists, so the job
//      is shorter. Otherwise it is a new place: same promise, more computing.
//
// Model limits are labels, not switches (Kyle): heat in hilly ground or on a
// coast, and wildfire where FEMA rates it low, are said beside the hazard and
// never turn the report off.
//
// Pure: no network. src/lib/coverage/check.ts gathers the inputs.

import type { LatLon } from "../place/coords";
import type { UseAnswer } from "./use";

export type LidarAnswer = { answer: "yes" | "no" | "not checked"; tiles: number | null };

export type Verdict =
  /** Neighbourhood already modelled. */
  | "yes"
  /** Coverable, and a new place for us. */
  | "new_place"
  /** Probably coverable; lidar could not be confirmed just now. */
  | "unknown"
  /** We cannot make a good report here. */
  | "no"
  /** Not a home (campus, school, office...): homes only for now (Kyle, 30 Nov 2026). */
  | "not_home";

export type HazardId = "flood" | "heat" | "ground" | "wind" | "fire";
export type HazardState = "in" | "note" | "out";

export interface HazardLine {
  id: HazardId;
  name: string;
  state: HazardState;
  line: string;
}

export interface CoverageInput {
  point: LatLon;
  /** Census state abbreviation, when the census answered. */
  stateAbbr: string | null;
  /** "Fishtown, Philadelphia, PA" style, or null. */
  where: string | null;
  lidar: LidarAnswer;
  /** What OpenStreetMap says is at the point (use.ts); null when not asked. */
  use: UseAnswer | null;
  /** Name of the modelled place holding the block, if any. */
  modelledPlace: string | null;
  /** Lowest to highest ground across the square kilometre, feet; null when USGS did not answer. */
  reliefFt: number | null;
  /** FEMA National Risk Index rating words for the tract, null when not known. */
  wildfire: { rating: string; rank: number } | null;
  coastal: { rating: string; rank: number } | null;
  /** Public record, for the teaser. Null means the source did not answer. */
  zone: { code: string; sfha: boolean } | null;
  claims: { total: number; atLeast: boolean; firstYear: number | null; lastYear: number | null } | null;
  storms: { total: number; hurricanes: number; radiusKm: number; record: string } | null;
  topRisk: { hazard: string; rating: string } | null;
}

export interface CoverageResult {
  verdict: Verdict;
  /** One sentence, the answer. */
  headline: string;
  /** Why, in one or two sentences. */
  detail: string;
  where: string | null;
  hazards: HazardLine[];
  /** One line from the public record, or null when nothing answered. */
  teaser: { line: string; source: string } | null;
  /** What happens next and how long. */
  timing: string;
  /** Plain list of what was checked, for anyone who wants it. */
  checked: string[];
  /** True when the buy button may show. */
  canOrder: boolean;
  /** For "not_home": the OpenStreetMap tag that decided it, carried to the inquiry. */
  useTag?: string | null;
}

/** The order runner's new-place box (intake.py draft_box): South Street's size,
 *  centred on the nearest point of a fixed grid, never on the house. Kept in
 *  step with BOX_W, BOX_H, GRID_LON, GRID_LAT there. */
export const BOX_W = 0.0065;
export const BOX_H = 0.0035;
export const GRID_LON = 0.003;
export const GRID_LAT = 0.0015;

const r5 = (x: number) => Math.round(x * 1e5) / 1e5;

export function draftBox(p: LatLon): [number, number, number, number] {
  const cx = Math.round(p.lon / GRID_LON) * GRID_LON;
  const cy = Math.round(p.lat / GRID_LAT) * GRID_LAT;
  return [r5(cx - BOX_W / 2), r5(cy - BOX_H / 2), r5(cx + BOX_W / 2), r5(cy + BOX_H / 2)];
}

/** Metres from the point to the nearest edge of the box, negative outside (intake.py margin_m). */
export function marginM(box: [number, number, number, number], p: LatLon): number {
  const [w, s, e, n] = box;
  const kx = 111_320 * Math.cos((p.lat * Math.PI) / 180);
  return Math.min((p.lon - w) * kx, (e - p.lon) * kx, (p.lat - s) * 110_540, (n - p.lat) * 110_540);
}

/** The modelled place whose box holds the point with room to spare (intake.py find_place, 60 m). */
export function placeFor<T extends { box: [number, number, number, number] }>(places: T[], p: LatLon, minMarginM = 60): T | null {
  let best: { m: number; place: T } | null = null;
  for (const place of places) {
    const m = marginM(place.box, p);
    if (m >= minMarginM && (!best || m > best.m)) best = { m, place };
  }
  return best?.place ?? null;
}

const NOT_LOWER_48 = new Set(["AK", "HI", "PR", "VI", "GU", "AS", "MP"]);

/** The lower 48 states and DC. The census state wins when it answered; the box
 *  is the fallback (it takes in a sliver of Canada and Mexico, which the
 *  address search never returns). */
export function inLower48(p: LatLon, stateAbbr: string | null): boolean {
  if (stateAbbr) return !NOT_LOWER_48.has(stateAbbr.toUpperCase());
  return p.lat >= 24.4 && p.lat <= 49.5 && p.lon >= -124.9 && p.lon <= -66.8;
}

/** Hilly enough that heat's night air will drain downhill in ways HeatSim's
 *  single-layer canopy leaves out (HeatSim canopy.py: "complex terrain (no
 *  elevation or drainage flow)"). HeatSim names no threshold; 100 m (about
 *  330 ft) across the square kilometre is ours, chosen so a river bluff or a
 *  hill town is flagged and a gently rolling suburb is not. */
export const HILLY_FT = 330;

const OSM = "© OpenStreetMap contributors";

const n = (v: number) => v.toLocaleString("en-US");

/** One line from the public record: the most telling fact we have, in the
 *  record's own terms. Order: a FEMA flood zone that is in the 1%-a-year
 *  area, then insurance claims on record, then storm tracks, then FEMA's
 *  highest-rated hazard for the tract. Never a model number. */
export function teaserOf(i: CoverageInput): CoverageResult["teaser"] {
  if (i.zone?.sfha) {
    return {
      line: `FEMA maps part of this block inside its 1%-a-year flood area (Zone ${i.zone.code}).`,
      source: "FEMA National Flood Hazard Layer",
    };
  }
  if (i.claims && i.claims.total > 0) {
    const years =
      i.claims.firstYear && i.claims.lastYear
        ? i.claims.firstYear === i.claims.lastYear
          ? ` in ${i.claims.firstYear}`
          : `, ${i.claims.firstYear} to ${i.claims.lastYear}`
        : "";
    const count = `${n(i.claims.total)}${i.claims.atLeast ? " or more" : ""}`;
    const what = i.claims.total === 1 && !i.claims.atLeast ? "flood insurance claim" : "flood insurance claims";
    const zoneNote = i.zone && !i.zone.sfha ? `, though FEMA's map puts this block outside its 1%-a-year flood area` : "";
    return {
      line: `FEMA has ${count} ${what} on record in this census tract${years}${zoneNote}.`,
      source: "FEMA, National Flood Insurance Program claims (OpenFEMA)",
    };
  }
  if (i.storms && i.storms.total > 0) {
    const h = i.storms.hurricanes;
    return {
      line: `${n(i.storms.total)} tropical storm and hurricane tracks have passed within ${i.storms.radiusKm} km of here${
        h > 0 ? `, ${n(h)} of them at hurricane strength nearby` : ""
      }.`,
      source: `NOAA IBTrACS (${i.storms.record})`,
    };
  }
  if (i.topRisk) {
    return {
      line: `Of the 18 hazards FEMA rates for this census tract, ${i.topRisk.hazard.toLowerCase()} rates highest: "${i.topRisk.rating}".`,
      source: "FEMA National Risk Index",
    };
  }
  return null;
}

function hazardLines(i: CoverageInput, flood: HazardState): HazardLine[] {
  const hilly = i.reliefFt !== null && i.reliefFt >= HILLY_FT;
  const coastal = !!i.coastal && i.coastal.rank > 0;
  const heatNotes = [
    hilly ? `the ground here rises about ${n(Math.round(i.reliefFt! / 10) * 10)} ft across a square kilometer (0.4 sq mi), and the heat model does not follow cool air draining downhill at night` : null,
    coastal ? "on a coast, sea breezes can cool an afternoon in ways the heat model does not follow" : null,
  ].filter(Boolean) as string[];
  const fireLow = i.wildfire !== null && i.wildfire.rank <= 2;
  return [
    {
      id: "flood",
      name: "Flood",
      state: flood,
      line:
        flood === "out"
          ? "USGS has no 3 ft (1 m) lidar survey here yet. Without it the flood model cannot see curbs, yards or the step at your door."
          : i.lidar.answer === "yes"
            ? "USGS has a 3 ft (1 m) lidar survey here, so the flood model sees the street, the curbs and the yard."
            : "We confirm the 3 ft (1 m) lidar survey before we start. USGS did not answer just now.",
    },
    {
      id: "heat",
      name: "Heat",
      state: heatNotes.length ? "note" : "in",
      line: heatNotes.length
        ? `Runs here. The report says where it is less sure: ${heatNotes.join("; ")}.`
        : "Runs here, street by street, hour by hour on a hot day.",
    },
    {
      id: "ground",
      name: "Ground movement",
      state: "in",
      line: "Read from satellite radar, which passes over all of the US. Thick tree cover can leave gaps; the report says where.",
    },
    {
      id: "wind",
      name: "Wind",
      state: "in",
      line: "Storm gusts from NOAA's weather station record, then wind between the buildings on your street.",
    },
    {
      id: "fire",
      name: "Wildfire",
      state: fireLow ? "note" : "in",
      line: fireLow
        ? `${i.wildfire!.rank === 0 ? "FEMA gives this tract no wildfire rating" : `FEMA rates wildfire for this tract "${i.wildfire!.rating}"`}. The report says plainly if fire cannot reach the land around the house.`
        : i.wildfire
          ? `FEMA rates wildfire for this tract "${i.wildfire.rating}", so the report follows fire across the land around the house.`
          : "The report follows fire across the land around the house where wildfire can reach it.",
    },
  ];
}

export function decide(i: CoverageInput, deliveryDays: number): CoverageResult {
  const teaser = teaserOf(i);
  const checked = [
    `Where: ${i.stateAbbr ? `${i.stateAbbr}, from the US Census Bureau` : "the address search's point"}`,
    `3 ft (1 m) lidar: ${i.lidar.answer === "not checked" ? "USGS did not answer" : i.lidar.answer === "yes" ? "USGS lists a survey here" : "USGS lists none here"}`,
    `Ground relief across a square kilometer (0.4 sq mi): ${i.reliefFt === null ? "USGS did not answer" : `${n(Math.round(i.reliefFt))} ft`}`,
    `FEMA wildfire rating: ${i.wildfire?.rating ?? "not known"}`,
    ...(i.use && i.use.kind !== "not_home" ? [`What is here: ${i.use.kind === "not_checked" ? "OpenStreetMap did not answer" : `${i.use.reason} (${OSM})`}`] : []),
  ];
  const base = { where: i.where, teaser, checked };

  // Kyle, 29 Nov 2026: say only "yes, we can model this" or "no, not yet,
  // because of data limits; we're working on it and will reach out", and point
  // a "no" to the free public record. Whether the place is already modelled
  // stays internal (verdict "yes" vs "new_place") and is never shown.
  const NO_NEXT =
    "We're working on it. Leave your email below and we'll write when we can model it. Until then, the free public record for this block is yours to read.";

  if (!inLower48(i.point, i.stateAbbr)) {
    return {
      ...base,
      verdict: "no",
      headline: "No, we can't model this area yet.",
      detail:
        "It's a data limit: the national radar rain record and land cover map our flood model needs stop at the lower 48 states.",
      hazards: [],
      timing: NO_NEXT,
      canOrder: false,
    };
  }

  // Homes only (Kyle, 30 Nov 2026). Only a clear "not a home" stops here;
  // an unclear building goes through and the order runner shows Kyle the flag.
  if (i.use?.kind === "not_home") {
    return {
      ...base,
      checked: [...checked, `What is here: ${i.use.reason} (${OSM})`],
      verdict: "not_home",
      useTag: i.use.tag,
      headline: "We only cover homes right now.",
      detail: `${i.use.reason} The report is built for one home and the people buying or living in it. Schools, campuses, offices and other sites need a different study, and we'd like to hear about yours.`,
      hazards: [],
      timing: "Tell us about your project below and we'll write back. If this is a home and the map is wrong, say so and we'll look at it ourselves.",
      canOrder: false,
    };
  }

  if (i.lidar.answer === "no") {
    return {
      ...base,
      verdict: "no",
      headline: "No, we can't model this area yet.",
      detail:
        "It's a data limit: USGS has no 3 ft (1 m) lidar survey here yet, and our flood model needs one to see the ground the way water does. USGS adds new surveys every year.",
      hazards: hazardLines(i, "out"),
      timing: NO_NEXT,
      canOrder: false,
    };
  }

  const hazards = hazardLines(i, "in");
  const timing = `Ready within ${deliveryDays} working days, or you pay nothing.`;
  if (i.lidar.answer === "not checked") {
    return {
      ...base,
      verdict: "unknown",
      headline: "Yes, we can very likely model this house.",
      detail:
        "Everything we checked says yes, but the USGS lidar index did not answer just now. We confirm it before we start. If it is missing, we tell you and charge nothing.",
      hazards,
      timing,
      canOrder: true,
    };
  }

  return {
    ...base,
    verdict: i.modelledPlace ? "yes" : "new_place",
    headline: "Yes, we can model this house.",
    detail: "The data our models need is all here: USGS lidar for the ground, building outlines, the storm record and satellite radar.",
    hazards,
    timing,
    canOrder: true,
  };
}
