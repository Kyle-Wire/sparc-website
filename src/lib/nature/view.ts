import type { NatureProfile, Part } from "./types";

export type Standing = "above" | "typical" | "below" | "none";

/** Where a part sits against the block's same-size squares: outside the middle half or within it. */
export function standing(p: Part): Standing {
  if (p.status !== "measured" || p.value === null || !p.typical || p.higher_is_more === null) return "none";
  const { low, high } = p.typical;
  if (p.value > high) return p.higher_is_more ? "above" : "below";
  if (p.value < low) return p.higher_is_more ? "below" : "above";
  return "typical";
}

/**
 * The only headline the profile allows: a count of measured parts above the
 * block's typical range. Not a score: it names its parts and can't hide them.
 */
export function headline(profile: NatureProfile): { above: string[]; of: number; text: string } {
  const measured = profile.parts.filter((p) => standing(p) !== "none");
  const above = measured.filter((p) => standing(p) === "above").map((p) => p.name);
  const of = measured.length;
  const text =
    of === 0
      ? "Nothing measured yet."
      : above.length === 0
        ? `None of the ${of} measured parts is above what is typical for this block.`
        : `${above.length} of ${of} measured parts ${above.length === 1 ? "is" : "are"} above what is typical for this block: ${above.join(", ").toLowerCase()}.`;
  return { above, of, text };
}

export function fmt(v: number | null, unit: string): string {
  if (v === null) return "—";
  const n = Math.abs(v) >= 100 ? Math.round(v).toLocaleString("en-US") : Math.abs(v) >= 10 ? v.toFixed(0) : v.toFixed(1).replace(/\.0$/, "");
  return unit === "%" ? `${n}%` : `${n} ${unit}`;
}

export function signed(v: number, unit: string): string {
  if (v === 0) return "no change";
  return `${v > 0 ? "+" : "−"}${fmt(Math.abs(v), unit)}`;
}

const PART_IDS = ["living_cover", "layers", "flowering_ground", "connection", "rain_kept", "night_sky"];

/** A profile file as the page can draw it, or null. Anything that isn't the schema is refused, not half-drawn. */
export function natureProfile(x: unknown): NatureProfile | null {
  if (!x || typeof x !== "object") return null;
  const p = x as Partial<NatureProfile>;
  if (p.schema !== "sparc-nature-profile/1" || !Array.isArray(p.parts) || !Array.isArray(p.whatif) || !Array.isArray(p.maps)) return null;
  if (!p.area || typeof p.label !== "string") return null;
  for (const part of p.parts) {
    if (!part || !PART_IDS.includes(part.id) || !["measured", "owner", "pending"].includes(part.status)) return null;
    if (part.status === "measured" && typeof part.value !== "number") return null;
  }
  // No blended score may ride in on the file: the profile has six parts and nothing called a score.
  if ("score" in (x as object) || "grade" in (x as object)) return null;
  return p as NatureProfile;
}
