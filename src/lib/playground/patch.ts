import PATCH from "./patch-a.json";
import type { Plan, Pt } from "./sketch";

/**
 * The What If page's sample: a real 90 m by 80 m patch of our Philadelphia
 * sample block (scripts/whatif/build-patch.py). The ground is the USGS 1 m
 * lidar survey, the buildings are the mapped footprints at their recorded
 * heights, and the full models' own results for the patch ride along. "The
 * lot" is the open ground inside the block (its back yards and courts) and
 * "the house" is every building, so the readings are about the yards and the
 * walls around them. No home is marked.
 */
export function patchPlan(): Plan {
  const P = PATCH as unknown as {
    w: number; h: number; cell: number; lat: number; z: number[]; tall: number[]; street: number[];
    fs: number[][]; pet: number[][]; wind: number[]; windFrom: number; blds: { r: Pt[]; ht: number; z0: number }[];
  };
  const street = new Set(P.street);
  const house: number[] = [],
    lot: number[] = [];
  P.tall.forEach((t, k) => (t > 0 ? house.push(k) : street.has(k) ? 0 : lot.push(k)));
  return {
    w: P.w, h: P.h, cell: P.cell, house, lot, lat: P.lat, frame: { kind: "demo" }, top: "↑ N",
    z: P.z.map((mm) => mm / 1000), tall: P.tall.map((dm) => dm / 10), street: P.street,
    // Philadelphia's sewers are combined: FloodSim sends this block's downspouts to the sewer (its run's own setting)
    roofToGround: 0,
    full: { flood: P.fs, pet: P.pet, wind: P.wind, windFrom: P.windFrom },
    blds: P.blds, baseImg: "/what-if/patch-a-base.png",
  };
}
