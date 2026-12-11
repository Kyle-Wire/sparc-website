/**
 * The test ledger, as the site shows it: one plain status line per hazard and
 * the dated test-history PDF.
 *
 * Nothing here is typed by hand. src/lib/copy/test-ledger.json and
 * public/downloads/sparc-test-history.pdf are written by
 * climate-home-inspection `python tools/ledger/publish.py --site <this repo>`
 * from its ledger (docs/methods/status.json, CHI D93), the same file the
 * company hub and the methods papers read. When a test result lands, the
 * thread records it there, reruns publish, and opens a site PR; the line here
 * changes with no other edit.
 *
 * Tone (Kyle, 23 Nov and 3 Dec 2026): calm and factual, finished-form, no
 * "validation ongoing". The line says what each model was tested against, the
 * latest decided result with its date and mark, and a plain evidence level.
 * The detail, misses and history included, is in the PDF, one link away.
 */
import type { EngineId } from "./engines";
import RAW from "./copy/test-ledger.json";
import { u } from "./units";

export type Verdict = "pass" | "fail" | "partial" | "open";

export interface HazardLine {
  id: EngineId;
  hazard: string;
  name: string;
  tested_against: string;
  level: { key: string; words: string; real_world: { decided: number; pass: number; partial: number; fail: number } };
  latest: null | { id: string; test: string; result: string; gate: string; verdict: Verdict; verdict_words: string; date: string; date_words: string };
  running: { id: string; test: string; since: string }[];
}

export interface LedgerTest {
  model: EngineId;
  id: string;
  test: string;
  kind: "known-answer" | "benchmark" | "real-world";
  held_out?: boolean | null;
  buyer: boolean;
  date: string;
  verdict: Verdict;
  result: string;
  gate: string;
  note: string;
  history: { date: string; verdict: Verdict; result: string; note?: string }[];
}

/** The ledger's words in US units (9 Dec 2026): the records are metric ("median miss 0.46 m"); the site reads
 *  "18 in". Only the wording changes; ids, dates and verdicts are as published. */
/** "-4.3 mm/yr vertical (95 %: -7.5 to -1.1)": the bare range is in the same unit, so it is converted with it. */
const unitless = (s: string) => s.replace(/(\d(?:\.\d+)?) (mm\/yr|m|cm)\b([^()]*)\((95 %: [−\-\d.]+ to [−\-\d.]+)\)/, "$1 $2$3($4 $2)");
const WORDS = new Set(["result", "gate", "note", "test", "tested_against", "words"]);
function inUS<T>(x: T, key = ""): T {
  if (typeof x === "string") return (WORDS.has(key) ? u(unitless(x)) : x) as T;
  if (Array.isArray(x)) return x.map((v) => inUS(v, key)) as T;
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, inUS(v, k)])) as T;
  return x;
}
const DATA = inUS(RAW);

export const LEDGER = DATA as unknown as {
  as_of: string;
  as_of_words: string;
  fingerprint: string;
  pdf: string;
  hazards: HazardLine[];
  tests: LedgerTest[];
};

/** Site order: flood first, as on the rest of the site. */
const ORDER: EngineId[] = ["flood", "heat", "ground", "wind", "fire"];
export const HAZARD_LINES: HazardLine[] = ORDER.map((id) => LEDGER.hazards.find((h) => h.id === id)).filter(
  (h): h is HazardLine => Boolean(h),
);

export const hazardLine = (id: EngineId): HazardLine | undefined => HAZARD_LINES.find((h) => h.id === id);

/** Model page slugs that differ from the engine id. */
export const hazardForSlug = (slug: string): HazardLine | undefined => hazardLine((slug === "wildfire" ? "fire" : slug) as EngineId);

/** Tests whose current result missed its mark and that speak to what a report shows: the "said plainly" list. */
export function currentMisses(): (LedgerTest & { hazard: string })[] {
  return LEDGER.tests
    .filter((t) => t.buyer && t.verdict === "fail")
    .map((t) => ({ ...t, hazard: hazardLine(t.model)?.hazard ?? t.model }))
    .sort((a, b) => ORDER.indexOf(a.model) - ORDER.indexOf(b.model) || b.date.localeCompare(a.date));
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const dateWords = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};

export const VERDICT_LABEL: Record<Verdict, string> = { pass: "met its mark", fail: "missed its mark", partial: "met part of its mark", open: "not yet decided" };
