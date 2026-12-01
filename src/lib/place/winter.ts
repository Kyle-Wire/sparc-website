// Snowstorms NOAA rated for the climate region a place is in, and the paths of
// the low-pressure centers that drove them.
//
// Two sources, kept apart in every word the page prints:
// - NOAA's Regional Snowfall Index (RSI): the storm list, dates and the 1-to-5
//   category for each region, as NCEI publishes them
//   (https://www.ncei.noaa.gov/access/monitoring/rsi/). RSI weighs snowfall
//   area and depth by how many people live under it, region by region, so it
//   rates the storm's impact on the region, not the snow at one address.
// - The track: drawn by SPARC Labs from ERA5 sea-level pressure maps
//   (scripts/winter-tracks/build_winter_tracks.py), 1940 onward. NOAA publishes
//   no track for these storms. The pressure is ERA5's value at the low's center.
//
// The data file is built by that script and committed; its manifest records the
// NCEI snapshot hash and the storms it could not track.
//
// Regions are NCEI's U.S. climate regions (Karl and Koss 1984), from
// https://www.ncei.noaa.gov/access/monitoring/reference-maps/us-climate-regions.
// RSI covers six of the nine; the Northwest, West and Southwest, Alaska, Hawaii
// and the territories have no RSI ratings.

import data from "@/data/winter-storm-tracks.json";
import manifest from "@/data/winter-storm-tracks.manifest.json";
import ratings from "@/data/winter-storm-ratings.json";
import { pressureClass, runsOf, type PressureClass, type Run } from "./intensity";

export type RsiRegion = "northeast" | "southeast" | "ohio-valley" | "upper-midwest" | "south" | "northern-rockies-and-plains";

export const REGION_NAMES: Record<RsiRegion, string> = {
  northeast: "Northeast",
  southeast: "Southeast",
  "ohio-valley": "Ohio Valley",
  "upper-midwest": "Upper Midwest",
  south: "South",
  "northern-rockies-and-plains": "Northern Rockies and Plains",
};

/** NCEI's words for each RSI category (same page as above). */
export const RSI_WORDS = ["", "Notable", "Significant", "Major", "Crippling", "Extreme"] as const;

/** Census state FIPS -> NCEI climate region, for the six regions RSI rates. */
const STATE_REGION: Record<string, RsiRegion> = {
  // Northeast
  "09": "northeast", "10": "northeast", "23": "northeast", "24": "northeast", "25": "northeast", "33": "northeast",
  "34": "northeast", "36": "northeast", "42": "northeast", "44": "northeast", "50": "northeast",
  // The District of Columbia is not on NCEI's list. It sits inside Maryland's
  // borders, so it takes Maryland's region.
  "11": "northeast",
  // Upper Midwest
  "19": "upper-midwest", "26": "upper-midwest", "27": "upper-midwest", "55": "upper-midwest",
  // Ohio Valley
  "17": "ohio-valley", "18": "ohio-valley", "21": "ohio-valley", "29": "ohio-valley", "39": "ohio-valley",
  "47": "ohio-valley", "54": "ohio-valley",
  // Southeast
  "01": "southeast", "12": "southeast", "13": "southeast", "37": "southeast", "45": "southeast", "51": "southeast",
  // Northern Rockies and Plains
  "30": "northern-rockies-and-plains", "31": "northern-rockies-and-plains", "38": "northern-rockies-and-plains",
  "46": "northern-rockies-and-plains", "56": "northern-rockies-and-plains",
  // South
  "05": "south", "20": "south", "22": "south", "28": "south", "40": "south", "48": "south",
};

export function regionOfState(stateFips: string): RsiRegion | null {
  return STATE_REGION[stateFips] ?? null;
}

/** [lat, lon, hPa, yyyymmddhh] */
type TrackPoint = [number, number, number, number];

interface TrackedStorm {
  id: string;
  beg: number;
  end: number;
  rated: { r: RsiRegion; cat: number; rsi: number }[];
  minHpa: number;
  drop24: number;
  bomb: boolean;
  fit: number;
  p: TrackPoint[];
}

const TRACKED = new Map((data as unknown as { storms: TrackedStorm[] }).storms.map((s) => [s.id, s]));

/** Every rating NOAA published: [region, begin yyyymmdd, end yyyymmdd, category, RSI]. */
const RATINGS = (ratings as unknown as { r: [RsiRegion, number, number, number, number][] }).r;

/** Below this share of the storm's 6-hourly steps near the rated region, the
 *  low we picked may not be the one that made the snow, so it is not drawn. */
export const MIN_FIT = 0.25;

/** Only the strongest storms are drawn, Category 3 to 5 and at most DRAW_MAX of
 *  them: a region has dozens of rated storms and the map would be a tangle.
 *  All of them are counted and dotted in the card. */
export const DRAW_FROM_CATEGORY = 3;
export const DRAW_MAX = 12;

export interface RegionStorm {
  id: string;
  /** e.g. "12-15 Mar 1993" */
  dates: string;
  year: number;
  category: number;
  rsi: number;
  /** Deepest central pressure on our track, hPa, or null when there is no track. */
  minHpa: number | null;
  bomb: boolean;
  /** Why there is no track, when there is none. */
  noTrack: "before-1940" | "not-found" | "weak-fit" | null;
  runs: Run<PressureClass>[];
}

export interface RegionStorms {
  region: RsiRegion;
  regionName: string;
  total: number;
  /** Every storm rated for the region, oldest first. */
  all: RegionStorm[];
  byCategory: number[];
  /** The strongest storms since 1940 with a track, Category 3 or more, at most DRAW_MAX. */
  drawn: RegionStorm[];
  strongest: RegionStorm[];
  recent: RegionStorm[];
  /** Ratings before 1940 (no pressure maps) and rated storms we could not track. */
  untracked: { before1940: number; notFound: number; weakFit: number };
  record: string;
  ratingsSource: string;
  trackCredit: string;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function dateSpan(beg: number, end: number): string {
  const y1 = Math.floor(beg / 10000), m1 = Math.floor(beg / 100) % 100, d1 = beg % 100;
  const y2 = Math.floor(end / 10000), m2 = Math.floor(end / 100) % 100, d2 = end % 100;
  if (y1 !== y2) return `${d1} ${MONTHS[m1 - 1]} ${y1} to ${d2} ${MONTHS[m2 - 1]} ${y2}`;
  if (m1 !== m2) return `${d1} ${MONTHS[m1 - 1]} to ${d2} ${MONTHS[m2 - 1]} ${y1}`;
  return `${d1}-${d2} ${MONTHS[m1 - 1]} ${y1}`;
}

/**
 * The track as drawn: each inner point averaged 1-2-1 with its neighbours.
 * The low's center is the lowest 0.25-degree grid cell, which hops between
 * cells and between twin centers; the light average takes out that zigzag
 * without moving the path. Pressure classes are the point's own, unsmoothed.
 */
function smoothed(p: TrackPoint[]): { lon: number; lat: number; c: PressureClass }[] {
  return p.map((q, i) => {
    const a = p[i - 1];
    const b = p[i + 1];
    const lat = a && b ? (a[0] + 2 * q[0] + b[0]) / 4 : q[0];
    const lon = a && b ? (a[1] + 2 * q[1] + b[1]) / 4 : q[1];
    return { lon: Math.round(lon * 100) / 100, lat: Math.round(lat * 100) / 100, c: pressureClass(q[2]) };
  });
}

function storm(beg: number, end: number, category: number, rsi: number): RegionStorm {
  const id = `${beg}-${end}`;
  const t = TRACKED.get(id);
  let noTrack: RegionStorm["noTrack"] = null;
  if (beg < 19400101) noTrack = "before-1940";
  else if (!t) noTrack = "not-found";
  else if (t.fit < MIN_FIT) noTrack = "weak-fit";
  const runs = noTrack || !t ? [] : runsOf(smoothed(t.p));
  return {
    id,
    dates: dateSpan(beg, end),
    year: Math.floor(beg / 10000),
    category,
    rsi,
    minHpa: noTrack ? null : (t?.minHpa ?? null),
    bomb: !noTrack && !!t?.bomb,
    noTrack,
    runs,
  };
}

export function winterStormsFor(region: RsiRegion): RegionStorms {
  const mine = RATINGS.filter((r) => r[0] === region).map((r) => storm(r[1], r[2], r[3], r[4]));
  const byCategory = [0, 0, 0, 0, 0, 0];
  for (const s of mine) byCategory[s.category]++;
  const drawn = mine
    .filter((s) => s.category >= DRAW_FROM_CATEGORY && s.runs.length > 0)
    .sort((a, b) => b.rsi - a.rsi)
    .slice(0, DRAW_MAX);
  const strongest = [...mine].sort((a, b) => b.rsi - a.rsi).slice(0, 5);
  const recent = [...mine].sort((a, b) => b.id.localeCompare(a.id)).slice(0, 5);
  return {
    region,
    regionName: REGION_NAMES[region],
    total: mine.length,
    all: mine,
    byCategory,
    drawn,
    strongest,
    recent,
    untracked: {
      before1940: mine.filter((s) => s.noTrack === "before-1940").length,
      notFound: mine.filter((s) => s.noTrack === "not-found").length,
      weakFit: mine.filter((s) => s.noTrack === "weak-fit").length,
    },
    record: manifest.ratings.record,
    ratingsSource: manifest.ratings.publisher,
    trackCredit: manifest.tracks.credit,
  };
}
