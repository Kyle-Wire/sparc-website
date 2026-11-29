/**
 * The home playground (thread "Build the home playground for buyers", Kyle 29
 * Nov 2026): one file per house that says which projects a buyer can try,
 * what each model ran, and the series it gave. The site page and the offline
 * copy the buyer downloads both read only this file (plus, for flood, the
 * house's own emulator), so a number shown is always a number a model made.
 *
 * Rule: a project changes a chart only through a series a model ran with that
 * project on. Where no such run exists the chart says so ("a label, not a
 * switch"); it never estimates.
 *
 * Buyer copy: reports bucket, <user>/<order>-playground.json, uploaded by
 * `scripts/report-order.ts playground <id> <file>`. Sample A's copy is
 * src/lib/playground/sample-playground.json, made by
 * scripts/house/make-sample-playground.mjs from Climate Home Inspection's
 * readings.
 */
import type { HazardKey } from "@/lib/house/types";

export type Unit = "m" | "cm" | "mm" | "c" | "ms";

export interface Series {
  id: string;
  label: string;
  /** Project ids that were on in this run; [] = the house as it is. */
  projects: string[];
  /** [x, y] in the chart's x units and this series' unit. */
  points: [number, number][];
  /** Optional low/high band, same x as points. */
  band?: [number, number, number][];
  /** Where it came from: engine, commit and run. */
  source: string;
  /** Drawn thin and pale behind the others (raw passes under a trend). */
  faint?: boolean;
}

export interface Chart {
  id: string;
  /** The question the chart answers, in plain words. */
  title: string;
  /** "time": x is time. "ladder": x is a list of named cases (storms, sizes). */
  kind: "time" | "ladder";
  x: { label: string; unit: "minute" | "hour" | "year" | "case"; cases?: string[] };
  y: { label: string; unit: Unit };
  series: Series[];
  /** Gaps or artefacts the reader must see on the chart itself. */
  notes: string[];
}

/** How a project reaches one hazard. */
export type Reach =
  | "live" // a model answers as you move the sliders (flood emulator)
  | "ran" // runs exist with this project on: the charts show them
  | "next" // a model can test it; the run comes with the next update
  | "advice" // no model computes it; plan advice with a source
  | "none"; // does not touch this hazard

export interface Project {
  id: string;
  name: string;
  what: string;
  /** Rough installed cost, with its source, or null. */
  cost: { text: string; source: string } | null;
  reach: Partial<Record<HazardKey, Reach>>;
}

export interface HazardPlay {
  key: HazardKey;
  /** One line on what was run for this house. */
  ran: string;
  charts: Chart[];
}

export interface Playground {
  kind: "sparc-playground";
  version: 1;
  label: string;
  made: string;
  projects: Project[];
  hazards: HazardPlay[];
}

export function isPlayground(x: unknown): x is Playground {
  const p = x as Playground;
  return !!p && p.kind === "sparc-playground" && p.version === 1 && Array.isArray(p.projects) && Array.isArray(p.hazards);
}

/** The series a chart shows for the projects that are on: the base, and the run whose project set matches exactly. */
export function seriesFor(chart: Chart, on: string[]): { base: Series[]; withProjects: Series[]; missing: boolean } {
  const want = [...on].sort().join("|");
  const base = chart.series.filter((s) => s.projects.length === 0);
  if (!want) return { base, withProjects: [], missing: false };
  const withProjects = chart.series.filter((s) => [...s.projects].sort().join("|") === want);
  return { base, withProjects, missing: withProjects.length === 0 };
}

/** The projects that are on and reach this hazard through a model (live, ran or next). */
export function relevant(projects: Project[], on: string[], key: HazardKey): Project[] {
  return projects.filter((p) => on.includes(p.id) && ["live", "ran", "next"].includes(p.reach[key] ?? "none"));
}

/** The projects every house starts with; a house's own file can add or drop some (fire places add ember-ready vents). */
export const BASE_PROJECTS: Project[] = [
  { id: "french_drain", name: "French drain", what: "A gravel trench along the back wall, piped to the sewer.", cost: null, reach: { flood: "live" } },
  { id: "rain_garden", name: "Rain garden", what: "Part of the yard dug out and planted, so rain soaks in.", cost: null, reach: { flood: "live", heat: "next" } },
  { id: "backwater_valve", name: "Backwater valve", what: "A one-way valve on the sewer line so a full sewer can't push water into the basement.", cost: { text: "$200 to $1,000", source: "HomeServe cost guide" }, reach: { flood: "advice" } },
  { id: "shade_tree", name: "Shade tree", what: "One tree in the yard, about 25 ft across when grown.", cost: null, reach: { heat: "next", wind: "next" } },
  { id: "cool_roof", name: "Cool roof", what: "A light, reflective roof coating in place of dark roofing.", cost: null, reach: { heat: "next" } },
  { id: "windbreak", name: "Fence or hedge", what: "A 6 ft solid fence or dense hedge along the open side of the yard.", cost: null, reach: { wind: "next" } },
];

/**
 * A playground for a delivered house whose runner hasn't uploaded a playground
 * file yet: the projects, each model's one-line finding as "what was run", no
 * charts. Flood fixes still answer live when the house's lab files are there.
 */
export function basicPlayground(label: string, findings: { key: HazardKey; line: string }[], floodLive: boolean): Playground {
  return {
    kind: "sparc-playground",
    version: 1,
    label,
    made: new Date().toISOString().slice(0, 10),
    projects: BASE_PROJECTS.map((p) => ({ ...p, reach: { ...p.reach, ...(p.reach.flood === "live" && !floodLive ? { flood: "next" as const } : {}) } })),
    hazards: findings.map((f) => ({ key: f.key, ran: f.line, charts: [] })),
  };
}
