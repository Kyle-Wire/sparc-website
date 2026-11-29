/**
 * The live layer of the home page (CHI docs/product/HOME-PORTAL.md §4b): today's
 * official forecasts, read for the house's area. Pure parsers, so they are tested
 * without a network (live.test.ts); src/lib/live/feeds.ts does the asking.
 *
 * Every number keeps its own name. The National Weather Service's "apparent
 * temperature" is its feels-like (heat index in warm weather, wind chill in cold);
 * it is not the report's thermal comfort (PET) and not a surface temperature, so
 * the page never calls it either. US units first: °F, mph, inches, feet.
 */

export interface Hour {
  /** Start of the hour, ms since 1970 (UTC). */
  t: number;
  airF: number | null;
  feelsF: number | null;
  windMph: number | null;
  gustMph: number | null;
  /** Direction the wind comes FROM, degrees. */
  dirDeg: number | null;
}

/** NWS rain amounts come in blocks (usually 6 h). */
export interface RainBlock {
  t: number;
  hours: number;
  inches: number;
}

export interface Forecast {
  updated: string | null;
  hours: Hour[];
  rain: RainBlock[];
}

export interface Gauge {
  lid: string;
  name: string;
  /** Straight-line distance from the house's area, miles. */
  miles: number;
  observedFt: number | null;
  observedAt: string | null;
  observedCategory: string;
  forecastFt: number | null;
  forecastAt: string | null;
  forecastCategory: string | null;
  tidal: boolean;
}

export interface Alert {
  event: string;
  severity: string;
  headline: string;
  ends: string | null;
  sender: string;
}

const HOUR = 3_600_000;
const cToF = (c: number) => (c * 9) / 5 + 32;
const kmhToMph = (k: number) => k / 1.609344;
const mmToIn = (m: number) => m / 25.4;

/** ISO 8601 duration as hours: "PT1H", "PT6H", "P1DT6H", "P7DT13H". */
export function durationHours(d: string): number {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?$/.exec(d);
  if (!m) return 1;
  return Number(m[1] ?? 0) * 24 + Number(m[2] ?? 0) + Number(m[3] ?? 0) / 60;
}

type GridSeries = { uom?: string; values?: { validTime: string; value: number | null }[] };

/** A gridded series, spread to one value per hour from `from` for `n` hours. */
function hourly(s: GridSeries | undefined, from: number, n: number, conv: (v: number) => number): (number | null)[] {
  const out: (number | null)[] = new Array(n).fill(null);
  for (const { validTime, value } of s?.values ?? []) {
    if (value == null) continue;
    const [start, dur] = validTime.split("/");
    const t0 = Date.parse(start);
    const len = Math.max(1, Math.round(durationHours(dur ?? "PT1H")));
    for (let k = 0; k < len; k++) {
      const i = Math.round((t0 + k * HOUR - from) / HOUR);
      if (i >= 0 && i < n) out[i] = conv(value);
    }
  }
  return out;
}

const conv = (uom: string | undefined, kind: "temp" | "speed"): ((v: number) => number) => {
  if (kind === "temp") return uom?.endsWith("degF") ? (v) => v : cToF;
  return uom?.endsWith("mi_h-1") ? (v) => v : uom?.endsWith("m_s-1") ? (v) => v * 2.236936 : kmhToMph;
};

/**
 * The NWS gridpoint forecast (api.weather.gov/gridpoints/{office}/{x},{y}) as
 * the next `n` hours from the hour containing `now`, plus its rain blocks.
 */
export function parseGrid(json: unknown, now: number, n = 48): Forecast {
  const p = ((json as { properties?: Record<string, unknown> })?.properties ?? {}) as Record<string, GridSeries | string>;
  const from = Math.floor(now / HOUR) * HOUR;
  const g = (k: string) => (typeof p[k] === "object" ? (p[k] as GridSeries) : undefined);
  const air = hourly(g("temperature"), from, n, conv(g("temperature")?.uom, "temp"));
  const feels = hourly(g("apparentTemperature"), from, n, conv(g("apparentTemperature")?.uom, "temp"));
  const wind = hourly(g("windSpeed"), from, n, conv(g("windSpeed")?.uom, "speed"));
  const gust = hourly(g("windGust"), from, n, conv(g("windGust")?.uom, "speed"));
  const dir = hourly(g("windDirection"), from, n, (v) => v);
  const hours: Hour[] = air.map((a, i) => ({ t: from + i * HOUR, airF: a, feelsF: feels[i], windMph: wind[i], gustMph: gust[i], dirDeg: dir[i] }));
  const qpf = g("quantitativePrecipitation");
  const toIn = qpf?.uom?.endsWith(":in") ? (v: number) => v : mmToIn;
  const rain: RainBlock[] = [];
  for (const { validTime, value } of qpf?.values ?? []) {
    if (value == null) continue;
    const [start, dur] = validTime.split("/");
    const t = Date.parse(start), hrs = durationHours(dur ?? "PT6H");
    if (t + hrs * HOUR <= from || t >= from + n * HOUR) continue;
    rain.push({ t, hours: hrs, inches: toIn(value) });
  }
  return { updated: typeof p.updateTime === "string" ? p.updateTime : null, hours, rain };
}

/** Miles between two points (haversine). */
export function miles(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 3958.8, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const num = (v: unknown) => (typeof v === "number" && v > -900 ? v : null);
const when = (v: unknown) => (typeof v === "string" && !v.startsWith("0001") ? v : null);

/** NWS river and tide gauges in a box (api.water.noaa.gov/nwps/v1/gauges?bbox...), nearest first. */
export function parseGauges(json: unknown, at: { lat: number; lon: number }, keep = 3): Gauge[] {
  const list = ((json as { gauges?: unknown[] })?.gauges ?? []) as Record<string, any>[]; // eslint-disable-line @typescript-eslint/no-explicit-any
  return list
    .filter((g) => typeof g.lid === "string" && typeof g.latitude === "number" && num(g.status?.observed?.primary) != null)
    .map((g): Gauge => {
      const o = g.status?.observed ?? {}, f = g.status?.forecast ?? {};
      const fc = num(f.primary);
      return {
        lid: g.lid,
        name: String(g.name ?? g.lid).replace(/\s*\(IN MLLW\)\s*$/i, ""),
        miles: miles(at, { lat: g.latitude, lon: g.longitude }),
        observedFt: num(o.primary),
        observedAt: when(o.validTime),
        observedCategory: String(o.floodCategory ?? "unknown"),
        forecastFt: fc,
        forecastAt: fc == null ? null : when(f.validTime),
        forecastCategory: fc == null ? null : String(f.floodCategory ?? "unknown"),
        tidal: /MLLW|tide/i.test(String(g.name ?? "")) || g.pedts?.observed === "HMIRG",
      };
    })
    .sort((a, b) => a.miles - b.miles)
    .slice(0, keep);
}

/** The words for NWPS flood categories. */
export function categoryWords(c: string | null): string {
  switch (c) {
    case "no_flooding": return "below flood stage";
    case "action": return "near flood stage";
    case "minor": return "minor flooding";
    case "moderate": return "moderate flooding";
    case "major": return "major flooding";
    case "fcst_not_current": case "not_defined": case null: return "no forecast issued";
    default: return "no flood stage set";
  }
}

/** Active NWS alerts for a point (api.weather.gov/alerts/active?point=lat,lon). */
export function parseAlerts(json: unknown): Alert[] {
  const feats = ((json as { features?: unknown[] })?.features ?? []) as { properties?: Record<string, unknown> }[];
  return feats
    .map((f) => f.properties ?? {})
    .filter((p) => typeof p.event === "string")
    .map((p) => ({
      event: String(p.event),
      severity: String(p.severity ?? "Unknown"),
      headline: String(p.headline ?? p.event),
      ends: typeof p.ends === "string" ? p.ends : typeof p.expires === "string" ? p.expires : null,
      sender: String(p.senderName ?? "National Weather Service"),
    }));
}

/** A point rounded to about 2 km (0.02°), the size of the NWS forecast grid: what is sent to outside services. */
export function roundPoint(p: { lat: number; lon: number }): { lat: number; lon: number } {
  const r = (v: number) => Math.round(v * 50) / 50;
  return { lat: r(p.lat), lon: r(p.lon) };
}

/** 16-point compass words for a direction the wind comes from. */
export function compass(deg: number | null): string {
  if (deg == null) return "";
  const names = ["north", "north-northeast", "northeast", "east-northeast", "east", "east-southeast", "southeast", "south-southeast",
    "south", "south-southwest", "southwest", "west-southwest", "west", "west-northwest", "northwest", "north-northwest"];
  return names[Math.round(((deg % 360) + 360) % 360 / 22.5) % 16];
}
