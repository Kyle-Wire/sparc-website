/**
 * Units for everything a buyer reads (Kyle, 9 Dec 2026: "always present in Fahrenheit ... we have to do it in
 * imperial ... or the user can select which one they would prefer").
 *
 * The models and their records stay metric. This module only changes how a number reads: US units by default,
 * metric when the reader picks it. Two ways in:
 *  - the formatters (temp, depth, length, speed, rate...) for a number the code holds;
 *  - convertText() for a sentence that already carries its numbers ("9 cm pools at the rear", "17 to 21 m",
 *    "±0.3 mm a year", "67 mph (30 m/s)"). It finds each quantity, converts it to the chosen system, keeps the
 *    precision it was written with, and where a sentence already gives both ("6 in (15 cm)") puts the chosen
 *    system first. Text with no quantity comes back unchanged.
 *
 * The same rules are in climate-home-inspection's tools/report/units.py for the printed report, and both repos
 * test them against the same cases (units.cases.json), so a number reads the same on the site and in the PDF.
 */

export type UnitSystem = "us" | "metric";
export type Lang = "en" | "es";
export const DEFAULT_UNITS: UnitSystem = "us";
export const UNIT_SYSTEMS: readonly UnitSystem[] = ["us", "metric"];
export const isUnitSystem = (v: unknown): v is UnitSystem => v === "us" || v === "metric";

const M_PER_IN = 0.0254;
const M_PER_FT = 0.3048;
const M_PER_MI = 1609.344;
const MS_PER_MPH = 0.44704;
const PA_PER_PSF = 47.880259;

// ------------------------------------------------------------------------------------------ numbers
/** Significant figures a number was written with ("0.30" has 2, "9" has 1, "1,228" has 4). */
export function sigFigs(s: string): number {
  const d = s.replace(/[−\-+±,\s]/g, "");
  const [whole, frac = ""] = d.split(".");
  const w = whole.replace(/^0+/, "");
  if (w && !s.includes(".")) return w.replace(/0+$/, "").length || 1;   // "100" has 1, "1,228" has 4
  if (w) return w.length + frac.length;
  return frac.replace(/^0+/, "").length || 1;
}

/** x to n significant figures, as text with thousands commas; whole numbers print no decimals. */
export function sig(x: number, n: number): string {
  if (!Number.isFinite(x)) return "";
  if (x === 0) return "0";
  const mag = Math.floor(Math.log10(Math.abs(x)));
  const decimals = Math.max(0, n - 1 - mag);
  const step = 10 ** Math.max(0, mag - n + 1);
  const r = decimals > 0 ? Number(x.toFixed(decimals)) : Math.round(x / step) * step;
  if (r === 0) return "0";
  return r.toLocaleString("en-US", { maximumFractionDigits: decimals });   // "0.90" prints "0.9"
}

/** US lengths under about 2 ft read in inches ("18 in"), longer ones in feet ("2.6 ft"). */
const IN_BELOW = 0.6;
const clampSf = (n: number) => Math.min(3, Math.max(2, n));

// ------------------------------------------------------------------------------------------ words
const WORDS = {
  en: {
    in: "in", ft: "ft", mi: "mi", mph: "mph", f: "°F", sqft: "sq ft", sqmi: "sq mi", rateUS: "in a decade", psf: "psf",
    mm: "mm", cm: "cm", m: "m", km: "km", kmh: "km/h", c: "°C", m2: "m²", km2: "km²", rateM: "mm a year", kpa: "kPa",
  },
  es: {
    in: "pulg", ft: "pies", mi: "mi", mph: "mph", f: "°F", sqft: "pies²", sqmi: "mi²", rateUS: "pulg por década", psf: "psf",
    mm: "mm", cm: "cm", m: "m", km: "km", kmh: "km/h", c: "°C", m2: "m²", km2: "km²", rateM: "mm al año", kpa: "kPa",
  },
} as const;

// ------------------------------------------------------------------------------------------ formatters
type Opt = { lang?: Lang; sf?: number };

/** An air, surface or feels-like temperature held in °C. US: whole °F. */
export function temp(c: number, system: UnitSystem = DEFAULT_UNITS, o: Opt = {}): string {
  const w = WORDS[o.lang ?? "en"];
  return system === "us" ? `${Math.round((c * 9) / 5 + 32)} ${w.f}` : `${sig(c, o.sf ?? 3)} ${w.c}`;
}
/** A temperature difference held in °C (no +32). */
export function tempDiff(dc: number, system: UnitSystem = DEFAULT_UNITS, o: Opt = {}): string {
  const w = WORDS[o.lang ?? "en"];
  return system === "us" ? `${sig(dc * 1.8, o.sf ?? 2)} ${w.f}` : `${sig(dc, o.sf ?? 2)} ${w.c}`;
}
/** A water depth or small height held in metres. US: inches under 2 ft, else feet. Metric: cm under a meter. */
export function depth(m: number, system: UnitSystem = DEFAULT_UNITS, o: Opt = {}): string {
  const w = WORDS[o.lang ?? "en"];
  const n = o.sf ?? 2;
  if (system === "us") return Math.abs(m) < IN_BELOW ? `${sig(m / M_PER_IN, n)} ${w.in}` : `${sig(m / M_PER_FT, n)} ${w.ft}`;
  return Math.abs(m) < 1 ? `${sig(m * 100, n)} ${w.cm}` : `${sig(m, n)} ${w.m}`;
}
/** A distance or size held in metres. US: feet, miles from a mile up. Metric: metres, km from 1 km up. */
export function length(m: number, system: UnitSystem = DEFAULT_UNITS, o: Opt = {}): string {
  const w = WORDS[o.lang ?? "en"];
  const n = o.sf ?? 2;
  if (system === "us") return Math.abs(m) >= M_PER_MI ? `${sig(m / M_PER_MI, n)} ${w.mi}` : `${sig(m / M_PER_FT, n)} ${w.ft}`;
  return Math.abs(m) >= 1000 ? `${sig(m / 1000, n)} ${w.km}` : `${sig(m, n)} ${w.m}`;
}
/** A wind speed held in m/s. US: mph. Metric: km/h. */
export function speed(ms: number, system: UnitSystem = DEFAULT_UNITS, o: Opt = {}): string {
  const w = WORDS[o.lang ?? "en"];
  return system === "us" ? `${Math.round(ms / MS_PER_MPH)} ${w.mph}` : `${Math.round(ms * 3.6)} ${w.kmh}`;
}
/** Rain held in millimetres. US: inches. */
export function rain(mm: number, system: UnitSystem = DEFAULT_UNITS, o: Opt = {}): string {
  const w = WORDS[o.lang ?? "en"];
  return system === "us" ? `${sig(mm / 25.4, o.sf ?? 2)} ${w.in}` : `${sig(mm, o.sf ?? 2)} ${w.mm}`;
}
/** Ground movement held in mm a year. US: inches a decade, the mm kept beside it (a decade reads better than 0.01 in). */
export function rate(mmYr: number, system: UnitSystem = DEFAULT_UNITS, o: Opt = {}): string {
  const w = WORDS[o.lang ?? "en"];
  const n = o.sf ?? 2;
  const metric = `${sig(mmYr, n)} ${w.rateM}`;
  return system === "us" ? `${sig((mmYr * 10) / 25.4, n)} ${w.rateUS} (${metric})` : metric;
}

/** The unit word alone, for an axis or a legend: "°F" or "°C", "in" or "cm"... */
export function unitLabel(kind: "temp" | "depth" | "length" | "speed" | "rain", system: UnitSystem = DEFAULT_UNITS, lang: Lang = "en"): string {
  const w = WORDS[lang];
  const us = system === "us";
  return { temp: us ? w.f : w.c, depth: us ? w.in : w.cm, length: us ? w.ft : w.m, speed: us ? w.mph : w.kmh, rain: us ? w.in : w.mm }[kind];
}

// ------------------------------------------------------------------------------------------ sentences
type Dim = "len" | "rate" | "speed" | "temp" | "area" | "press";
type Sys = UnitSystem;
interface UnitDef { dim: Dim; sys: Sys; toSI: (v: number) => number }

/** Every unit the text converter reads, keyed by how it is written. SI: m, mm/yr, m/s, °C, m², Pa. */
const UNITS: Record<string, UnitDef> = {
  "mm/yr": { dim: "rate", sys: "metric", toSI: (v) => v },
  "mm/year": { dim: "rate", sys: "metric", toSI: (v) => v },
  "mm a year": { dim: "rate", sys: "metric", toSI: (v) => v },
  "mm per year": { dim: "rate", sys: "metric", toSI: (v) => v },
  "mm al año": { dim: "rate", sys: "metric", toSI: (v) => v },
  "mm/año": { dim: "rate", sys: "metric", toSI: (v) => v },
  "in a decade": { dim: "rate", sys: "us", toSI: (v) => (v * 25.4) / 10 },
  "pulg por década": { dim: "rate", sys: "us", toSI: (v) => (v * 25.4) / 10 },
  "m/s": { dim: "speed", sys: "metric", toSI: (v) => v },
  "km/h": { dim: "speed", sys: "metric", toSI: (v) => v / 3.6 },
  mph: { dim: "speed", sys: "us", toSI: (v) => v * MS_PER_MPH },
  "km²": { dim: "area", sys: "metric", toSI: (v) => v * 1e6 },
  "m²": { dim: "area", sys: "metric", toSI: (v) => v },
  "sq ft": { dim: "area", sys: "us", toSI: (v) => v * M_PER_FT ** 2 },
  "sq mi": { dim: "area", sys: "us", toSI: (v) => v * M_PER_MI ** 2 },
  "pies²": { dim: "area", sys: "us", toSI: (v) => v * M_PER_FT ** 2 },
  "°C": { dim: "temp", sys: "metric", toSI: (v) => v },
  "°F": { dim: "temp", sys: "us", toSI: (v) => ((v - 32) * 5) / 9 },
  // kelvin: only ever a difference in our text ("bias 0.32 K"); converted to °F with no 32, never to °C
  K: { dim: "temp", sys: "metric", toSI: (v) => v },
  kPa: { dim: "press", sys: "metric", toSI: (v) => v * 1000 },
  psf: { dim: "press", sys: "us", toSI: (v) => v * PA_PER_PSF },
  mm: { dim: "len", sys: "metric", toSI: (v) => v / 1000 },
  cm: { dim: "len", sys: "metric", toSI: (v) => v / 100 },
  km: { dim: "len", sys: "metric", toSI: (v) => v * 1000 },
  m: { dim: "len", sys: "metric", toSI: (v) => v },
  ft: { dim: "len", sys: "us", toSI: (v) => v * M_PER_FT },
  pies: { dim: "len", sys: "us", toSI: (v) => v * M_PER_FT },
  pulg: { dim: "len", sys: "us", toSI: (v) => v * M_PER_IN },
  mi: { dim: "len", sys: "us", toSI: (v) => v * M_PER_MI },
  in: { dim: "len", sys: "us", toSI: (v) => v * M_PER_IN },
  // spelled out
  meters: { dim: "len", sys: "metric", toSI: (v) => v },
  metres: { dim: "len", sys: "metric", toSI: (v) => v },
  meter: { dim: "len", sys: "metric", toSI: (v) => v },
  metre: { dim: "len", sys: "metric", toSI: (v) => v },
  metros: { dim: "len", sys: "metric", toSI: (v) => v },
  kilometers: { dim: "len", sys: "metric", toSI: (v) => v * 1000 },
  kilometres: { dim: "len", sys: "metric", toSI: (v) => v * 1000 },
  kilómetros: { dim: "len", sys: "metric", toSI: (v) => v * 1000 },
  centimeters: { dim: "len", sys: "metric", toSI: (v) => v / 100 },
  millimeters: { dim: "len", sys: "metric", toSI: (v) => v / 1000 },
  feet: { dim: "len", sys: "us", toSI: (v) => v * M_PER_FT },
  inches: { dim: "len", sys: "us", toSI: (v) => v * M_PER_IN },
  miles: { dim: "len", sys: "us", toSI: (v) => v * M_PER_MI },
};
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const UNIT_RE = Object.keys(UNITS).sort((a, b) => b.length - a.length).map(esc).join("|");
const NUM = String.raw`[−\-+±]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?`;
const SEP = { en: String.raw`\s*(?:–|—|-|×|\bto\b|\band\b|\bby\b)\s*`, es: String.raw`\s*(?:–|—|-|×|\ba\b|\by\b|\bpor\b)\s*` };
const QTY = (lang: Lang) => String.raw`(?<![\w.,])(${NUM})(?:(${SEP[lang]})(${NUM}))?\s?(${UNIT_RE})(?![A-Za-zÀ-ÿ0-9²/])`;

/** Words after a temperature that make it a difference, not a reading ("8 °C apart", "0.7 °C above"). */
const DIFF_AFTER = /^\s*(?:PET\s+)?(apart|above|below|cooler|warmer|hotter|colder|higher|lower|more|less|difference|against|lower|of difference|más|menos|de diferencia|por encima|por debajo|más fresc|más cálid)/i;
const DIFF_BEFORE = /\b(by|por)\s*$/i;
/** Words after a length that make it a grid or detail size ("1 m model", "30 m squares"): whole feet, no inches. */
const GRID_AFTER = /^\s*(model|grid|cells?|squares?|lidar|detail|bare-earth|texture|resolution|survey|mesh|ground|elevation|pixels?|modelo|celdas?|cuadrados?|cuadrícula|detalle|resolución)\b/i;
/** "in" is a word too: it is a unit only after a number and before one of these (never "1 in 100", "2012 in the"). */
const IN_OK_AFTER = /^(?:\s*$|\s*[),.;:]|\s+\(|\s+(?:deep|tall|high|higher|lower|of|above|below|across|wide|a year|a decade|per|beside|at|or|and|to|pools?|puddles?|water|rain|more|less|over|under|by|from|off|low)\b)/;

interface Q { a: string; b?: string; sep?: string; unit: string; def: UnitDef; start: number; end: number }

function parseNum(s: string): number {
  return Number(s.replace(/[±+,]/g, "").replace("−", "-"));
}
function signOf(s: string): string {
  const c = s[0];
  return c === "−" || c === "-" || c === "+" || c === "±" ? c : "";
}
/** Write a converted number with the sign style the source used. */
function withSign(src: string, x: number, n: number): string {
  const s = signOf(src);
  const body = sig(Math.abs(x), n);
  if (s === "±") return `±${body}`;
  if (s === "+") return x < 0 ? `−${body}` : `+${body}`;
  if (x < 0 || (s && s !== "+" && parseNum(src) < 0)) return `${s === "-" ? "-" : "−"}${body}`;
  return body;
}

/** Convert one quantity (a value or a range) to the target system. */
function convertQty(q: Q, target: Sys, lang: Lang, after: string, before: string): string {
  const w = WORDS[lang];
  const vals = [q.a, q.b].filter((x): x is string => x != null);
  const si = vals.map((v) => q.def.toSI(parseNum(v)));
  const n = clampSf(Math.max(...vals.map(sigFigs)));
  const out = (xs: number[], unit: string, nn = n, wholes = false) => {
    const f = (src: string, x: number) => (wholes ? withSign(src, Math.round(x), Math.max(1, String(Math.round(Math.abs(x))).length)) : withSign(src, x, nn));
    const parts = xs.map((x, i) => f(vals[i], x));
    return (parts.length === 2 ? `${parts[0]}${q.sep}${parts[1]}` : parts[0]) + " " + unit;
  };
  const big = Math.max(...si.map(Math.abs));
  switch (q.def.dim) {
    case "temp": {
      if (q.unit === "K") return target === "us" ? out(si.map((k) => k * 1.8), w.f) : qText(q);
      const isDiff = /^[+±]/.test(q.a) || DIFF_AFTER.test(after) || DIFF_BEFORE.test(before);
      if (target === "us") {
        const f = si.map((c) => (isDiff ? c * 1.8 : c * 1.8 + 32));
        return isDiff ? out(f, w.f) : out(f, w.f, n, true);
      }
      const c = vals.map((v) => (isDiff ? parseNum(v) / 1.8 : ((parseNum(v) - 32) * 5) / 9));
      return isDiff ? out(c, w.c) : out(c, w.c, n, true);
    }
    case "speed":
      return target === "us" ? out(si.map((x) => x / MS_PER_MPH), w.mph, n, true) : out(si.map((x) => x * 3.6), w.kmh, n, true);
    case "rate":
      // inches a decade: a year's movement is a few hundredths of an inch (the cards keep the mm a year beside it)
      return target === "us" ? out(si.map((x) => (x * 10) / 25.4), w.rateUS) : out(si, w.rateM);
    case "area":
      if (target === "us") return big >= M_PER_MI ** 2 / 10 ? out(si.map((x) => x / M_PER_MI ** 2), w.sqmi) : out(si.map((x) => x / M_PER_FT ** 2), w.sqft);
      return big >= 1e5 ? out(si.map((x) => x / 1e6), w.km2) : out(si, w.m2);
    case "press":
      return target === "us" ? out(si.map((x) => x / PA_PER_PSF), w.psf) : out(si.map((x) => x / 1000), w.kpa);
    case "len": {
      if (target === "us") {
        if (/^k/.test(q.unit)) return out(si.map((x) => x / M_PER_MI), w.mi);
        if (GRID_AFTER.test(after) && big >= 1) return out(si.map((x) => x / M_PER_FT), w.ft, n, true);
        return big < IN_BELOW ? out(si.map((x) => x / M_PER_IN), w.in) : out(si.map((x) => x / M_PER_FT), w.ft);
      }
      if (q.unit === "mi" || q.unit === "miles") return out(si.map((x) => x / 1000), w.km);
      if (big < 0.01) return out(si.map((x) => x * 1000), w.mm);
      if (big < 1) return out(si.map((x) => x * 100), w.cm);
      return big >= 1000 && !["ft", "pies", "feet"].includes(q.unit) ? out(si.map((x) => x / 1000), w.km) : out(si, w.m);
    }
  }
}

const qText = (q: Q) => `${q.a}${q.b != null ? `${q.sep}${q.b}` : ""} ${q.unit}`;

function findAll(text: string, lang: Lang): Q[] {
  const re = new RegExp(QTY(lang), "gu");
  const out: Q[] = [];
  for (let m: RegExpExecArray | null; (m = re.exec(text)); ) {
    const [whole, a, sep, b, unit] = m;
    const def = UNITS[unit];
    const after = text.slice(m.index + whole.length);
    if (unit === "in") {
      if (!IN_OK_AFTER.test(after)) continue;
      if (b == null && /^\d{4}$/.test(a) && +a >= 1800 && +a <= 2100) continue;   // "Sandy, 2012 in the..."
    }
    if (unit === "K" && (!/\s$/.test(whole.slice(0, -1)) || /[$€£]$/.test(text.slice(0, m.index)))) continue;   // "0.32 K", never "8K" or "$8 K"
    if (unit === "mi" && lang === "es" && /^\s+[a-zà-ÿ]/i.test(after)) continue;  // "mi casa"
    out.push({ a, b, sep, unit, def, start: m.index, end: m.index + whole.length });
  }
  return out;
}

/**
 * Every quantity in a sentence, in the chosen system. Quantities already in that system are left exactly as
 * written. "Q1 (Q2)" of one kind in both systems is kept as a pair with the chosen system first.
 */
export function convertText(text: string, system: UnitSystem = DEFAULT_UNITS, lang: Lang = "en"): string {
  if (!text || !/\d/.test(text)) return text;
  const qs = findAll(text, lang);
  if (!qs.length) return text;
  let res = "";
  let at = 0;
  for (let i = 0; i < qs.length; i++) {
    const q = qs[i];
    if (q.start < at) continue;
    res += text.slice(at, q.start);
    const raw = text.slice(q.start, q.end);
    // a pair: "Q1 (Q2)" or "Q1 PET (Q2 PET)", same kind, one in each system
    const nx = qs[i + 1];
    const open = nx ? /^\.?(\s*PET)?\s*\(\s*$/.exec(text.slice(q.end, nx.start)) : null;   // "3.5 pulg. (9 cm)"
    const close = open ? /^(\s*PET)?\s*\)/.exec(text.slice(nx.end)) : null;
    if (nx && open && close && nx.def.dim === q.def.dim && nx.def.sys !== q.def.sys) {
      const end = nx.end + close[0].length;
      if (q.def.sys === system) res += text.slice(q.start, end);
      else res += `${text.slice(nx.start, nx.end)}${close[1] ?? ""} (${raw}${open[1] ?? ""})`;
      at = end;
      i++;
      continue;
    }
    res += q.def.sys === system ? raw : convertQty(q, system, lang, text.slice(q.end), text.slice(Math.max(0, q.start - 6), q.start));
    at = q.end;
  }
  return res + text.slice(at);
}

/** A sentence in US units, for the server: what every page renders. The reader's metric choice is applied in the
 *  browser by <UnitsDom> (src/components/system/Units.tsx). */
export const u = (text: string, lang: Lang = "en"): string => convertText(text, "us", lang);

/**
 * A figure printed as a big number with its unit and words beside it in smaller type ("45" + "mph gusts Thu",
 * "68°" + "air at the station"), in the chosen system. "°" alone is read as °F, as the hub prints it.
 */
export function splitFigure(big: string, rest: string, system: UnitSystem = DEFAULT_UNITS, lang: Lang = "en"): [string, string] {
  if (system === "us" || !/\d/.test(big)) return [big, rest];
  const deg = /°$/.test(big);
  const s = deg ? `${big.slice(0, -1)} °F ${rest}` : `${big} ${rest}`;
  const c = convertText(s, system, lang);
  if (c === s) return [big, rest];
  if (deg) {
    const m = /^(\S+) °C ?(.*)$/.exec(c);
    return m ? [`${m[1]}°`, m[2]] : [big, rest];
  }
  const m = /^(\S+) (.*)$/.exec(c);
  return m ? [m[1], m[2].replace(/^(mm|cm|km)\./, "$1")] : [big, rest];   // "pulg., últimas 72 h" -> "mm, ..."
}
