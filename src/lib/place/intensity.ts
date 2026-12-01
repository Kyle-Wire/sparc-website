// How strong a storm was at each point of its track, as classes a reader can
// see on the map: darker and thicker means stronger, for hurricanes and for
// winter storms alike.
//
// Colours are the site's sequential data ramp, --seq-2 to --seq-8 in
// src/styles/tokens.css (derived by scripts/derive-ramps.mjs so each step is
// 25 grey levels from the next: the classes still read apart in greyscale print
// and for a red-green deficient reader). They are copied as hex because the map
// library cannot read CSS variables. scripts/check-intensity-colors (in the
// intensity test) fails if they drift from the tokens.
//
// Hurricanes: the Saffir-Simpson Hurricane Wind Scale as NOAA publishes it
// (https://www.nhc.noaa.gov/aboutsshws.php), 64, 83, 96, 113 and 137 knots,
// with tropical storm from 34 knots and depression below.
//
// Winter storms: central sea-level pressure in hectopascals. There is no
// official scale for winter storms by pressure, so the bands are plain 10 hPa
// steps; the words say only that lower pressure is a deeper storm.

export const SEQ = {
  2: "#5c1e49",
  3: "#9c1358",
  4: "#d21a3a",
  5: "#e7533f",
  6: "#e9844b",
  7: "#ebab5c",
  8: "#efcc7e",
} as const;

/** The dashed grey for stretches the record cannot class. */
export const UNCLASSED = "#8a8a86";

export type HurricaneClass = "TD" | "TS" | "H1" | "H2" | "H3" | "H4" | "H5" | "X";

export interface IntensityClass<K extends string> {
  key: K;
  label: string;
  /** Short label for chips. */
  short: string;
  color: string;
  width: number;
}

export const HURRICANE_CLASSES: IntensityClass<HurricaneClass>[] = [
  { key: "TD", label: "Tropical depression, under 39 mph", short: "Depression", color: SEQ[8], width: 1.6 },
  { key: "TS", label: "Tropical storm, 39 to 73 mph", short: "Tropical storm", color: SEQ[7], width: 2.2 },
  { key: "H1", label: "Category 1 hurricane, 74 to 95 mph", short: "Cat 1", color: SEQ[6], width: 2.8 },
  { key: "H2", label: "Category 2, 96 to 110 mph", short: "Cat 2", color: SEQ[5], width: 3.4 },
  { key: "H3", label: "Category 3, 111 to 129 mph", short: "Cat 3", color: SEQ[4], width: 4 },
  { key: "H4", label: "Category 4, 130 to 156 mph", short: "Cat 4", color: SEQ[3], width: 4.6 },
  { key: "H5", label: "Category 5, 157 mph or more", short: "Cat 5", color: SEQ[2], width: 5.2 },
];

/** Tropical status codes from HURDAT2 that are a tropical or subtropical cyclone. */
const TROPICAL = new Set(["TD", "TS", "HU", "SD", "SS"]);

/** A track point's class from NOAA's status code and wind (knots, or -1 when none is given). */
export function hurricaneClass(status: string, windKt: number): HurricaneClass {
  if (!TROPICAL.has(status) || windKt <= 0) return "X";
  if (windKt >= 137) return "H5";
  if (windKt >= 113) return "H4";
  if (windKt >= 96) return "H3";
  if (windKt >= 83) return "H2";
  if (windKt >= 64) return "H1";
  if (windKt >= 34) return "TS";
  return "TD";
}

export type PressureClass = "P1" | "P2" | "P3" | "P4" | "P5" | "P6";

export const PRESSURE_CLASSES: IntensityClass<PressureClass>[] = [
  { key: "P1", label: "1000 hPa or higher, a weak low", short: "1000+", color: SEQ[8], width: 1.6 },
  { key: "P2", label: "990 to 999 hPa", short: "990s", color: SEQ[7], width: 2.2 },
  { key: "P3", label: "980 to 989 hPa", short: "980s", color: SEQ[6], width: 2.8 },
  { key: "P4", label: "970 to 979 hPa", short: "970s", color: SEQ[5], width: 3.4 },
  { key: "P5", label: "960 to 969 hPa", short: "960s", color: SEQ[4], width: 4 },
  { key: "P6", label: "Below 960 hPa, exceptionally deep", short: "Below 960", color: SEQ[3], width: 4.8 },
];

export function pressureClass(hpa: number): PressureClass {
  if (hpa < 960) return "P6";
  if (hpa < 970) return "P5";
  if (hpa < 980) return "P4";
  if (hpa < 990) return "P3";
  if (hpa < 1000) return "P2";
  return "P1";
}

/** A stretch of one track drawn in one class. */
export interface Run<K extends string> {
  c: K;
  /** [lon, lat] pairs. Each run shares its first point with the end of the one before. */
  line: [number, number][];
}

/**
 * Splits a line of classed points into runs of one class. A segment takes the
 * class of the point it starts from, the way the hurricane center draws its
 * own track maps, so a storm that strengthens shows the new colour from the
 * point where NOAA first recorded the new strength.
 */
export function runsOf<K extends string>(points: { lon: number; lat: number; c: K }[]): Run<K>[] {
  const runs: Run<K>[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const last = runs[runs.length - 1];
    if (last && last.c === a.c) last.line.push([b.lon, b.lat]);
    else runs.push({ c: a.c, line: [[a.lon, a.lat], [b.lon, b.lat]] });
  }
  return runs;
}

/** NOAA's Regional Snowfall Index categories 1 to 5 on the same ramp (index 0 unused). */
export const RSI_COLORS = ["", SEQ[8], SEQ[7], SEQ[6], SEQ[5], SEQ[4]] as const;

/** Black or white, whichever reads on this background (WCAG relative luminance). */
export function inkOn(hex: string): "#141414" | "#ffffff" {
  const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // Contrast against black is (L + 0.05) / 0.05, against white 1.05 / (L + 0.05).
  return (L + 0.05) / 0.05 >= 1.05 / (L + 0.05) ? "#141414" : "#ffffff";
}
