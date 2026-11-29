// Gathers what the address check needs for one block and asks rules.ts for
// the answer. Every source here is one the place page already reads, plus the
// USGS lidar index. Only the rounded block centre is used: the check never
// sees the street address.

import type { LatLon } from "../place/coords";
import { areasAt } from "../place/census";
import { floodZonesAt } from "../place/fema";
import { stormsNear } from "../place/hurricanes";
import { riskInTract } from "../place/nri";
import { claimsInTract } from "../place/openfema";
import { groundAround } from "../place/surroundings";
import type { Lookup } from "../place/lookup";
import { modelPlaces } from "../listings/store";
import { REPORT } from "../payments/catalog";
import { lidar1m } from "./lidar";
import { decide, draftBox, inLower48, placeFor, type CoverageInput, type CoverageResult } from "./rules";

/** Waits at most `ms` for a slow source; a late answer counts as no answer. */
function within<T>(p: Promise<Lookup<T>>, ms: number): Promise<Lookup<T>> {
  return Promise.race([p, new Promise<Lookup<T>>((ok) => setTimeout(() => ok({ ok: false, reason: "late" }), ms))]);
}

export async function gatherCoverage(point: LatLon): Promise<CoverageInput> {
  const places = modelPlaces().catch(() => []);
  const zones = within(floodZonesAt(point), 9_000);
  const ground = within(groundAround(point), 9_000);
  const storms = stormsNear(point);

  const areas = await areasAt(point);
  const placeList = await places;
  const home = placeFor(placeList, point);
  // A modelled place's box is what the runner reuses; otherwise the box it would draft.
  const box = home?.box ?? draftBox(point);
  const lidarP = lidar1m(box);

  const [risk, claims] = areas.ok
    ? await Promise.all([riskInTract(areas.data.tractGeoid), claimsInTract(areas.data.tractGeoid)])
    : [null, null];
  const [z, g, lidar] = await Promise.all([zones, ground, lidarP]);

  const rating = (name: string) => {
    if (!risk?.ok) return null;
    const h = risk.data.hazards.find((x) => x.hazard === name);
    return h ? { rating: h.rating, rank: h.rank } : null;
  };
  const top = risk?.ok ? [...risk.data.hazards].sort((a, b) => b.rank - a.rank)[0] : null;
  const zone0 = z.ok && z.data.zones.length ? z.data.zones.find((x) => x.inSfha) ?? z.data.zones[0] : null;

  return {
    point,
    stateAbbr: areas.ok ? areas.data.stateAbbr : null,
    where: areas.ok ? `${areas.data.localName ?? areas.data.countyName}, ${areas.data.stateAbbr}` : null,
    lidar,
    modelledPlace: home?.name ?? null,
    reliefFt: g.ok ? g.data.highFt - g.data.lowFt : null,
    wildfire: rating("Wildfire"),
    coastal: rating("Coastal flooding"),
    // An unmapped block says nothing either way, so it is left out of the teaser.
    zone: zone0 ? { code: zone0.code, sfha: zone0.inSfha } : null,
    claims: claims?.ok ? claims.data : null,
    storms: storms.total > 0 ? { total: storms.total, hurricanes: storms.hurricanesNearby, radiusKm: storms.radiusKm, record: storms.record } : null,
    topRisk: top && top.rank > 0 ? { hazard: top.hazard, rating: top.rating } : null,
  };
}

export async function checkCoverage(point: LatLon): Promise<CoverageResult> {
  return decide(await gatherCoverage(point), REPORT.deliveryDays);
}

/**
 * The part of the check that can refuse an order: outside the lower 48, or
 * USGS says there is no 1 m lidar. Any unanswered question lets the order go
 * ahead; the runner asks again at intake, and a report that cannot be made is
 * never charged.
 */
export async function refuseOrderAt(point: LatLon): Promise<boolean> {
  try {
    const areas = await within(areasAt(point), 6_000);
    const input = {
      point,
      stateAbbr: areas.ok ? areas.data.stateAbbr : null,
    };
    if (!inLower48(input.point, input.stateAbbr)) return true;
    const home = placeFor(await modelPlaces().catch(() => []), point);
    const lidar = await lidar1m(home?.box ?? draftBox(point));
    return lidar.answer === "no";
  } catch {
    return false;
  }
}
