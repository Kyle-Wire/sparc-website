// The nature profile file (schema "sparc-nature-profile/1"), written by Climate
// Home Inspection's tools/nature/profile.py. The site only reads and draws it:
// no number on the page is typed here.

export type PartId = "living_cover" | "layers" | "flowering_ground" | "connection" | "rain_kept" | "night_sky";

/** measured: from imagery or a model. owner: only the household can tell us. pending: not computed yet, and why. */
export type PartStatus = "measured" | "owner" | "pending";

export interface Typical {
  /** The middle value of the same-size squares across the block. */
  median: number;
  /** The middle half of those squares. */
  low: number;
  high: number;
  n: number;
}

export interface Part {
  id: PartId;
  name: string;
  status: PartStatus;
  /** What the number counts, in plain words. */
  what: string;
  value: number | null;
  unit: string;
  /** Extra readings of the same part, each in its own unit. */
  detail?: { label: string; value: number | string; unit?: string }[];
  typical?: Typical | null;
  /** True when a higher number is better for nature; null when neither direction is "better". */
  higher_is_more: boolean | null;
  method: string;
  sources: string[];
  limits: string;
}

export interface WhatIf {
  id: string;
  change: string;
  /** Change in each measured part, in that part's unit. */
  effects: Partial<Record<PartId, number>>;
  heat: string;
  rain: string;
  fire: string;
  conflict: string | null;
}

export interface NatureMap {
  id: string;
  title: string;
  image: string;
  width: number;
  height: number;
  alt: string;
  legend: { colour: string; label: string }[];
  note: string;
}

export interface NatureProfile {
  schema: "sparc-nature-profile/1";
  id: string;
  label: string;
  built: string;
  area: { kind: "sample_square" | "lot"; describe: string; m2: number };
  compared_with: string;
  parts: Part[];
  whatif: WhatIf[];
  maps: NatureMap[];
  classifier: { name: string; held_out_agreement: number; baseline_agreement: number; classes: string[]; note: string };
  /** Present when measured lidar heights set the layers and the classifier only says what is alive. */
  heights?: { source: string; lidar_year: number; photo_year: number; share_of_area_with_lidar_heights: number; note: string };
  credits: string[];
}
