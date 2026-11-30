/**
 * Server only: asks the public feeds the live page reads, for a point already
 * rounded to the forecast grid (parse.ts roundPoint). Each feed fails alone: a
 * tile says which source did not answer, and the rest of the page still draws.
 *
 * Sources (free, public, commercial use allowed; US Government works):
 *  - NWS API, api.weather.gov: points -> gridpoint forecast; active alerts.
 *  - NWS National Water Prediction Service, api.water.noaa.gov/nwps/v1: river and tide gauges.
 */
import { askJson, type Lookup } from "@/lib/place/lookup";
import { parseAlerts, parseGauges, parseGrid, type Alert, type Forecast, type Gauge } from "./parse";

const NWS = "https://api.weather.gov";
const NWPS = "https://api.water.noaa.gov/nwps/v1";
const TEN_MIN = 600;

export interface Feeds {
  forecast: Lookup<Forecast & { timeZone: string | null; area: string | null }>;
  gauges: Lookup<Gauge[]>;
  alerts: Lookup<Alert[]>;
}

type Points = { properties?: { forecastGridData?: string; timeZone?: string; relativeLocation?: { properties?: { city?: string; state?: string } } } };

export async function liveFeeds(p: { lat: number; lon: number }, now = Date.now()): Promise<Feeds> {
  const at = `${p.lat.toFixed(2)},${p.lon.toFixed(2)}`;
  const box = `bbox.xmin=${(p.lon - 0.25).toFixed(2)}&bbox.ymin=${(p.lat - 0.2).toFixed(2)}&bbox.xmax=${(p.lon + 0.25).toFixed(2)}&bbox.ymax=${(p.lat + 0.2).toFixed(2)}&srid=EPSG_4326`;
  const [pts, gauges, alerts] = await Promise.all([
    askJson<Points>(`${NWS}/points/${at}`, "The National Weather Service", { revalidate: 86_400, timeoutMs: 10_000 }),
    askJson<unknown>(`${NWPS}/gauges?${box}`, "The National Water Prediction Service", { revalidate: TEN_MIN, timeoutMs: 10_000 }),
    askJson<unknown>(`${NWS}/alerts/active?point=${at}`, "The National Weather Service's alerts", { revalidate: 300, timeoutMs: 10_000 }),
  ]);
  let forecast: Feeds["forecast"];
  const grid = pts.ok ? pts.data.properties?.forecastGridData : undefined;
  if (!pts.ok) forecast = pts;
  else if (!grid) forecast = { ok: false, reason: "The National Weather Service has no forecast grid here." };
  else {
    const g = await askJson<unknown>(grid, "The National Weather Service forecast", { revalidate: TEN_MIN, timeoutMs: 12_000, retries: 1 });
    const loc = pts.data.properties?.relativeLocation?.properties;
    forecast = g.ok
      ? { ok: true, data: { ...parseGrid(g.data, now), timeZone: pts.data.properties?.timeZone ?? null, area: loc?.city ? `${loc.city}, ${loc.state}` : null } }
      : g;
  }
  return {
    forecast,
    gauges: gauges.ok ? { ok: true, data: parseGauges(gauges.data, p) } : gauges,
    alerts: alerts.ok ? { ok: true, data: parseAlerts(alerts.data) } : alerts,
  };
}
