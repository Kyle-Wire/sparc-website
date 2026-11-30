// The Spanish marketing copy keeps the English copy's shape, holds no number the English lacks, and keeps the
// same rules (src/lib/copy/marketing.ts header). Added with the Spanish pages, 29 Nov 2026.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as EN from "./copy/marketing";
import * as ES from "./copy/marketing.es";
import ES_SAMPLES from "./copy/samples.es.json";

const BLOCKS = ["HERO", "REMEMBERS", "TWO_QUESTIONS", "SIMULATE", "AFTER", "STEPS", "NEVER", "CLOSER"] as const;

function keys(o: unknown, at = ""): string[] {
  if (Array.isArray(o)) return [`${at}[]`, ...(o.length ? keys(o[0], `${at}[]`) : [])];
  if (o && typeof o === "object") return Object.keys(o).sort().flatMap((k) => [`${at}.${k}`, ...keys((o as Record<string, unknown>)[k], `${at}.${k}`)]);
  return [];
}
const text = (o: unknown): string => JSON.stringify(o);
const numbers = (s: string) => (s.match(/\d+(?:[.,]\d+)?/g) ?? []).sort();

test("every landing block has the English shape", () => {
  for (const b of BLOCKS) assert.deepEqual(keys(ES[b]), keys(EN[b]), b);
});

test("the Spanish copy states no number the English does not", () => {
  const en = new Set(numbers(text(BLOCKS.map((b) => EN[b]))));
  for (const n of numbers(text(BLOCKS.map((b) => ES[b])))) assert.ok(en.has(n), `number ${n} is not in the English copy`);
});

test("the Spanish copy keeps the rules: no safe, no prediction, no score of ours", () => {
  const es = text(BLOCKS.map((b) => ES[b])).toLowerCase();
  // "precisión" appears only as the what-if's own accuracy check, as "accuracy" does in the English
  for (const w of ["predice", "pronostica", "es preciso", "es exacto", "probable que se inunde", "se inundará"]) assert.ok(!es.includes(w), w);
  // the only "segura" is in "We never call a house safe" (the promises block)
  assert.equal((es.match(/\bsegura\b/g) ?? []).length, 1);
});

test("the page says the translation is unreviewed while it is", () => {
  assert.ok(ES.REVIEW_STATE === "native" || ES.UI.review.length > 0);
});

test("the Spanish samples are the Spanish build", () => {
  for (const s of ES_SAMPLES.samples) {
    assert.match(s.pdf, /\.es\.pdf$/);
    assert.equal(s.answers.length, 4);
    assert.ok(s.pages[0].title.startsWith("Lo que recibe"));
  }
});
