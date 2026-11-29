// Server only: puts the live page together for one house (paid page and demo alike).
import type { HouseBundle } from "@/lib/house/types";
import type { HomeLiveProps } from "@/components/live/HomeLive";
import { liveFeeds } from "./feeds";
import { catalogNames, projectRows, type HomeState } from "./record";
import { groundTile, heatTile, rainLine, stormTile, waterTile, windTile } from "./view";

export async function assembleLive(a: {
  label: string;
  house: HouseBundle | null;
  state: HomeState | null;
  point: { lat: number; lon: number } | null;
  mine: { project: string; built_on: string }[];
  catalog: unknown;
  post: HomeLiveProps["post"];
  playgroundHref: string;
  now?: number;
}): Promise<HomeLiveProps> {
  const now = a.now ?? Date.now();
  const none = { ok: false as const, reason: "We couldn't place your house on the forecast map yet." };
  const feeds = a.point ? await liveFeeds(a.point, now) : { forecast: none, gauges: none, alerts: none };
  const tz = feeds.forecast.ok ? feeds.forecast.data.timeZone : "America/New_York";
  const names = catalogNames(a.catalog);
  return {
    label: a.label,
    nowLabel: new Date(now).toLocaleString("en-US", { timeZone: tz ?? "America/New_York", weekday: "long", hour: "numeric", minute: "2-digit" }),
    area: feeds.forecast.ok ? feeds.forecast.data.area : null,
    tiles: [heatTile(feeds.forecast, a.house), waterTile(feeds.gauges, tz), stormTile(a.state, feeds.alerts), groundTile(a.house), windTile(feeds.forecast)],
    forecast: feeds.forecast.ok ? feeds.forecast.data : null,
    forecastWhy: feeds.forecast.ok ? null : feeds.forecast.reason,
    rain: rainLine(feeds.forecast),
    report: a.state?.report?.version ?? a.house?.report ?? null,
    projects: projectRows(a.state, a.mine, names),
    storms: a.state?.storms_passed ?? [],
    post: a.post,
    catalog: Object.entries(names).map(([id, name]) => ({ id, name })).sort((x, y) => x.name.localeCompare(y.name)),
    playgroundHref: a.playgroundHref,
  };
}
