/**
 * What the household may add to their home record from the live page, checked
 * here before it reaches the database (whose checks, 0023_home_notes.sql, are
 * the same). Pure, so the rules are tested (live.test.ts).
 */
export const NOTES_PER_DAY = 20;
const PROOF = ["none", "photo", "receipt", "permit", "inspected"] as const;
const KIND = ["flood", "heat", "wind", "winter", "ground", "fire", "other"] as const;

const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
/** Not in the future (a day of slack for time zones), not before 1900. */
const sane = (d: string, now: number) => Date.parse(d) <= now + 86_400_000 && d >= "1900-01-01";

export type Checked<T> = { ok: true; row: T } | { ok: false; error: string };

export function checkProject(b: unknown, known: Record<string, string>, now = Date.now()): Checked<{ project: string; built_on: string; proof: string; note: string | null }> {
  const x = (b ?? {}) as Record<string, unknown>;
  if (typeof x.project !== "string" || !(x.project in known)) return { ok: false, error: "Pick a project from the list." };
  if (!isDay(x.built_on) || !sane(x.built_on, now)) return { ok: false, error: "Give the day it was finished (not in the future)." };
  const proof = typeof x.proof === "string" && (PROOF as readonly string[]).includes(x.proof) ? x.proof : "none";
  const note = typeof x.note === "string" && x.note.trim() ? x.note.trim().slice(0, 300) : null;
  return { ok: true, row: { project: x.project, built_on: x.built_on, proof, note } };
}

export function checkObservation(b: unknown, now = Date.now()): Checked<{ seen_on: string; kind: string; what: string }> {
  const x = (b ?? {}) as Record<string, unknown>;
  if (!isDay(x.seen_on) || !sane(x.seen_on, now)) return { ok: false, error: "Give the day you saw it (not in the future)." };
  if (typeof x.kind !== "string" || !(KIND as readonly string[]).includes(x.kind)) return { ok: false, error: "Say what it was about." };
  const what = typeof x.what === "string" ? x.what.trim() : "";
  if (what.length < 3 || what.length > 1000) return { ok: false, error: "Say what you saw, in a few words (up to 1,000 characters)." };
  return { ok: true, row: { seen_on: x.seen_on, kind: x.kind, what } };
}
