/**
 * The home record's state, as Climate Home Inspection exports it in home.json's
 * "home" block (CHI tools/home/export.py, D73; docs/product/HOME-PORTAL.md). The
 * runner uploads it next to the report (scripts/report-order.ts home); the live
 * page shows its projects and storms. Nothing here is typed per house.
 */
import { BASE_PROJECTS } from "@/lib/playground/types";

export interface BuiltProject {
  project: string;
  name: string;
  built_on: string;
  proof: string;
}

export interface StormPassed {
  /** e.g. "Nor'easter", from the record's storm_passed event. */
  name: string;
  on: string;
  /** What the house's models said, in words, e.g. "4 cm at the rear wall". */
  said: string[];
  /** What was measured nearby, in words. */
  measured: string[];
  /** What the household told us they saw, if anything. */
  seen?: string[];
}

export interface HomeState {
  report: { version: string; reason?: string } | null;
  built: BuiltProject[];
  runs: Record<string, { at: string; engine: string; commit: string; projects: string[] }>;
  rerun_owed: Record<string, string[]>;
  waiting_on_engine: Record<string, string[]>;
  storm_ahead: { stage: string; at?: string; why?: string } | null;
  storms_passed: StormPassed[];
}

/** The "home" block of a home.json, or null if it is not one the page can show. */
export function homeState(x: unknown): HomeState | null {
  const h = (x as { home?: unknown })?.home ?? x;
  if (!h || typeof h !== "object") return null;
  const s = h as Partial<HomeState>;
  if (!Array.isArray(s.built) || !s.runs || typeof s.runs !== "object") return null;
  if (!s.built.every((b) => b && typeof b.project === "string" && typeof b.built_on === "string")) return null;
  return {
    report: s.report ?? null,
    built: s.built.map((b) => ({ ...b, name: b.name || b.project, proof: b.proof || "none" })),
    runs: s.runs,
    rerun_owed: s.rerun_owed ?? {},
    waiting_on_engine: s.waiting_on_engine ?? {},
    storm_ahead: s.storm_ahead ?? null,
    storms_passed: Array.isArray(s.storms_passed) ? s.storms_passed : [],
  };
}

/** One row of "Your projects": what recording the project has done to the models. */
export interface ProjectRow {
  name: string;
  built: string;
  /** "in the results" | "rerun owed" | "waiting on the model" | "on record" */
  effect: { word: string; tone: "quiet" | "watch" | "plain" }[];
  source: "record" | "you";
}

const HAZARD_WORD: Record<string, string> = { flood: "flood", heat: "heat", wind: "wind", ground: "ground", fire: "wildfire", winter: "winter" };

export function projectRows(state: HomeState | null, mine: { project: string; built_on: string }[], names: Record<string, string>): ProjectRow[] {
  const rows: ProjectRow[] = [];
  for (const b of state?.built ?? []) {
    const name = b.name;
    const effect: ProjectRow["effect"] = [];
    for (const [hz, runs] of Object.entries(state?.runs ?? {})) if (runs.projects?.includes(b.project)) effect.push({ word: `in ${HAZARD_WORD[hz] ?? hz} results`, tone: "quiet" });
    for (const [hz, why] of Object.entries(state?.rerun_owed ?? {})) if (why.some((w) => w.startsWith(name))) effect.push({ word: `${HAZARD_WORD[hz] ?? hz} rerun owed`, tone: "watch" });
    for (const [hz, why] of Object.entries(state?.waiting_on_engine ?? {})) if (why.some((w) => w.startsWith(name))) effect.push({ word: `${HAZARD_WORD[hz] ?? hz} model can't take it yet`, tone: "plain" });
    rows.push({ name, built: b.built_on, effect: effect.length ? effect : [{ word: "on record", tone: "plain" }], source: "record" });
  }
  const recorded = new Set((state?.built ?? []).map((b) => `${b.project}|${b.built_on}`));
  for (const m of mine) {
    if (recorded.has(`${m.project}|${m.built_on}`)) continue;
    rows.push({ name: names[m.project] ?? m.project, built: m.built_on, effect: [{ word: "added, goes in with your next update", tone: "watch" }], source: "you" });
  }
  return rows;
}

/** Project names: the runner's uploaded catalog (CHI configs/projects/catalog.json) over the playground's own six. */
export function catalogNames(catalog: unknown): Record<string, string> {
  const out: Record<string, string> = Object.fromEntries(BASE_PROJECTS.map((p) => [p.id, p.name]));
  const projects = (catalog as { projects?: Record<string, { name?: unknown }> })?.projects;
  if (projects && typeof projects === "object")
    for (const [id, p] of Object.entries(projects)) if (/^[a-z0-9_]{1,40}$/.test(id) && typeof p?.name === "string") out[id] = p.name.slice(0, 80);
  return out;
}
