/** Words for the house dashboard, from an order and a profile. Pure, so it is tested. */
import { partOfDay } from "./profile";
import type { HouseView } from "./types";

const DAY = (iso: string) => new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "America/New_York" });

export function hello(name: string | null, now: Date): string {
  return `Good ${partOfDay(now)}${name ? `, ${name}` : ""}. Here is how your house handles weather.`;
}

/** Months from delivery: Field Station's free months (3, Kyle 9 Dec 2026). */
export function monthsAfter(deliveredAt: string, months: number): string {
  const d = new Date(deliveredAt);
  d.setUTCMonth(d.getUTCMonth() + months);
  return DAY(d.toISOString());
}

/** A year from delivery: the free-update window (business/15-update-policy.md). */
export function yearAfter(deliveredAt: string): string {
  const d = new Date(deliveredAt);
  d.setUTCFullYear(d.getUTCFullYear() + 1);
  return DAY(d.toISOString());
}

export function deliveredKicker(deliveredAt: string | null, report: string): string {
  return `Your SPARC Labs Field Kit${deliveredAt ? ` · delivered ${DAY(deliveredAt)}` : ""} · report v${report}`;
}

export function updateLines(deliveredAt: string | null): string[] {
  return [
    "Corrections are free for as long as you have the report.",
    deliveredAt ? `New findings and new hazards are free until ${yearAfter(deliveredAt)}.` : "New findings and new hazards are free for a year.",
    "Each update arrives by email with a plain list of what changed, and every earlier version stays here.",
  ];
}

const FT = 3.28084;
const roundFt = (m: number) => Math.round((m * FT) / 5) * 5;
// US units first (9 Dec 2026); the metric the runner drew it at beside them.
const size = (v: HouseView) => `${roundFt(v.widthM)} × ${roundFt(v.heightM)} ft (${Math.round(v.widthM)} × ${Math.round(v.heightM)} m)`;

/**
 * One line on what the maps cover (CHI D85). The models run on the whole
 * place; the maps show only this view. Null when the bundle predates D85.
 */
export function viewLine(v: HouseView | undefined): string | null {
  if (!v) return null;
  if (v.rule === "parcel") return `Your maps cover your lot and 65 ft (20 m) around it, ${size(v)}. The models ran on a wider area so water and wind arrive as they would.`;
  if (v.rule === "sample") return `A paid report's maps cover the house, the houses beside it and the street, ${size(v)}. This sample shows the same size of area with no house marked.`;
  return `Your maps cover your house, the houses beside it and the street, ${size(v)}. The models ran on a wider area so water and wind arrive as they would.`;
}
