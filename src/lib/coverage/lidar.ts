// Whether USGS lists 1 m 3DEP lidar ground models over a box.
//
// The same question the order runner asks at intake (Climate Home Inspection
// tools/runner/intake.py lidar_1m), against the same index: The National Map
// Access API, dataset "Digital Elevation Model (DEM) 1 meter". A failure is
// "not checked", never a pass and never a fail.

import { askJson, DAY_SECONDS } from "../place/lookup";
import type { LidarAnswer } from "./rules";

const TNM = "https://tnmaccess.nationalmap.gov/api/v1/products";

export function lidarUrl(box: [number, number, number, number]): string {
  const q = new URLSearchParams({
    datasets: "Digital Elevation Model (DEM) 1 meter",
    bbox: box.join(","),
    max: "1",
    outputFormat: "JSON",
  });
  return `${TNM}?${q}`;
}

export async function lidar1m(box: [number, number, number, number]): Promise<LidarAnswer> {
  // The index changes when USGS adds a survey, a few times a year: a week's cache is fine.
  const res = await askJson<{ total?: unknown }>(lidarUrl(box), "The USGS lidar index", {
    revalidate: 7 * DAY_SECONDS,
    timeoutMs: 12_000,
    retries: 1,
  });
  if (!res.ok) return { answer: "not checked", tiles: null };
  const total = Number(res.data.total);
  if (!Number.isFinite(total)) return { answer: "not checked", tiles: null };
  return { answer: total > 0 ? "yes" : "no", tiles: total };
}
