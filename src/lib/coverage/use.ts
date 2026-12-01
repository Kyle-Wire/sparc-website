// Is this a home? The homes-only check of the address check and the order guard.
//
// Kyle, 30 Nov 2026: "if a person or lets say a university tries to be sneaky
// and run the program for the whole school, we need to have a way to block
// that ... sorry, we only support residential properties at this moment,
// inquire for more info." The report is made for a home buyer or owner.
//
// Why OpenStreetMap and not zoning: zoning is set city by city, there is no
// open national zoning map, and city zoning files carry each city's own terms
// (the site uses only open data that allows commercial use, and none of the
// City of Philadelphia's). OpenStreetMap tags what a building IS (house,
// apartments, school, hospital, office) and the grounds it sits in (a
// university campus, a hospital site, an airport), across the whole US, under
// the Open Database License, which allows commercial use with credit
// (https://www.openstreetmap.org/copyright).
//
// Four answers, and only one of them refuses:
//   not_home   clearly not a home: inside a campus, school, hospital, prison,
//              base or airport, or in a building tagged as one, or as an
//              office, factory, warehouse, church, hotel and the like.
//              The check says "We only cover homes right now" and offers a
//              project inquiry; the order guard refuses.
//   home       a house, apartment or other home is tagged at the point, or
//              the nearest building is untagged inside residential land.
//   unclear    tags that a home can share: a shop or "commercial" building
//              (many corner row houses have a flat over a shop), or a plain
//              building on commercial or industrial land. Goes through; the
//              order runner shows Kyle the flag.
//   unmapped   OpenStreetMap has no building or land use here (common in the
//              country). Goes through, noted.
//   not_checked  the lookup failed. Goes through, noted. Never a refusal.
//
// Privacy: Overpass (OpenStreetMap's query service) is asked for a box about
// 260 m across around the rounded block, the same block the site's URLs
// carry, never the address or the exact point. The building at the exact
// point is picked here, in memory, and the point is not kept.

import type { LatLon } from "../place/coords";

export type UseKind = "home" | "not_home" | "unclear" | "unmapped" | "not_checked";

export interface UseAnswer {
  kind: UseKind;
  /** Plain words: what was found, naming the OpenStreetMap tag. */
  reason: string;
  /** The tag that decided it, e.g. "amenity=university", or null. */
  tag: string | null;
}

export const OSM_CREDIT = "© OpenStreetMap contributors (ODbL)";

/** Half-width of the box asked for, degrees (~130 m north-south). */
export const BOX_HALF = 0.0012;
/** A building whose outline is this close to the point is "at" the point (geocoded points fall on the street side of the house). */
export const NEAR_M = 30;

// --- tags ------------------------------------------------------------------

/** building=* values that are homes. */
const HOME_BUILDINGS = new Set([
  "house", "detached", "semidetached_house", "semi", "terrace", "residential", "apartments", "bungalow",
  "cabin", "farm", "static_caravan", "houseboat", "duplex", "townhouse", "row_house", "triplex", "home", "villa",
]);

/** building=* values that are clearly not a home. */
const NOT_HOME_BUILDINGS: Record<string, string> = {
  university: "a university building", college: "a college building", school: "a school", kindergarten: "a school",
  dormitory: "a dormitory", hospital: "a hospital", office: "an office building", industrial: "an industrial building",
  warehouse: "a warehouse", manufacture: "a factory", factory: "a factory", government: "a government building",
  civic: "a civic building", public: "a public building", church: "a church", cathedral: "a church", chapel: "a church",
  mosque: "a mosque", synagogue: "a synagogue", temple: "a temple", religious: "a place of worship",
  fire_station: "a fire station", military: "a military building", prison: "a prison", train_station: "a station",
  transportation: "a transport building", hangar: "a hangar", stadium: "a stadium", sports_hall: "a sports hall",
  hotel: "a hotel", supermarket: "a supermarket", parking: "a parking garage", data_center: "a data center",
};

/** building=* values a home can share (a flat over a shop). */
const MIXED_BUILDINGS = new Set(["commercial", "retail", "mixed_use", "kiosk"]);

/** Outbuildings: never "the building" at an address. */
const OUTBUILDINGS = new Set(["garage", "garages", "shed", "carport", "roof", "greenhouse", "hut", "barn", "stable", "construction", "ruins"]);

/** Grounds a home is not inside (amenity, landuse, aeroway, military). */
const CAMPUS: Record<string, string> = {
  "amenity=university": "a university campus",
  "amenity=college": "a college campus",
  "amenity=school": "school grounds",
  "amenity=kindergarten": "school grounds",
  "amenity=hospital": "a hospital site",
  "amenity=prison": "a prison",
  "landuse=education": "school or college grounds",
  "landuse=military": "a military site",
  "aeroway=aerodrome": "an airport",
};

/** Land a home can sit in but often does not. */
const MIXED_LAND = new Set(["commercial", "retail", "industrial", "institutional"]);

// --- the question ------------------------------------------------------------

/** The Overpass query: every building and use polygon touching the box, plus
 *  the use polygons that enclose the block centre (a big campus can have no
 *  corner inside the box). Asked with the rounded block only. */
export function overpassQuery(block: LatLon): string {
  const s = (block.lat - BOX_HALF).toFixed(4);
  const n = (block.lat + BOX_HALF).toFixed(4);
  const kx = BOX_HALF / Math.cos((block.lat * Math.PI) / 180);
  const w = (block.lon - kx).toFixed(4);
  const e = (block.lon + kx).toFixed(4);
  const bb = `(${s},${w},${n},${e})`;
  const use = `[~"^(amenity|landuse|aeroway|military)$"~"."]`;
  return [
    "[out:json][timeout:8];",
    `is_in(${block.lat.toFixed(4)},${block.lon.toFixed(4)})->.a;`,
    'area.a[~"^(amenity|landuse|aeroway|military)$"~"."]->.u;',
    "(",
    "  way(pivot.u); relation(pivot.u);",
    `  way[building]${bb}; relation[building]${bb};`,
    `  way${use}${bb}; relation${use}${bb};`,
    ");",
    "out geom;",
  ].join("\n");
}

// --- geometry ------------------------------------------------------------

export interface OsmElement {
  type: "way" | "relation" | "node";
  id: number;
  tags?: Record<string, string>;
  geometry?: { lat: number; lon: number }[];
  members?: { type: string; role: string; geometry?: { lat: number; lon: number }[] }[];
}

type Ring = [number, number][]; // [lon, lat]

/** Closed rings of a way or a multipolygon relation (outer and inner alike:
 *  even-odd point-in-polygon handles holes). Member ways are joined end to end. */
export function ringsOf(el: OsmElement): Ring[] {
  if (el.type === "way") {
    const g = el.geometry?.map((p) => [p.lon, p.lat] as [number, number]) ?? [];
    return g.length >= 4 ? [g] : [];
  }
  if (el.type !== "relation" || !el.members) return [];
  const parts: Ring[] = el.members
    .filter((m) => m.type === "way" && m.geometry && m.geometry.length >= 2)
    .map((m) => m.geometry!.map((p) => [p.lon, p.lat] as [number, number]));
  const same = (a: [number, number], b: [number, number]) => a[0] === b[0] && a[1] === b[1];
  const rings: Ring[] = [];
  while (parts.length) {
    let ring = parts.shift()!;
    let grew = true;
    while (!same(ring[0], ring[ring.length - 1]) && grew) {
      grew = false;
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        const end = ring[ring.length - 1];
        if (same(end, p[0])) ring = ring.concat(p.slice(1));
        else if (same(end, p[p.length - 1])) ring = ring.concat([...p].reverse().slice(1));
        else continue;
        parts.splice(i, 1);
        grew = true;
        break;
      }
    }
    if (ring.length >= 4 && same(ring[0], ring[ring.length - 1])) rings.push(ring);
  }
  return rings;
}

export function inside(rings: Ring[], p: LatLon): boolean {
  let c = false;
  for (const r of rings) {
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i];
      const [xj, yj] = r[j];
      if (yi > p.lat !== yj > p.lat && p.lon < ((xj - xi) * (p.lat - yi)) / (yj - yi) + xi) c = !c;
    }
  }
  return c;
}

/** Metres from the point to the nearest edge of the rings (0 inside). */
export function distanceM(rings: Ring[], p: LatLon): number {
  if (inside(rings, p)) return 0;
  const kx = 111_320 * Math.cos((p.lat * Math.PI) / 180);
  const ky = 110_540;
  let best = Infinity;
  for (const r of rings) {
    for (let i = 1; i < r.length; i++) {
      const ax = (r[i - 1][0] - p.lon) * kx, ay = (r[i - 1][1] - p.lat) * ky;
      const bx = (r[i][0] - p.lon) * kx, by = (r[i][1] - p.lat) * ky;
      const dx = bx - ax, dy = by - ay;
      const len = dx * dx + dy * dy;
      const t = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0;
      best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
    }
  }
  return best;
}

// --- the answer ---------------------------------------------------------

function campusTag(tags: Record<string, string>): string | null {
  for (const k of ["amenity", "landuse", "aeroway"]) {
    const t = `${k}=${tags[k]}`;
    if (tags[k] && CAMPUS[t]) return t;
  }
  if (tags.military && tags.military !== "no") return "landuse=military";
  return null;
}

/**
 * Decide from Overpass's elements and the exact point. Pure: the tests feed
 * it hand-made elements.
 */
export function classifyUse(elements: OsmElement[], p: LatLon): UseAnswer {
  const shapes = elements
    .filter((e) => e.tags)
    .map((e) => ({ tags: e.tags!, rings: ringsOf(e) }))
    .filter((s) => s.rings.length);

  // 1. Grounds that hold the point.
  const grounds = shapes.filter((s) => !s.tags.building && inside(s.rings, p));
  for (const g of grounds) {
    const t = campusTag(g.tags);
    if (t) return { kind: "not_home", tag: t, reason: `OpenStreetMap maps this spot inside ${CAMPUS[t]}${g.tags.name ? ` (${g.tags.name})` : ""}.` };
  }

  // 2. The building at the point: the one it is in, else the nearest within NEAR_M.
  const buildings = shapes
    .filter((s) => s.tags.building && !OUTBUILDINGS.has(s.tags.building))
    .map((s) => ({ ...s, d: distanceM(s.rings, p) }))
    .filter((s) => s.d <= NEAR_M)
    .sort((a, b) => a.d - b.d);
  const homeNear = buildings.find((b) => HOME_BUILDINGS.has(b.tags.building));
  const b = buildings[0];
  const land = grounds.find((g) => g.tags.landuse)?.tags.landuse ?? null;

  if (b) {
    const v = b.tags.building;
    const tag = `building=${v}`;
    const named = b.tags.name ? ` (${b.tags.name})` : "";
    const onBuilding = campusTag(b.tags);
    if (onBuilding && b.d === 0) {
      return { kind: "not_home", tag: onBuilding, reason: `OpenStreetMap maps the building here as ${CAMPUS[onBuilding]}${named}.` };
    }
    if (HOME_BUILDINGS.has(v)) return { kind: "home", tag, reason: `OpenStreetMap maps the building here as a home (${tag}).` };
    if (NOT_HOME_BUILDINGS[v]) {
      // In the building, or the nearest one with no home beside it: refuse.
      // Next to a home: the point may sit between them, so only flag.
      if (b.d === 0 || !homeNear) {
        return { kind: "not_home", tag, reason: `OpenStreetMap maps the building here as ${NOT_HOME_BUILDINGS[v]}${named}.` };
      }
      return { kind: "home", tag: `building=${homeNear.tags.building}`, reason: `A home is mapped here, beside ${NOT_HOME_BUILDINGS[v]}.` };
    }
    if (homeNear) return { kind: "home", tag: `building=${homeNear.tags.building}`, reason: `OpenStreetMap maps a home here (building=${homeNear.tags.building}).` };
    if (MIXED_BUILDINGS.has(v)) {
      return { kind: "unclear", tag, reason: `OpenStreetMap maps the building here as ${v.replace("_", " ")}; it may have a home above or behind.` };
    }
    // building=yes and other plain tags: the land decides.
    if (land === "residential") return { kind: "home", tag: "landuse=residential", reason: "An untagged building in land OpenStreetMap maps as residential." };
    if (land && MIXED_LAND.has(land)) return { kind: "unclear", tag: `landuse=${land}`, reason: `An untagged building in land OpenStreetMap maps as ${land}.` };
    return { kind: "unclear", tag, reason: "OpenStreetMap maps a building here but not what it is used for." };
  }

  if (land === "residential") return { kind: "home", tag: "landuse=residential", reason: "OpenStreetMap maps this land as residential." };
  if (land && MIXED_LAND.has(land)) return { kind: "unclear", tag: `landuse=${land}`, reason: `No building is mapped here, in land OpenStreetMap maps as ${land}.` };
  return { kind: "unmapped", tag: null, reason: "OpenStreetMap has no building or land use mapped here." };
}

// --- the lookup -----------------------------------------------------------

/** Overpass servers, asked at once; the first good answer wins. The main
 *  server timed out on every live /check in the 1 Dec test order, so one
 *  server is not enough. OVERPASS_URLS (comma list) overrides; OVERPASS_URL
 *  is still read for one server. */
export const OVERPASS_URLS: string[] = (process.env.OVERPASS_URLS || process.env.OVERPASS_URL ||
  "https://overpass-api.de/api/interpreter,https://overpass.private.coffee/api/interpreter")
  .split(",").map((u) => u.trim()).filter(Boolean);
export const OVERPASS_URL = OVERPASS_URLS[0];

async function askOne(url: string, query: string, signal: AbortSignal): Promise<OsmElement[]> {
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
      "User-Agent": "SPARCLabs-AddressCheck/1.0 (+https://sparclabs.co)",
    },
    body: `data=${encodeURIComponent(query)}`,
    signal,
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`overpass ${res.status}`);
  const j = (await res.json()) as { elements?: OsmElement[]; remark?: string };
  if (!Array.isArray(j.elements) || (j.remark && /error|timed out/i.test(j.remark))) throw new Error("overpass remark");
  return j.elements;
}

/**
 * Ask Overpass about the block and classify the exact point (which never
 * leaves this server). Every server in OVERPASS_URLS is asked at once and the
 * first good answer wins; the rest are cancelled. Any failure is
 * "not_checked", never a refusal.
 */
export async function landUseAt(block: LatLon, point: LatLon, ms = 9_000, urls: string[] = OVERPASS_URLS): Promise<UseAnswer> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  const query = overpassQuery(block);
  try {
    const t0 = Date.now();
    const asks = urls.map((u) =>
      askOne(u, query, ctl.signal).catch((e: unknown) => {
        // Why a server failed, for the runtime logs: host, reason and time only, never the place.
        console.warn(`[use] ${new URL(u).host} failed after ${Date.now() - t0} ms: ${e instanceof Error ? e.message : String(e)}`);
        throw e;
      }),
    );
    const elements = await Promise.any(asks);
    return classifyUse(elements, point);
  } catch {
    return { kind: "not_checked", tag: null, reason: "OpenStreetMap's query service did not answer just now." };
  } finally {
    clearTimeout(timer);
    ctl.abort();
  }
}
