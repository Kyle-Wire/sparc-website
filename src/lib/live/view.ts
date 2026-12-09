/**
 * What the live page says, from the feeds, the house bundle and the home record.
 * Pure: every sentence on the "Now" tiles is chosen here and tested (live.test.ts).
 */
import type { Lookup } from "@/lib/place/lookup";
import type { HouseBundle } from "@/lib/house/types";
import { categoryWords, compass, type Alert, type Forecast, type Gauge } from "./parse";
import type { HomeState } from "./record";

export type Tone = "quiet" | "watch" | "act" | "plain";

export interface Tile {
  key: "heat" | "water" | "storm" | "ground" | "wind";
  title: string;
  big: string | null;
  unit: string;
  side: string;
  text: string;
  source: string;
  tone: Tone;
  /** A note the tile must carry (a model that has not passed its tests yet). */
  note?: string;
}

const r = (v: number | null | undefined) => (v == null ? null : Math.round(v));

export function fmtTime(t: number | string, tz: string | null, withDay = true): string {
  const d = new Date(t);
  return d.toLocaleString("en-US", { timeZone: tz ?? "America/New_York", hour: "numeric", minute: "2-digit", ...(withDay ? { weekday: "short" } : {}) });
}

export function heatTile(f: Lookup<Forecast & { timeZone: string | null }>, house: HouseBundle | null): Tile {
  const heat = house?.hazards.find((h) => h.key === "heat");
  const report = heat ? `Your report: ${heat.headline}` : "";
  if (!f.ok) return { key: "heat", title: "Feels like outside", big: null, unit: "", side: "", text: f.reason, source: "NWS forecast for your area", tone: "plain" };
  const now = f.data.hours[0];
  const day = f.data.hours.slice(0, 24).filter((h) => h.feelsF != null);
  const peak = day.reduce<(typeof day)[number] | null>((a, h) => (a && (a.feelsF ?? -999) >= (h.feelsF ?? -999) ? a : h), null);
  const low = day.reduce<(typeof day)[number] | null>((a, h) => (a && (a.feelsF ?? 999) <= (h.feelsF ?? 999) ? a : h), null);
  const feels = r(now?.feelsF), air = r(now?.airF);
  const why = feels == null || air == null || Math.abs(feels - air) < 2 ? "the same as the air" : feels > air ? "humid heat (heat index)" : "wind chill";
  const tone: Tone = (peak?.feelsF ?? 0) >= 103 ? "act" : (peak?.feelsF ?? 0) >= 90 || (low?.feelsF ?? 99) <= 15 ? "watch" : "quiet";
  const range = peak && low ? `Next 24 hours: ${r(low.feelsF)} to ${r(peak.feelsF)} °F feels-like, warmest ${fmtTime(peak.t, f.data.timeZone)}.` : "";
  return {
    key: "heat",
    title: "Feels like outside",
    big: feels == null ? null : String(feels),
    unit: "°F",
    side: air == null ? "" : `air ${air} °F · ${why}`,
    text: [range, report].filter(Boolean).join(" "),
    source: "NWS hourly forecast for your area (apparent temperature)",
    tone,
  };
}

export function waterTile(g: Lookup<Gauge[]>, tz: string | null): Tile {
  if (!g.ok) return { key: "water", title: "Rivers and tides near you", big: null, unit: "", side: "", text: g.reason, source: "NWS river and tide gauges", tone: "plain" };
  if (!g.data.length)
    return { key: "water", title: "Rivers and tides near you", big: null, unit: "", side: "", text: "No river or tide gauge reports within about 15 miles.", source: "NWS river and tide gauges", tone: "quiet" };
  const flooding = new Set(["minor", "moderate", "major"]);
  const worst = g.data.find((x) => flooding.has(x.observedCategory) || flooding.has(x.forecastCategory ?? "")) ?? null;
  const near = g.data[0];
  const lines = g.data.map((x) => {
    const fc = x.forecastFt != null && x.forecastAt ? `; forecast ${x.forecastFt.toFixed(1)} ft by ${fmtTime(x.forecastAt, tz)}` : "";
    return `${x.name} (${x.miles.toFixed(1)} mi): ${x.observedFt?.toFixed(1)} ft, ${categoryWords(x.observedCategory)}${fc}.`;
  });
  return {
    key: "water",
    title: "Rivers and tides near you",
    big: near.observedFt == null ? null : near.observedFt.toFixed(1),
    unit: "ft",
    side: `${near.tidal ? "tide" : "river"} at ${near.name}`,
    text: lines.join(" "),
    source: "NWS National Water Prediction Service gauges",
    tone: worst ? "act" : "quiet",
  };
}

/** Field Station's stage from the record, with any official NWS alert for the area beside it. Official warnings first. */
export function stormTile(state: HomeState | null, alerts: Lookup<Alert[]>): Tile {
  const stage = state?.storm_ahead?.stage ?? "quiet";
  const word = stage === "preparing" ? "Preparing" : stage === "watching" ? "Watching" : "Quiet";
  const live = alerts.ok ? alerts.data : [];
  const warn = live.filter((a) => /warning/i.test(a.event));
  const alertText = !alerts.ok
    ? alerts.reason
    : live.length
      ? `In force for your area now: ${live.map((a) => a.event).join(", ")}. Follow the official warning first.`
      : "No official watches or warnings for your area right now.";
  const stageText =
    word === "Quiet"
      ? "Nothing in the official forecasts we follow (NHC, NWS, WPC, river forecasts) points at your house in the next 7 days."
      : state?.storm_ahead?.why ?? "A storm in the official forecasts could reach your house; we are running your house's models on it.";
  return {
    key: "storm",
    title: "Field Station",
    big: word,
    unit: "",
    side: state?.storm_ahead?.at ? `since ${new Date(state.storm_ahead.at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : "",
    text: `${stageText} ${alertText}`,
    source: "Field Station (official feeds) · NWS active alerts",
    tone: warn.length || word === "Preparing" ? "act" : live.length || word === "Watching" ? "watch" : "quiet",
  };
}

export function groundTile(house: HouseBundle | null): Tile {
  const g = house?.hazards.find((h) => h.key === "ground");
  return {
    key: "ground",
    title: "Ground under the block",
    big: null,
    unit: "",
    side: "",
    text: g ? `${g.headline} ${g.line}` : "Not measured for this house yet.",
    source: "Satellite radar (InSAR), from your report; checked when new passes are processed",
    tone: "plain",
  };
}

export function windTile(f: Lookup<Forecast & { timeZone: string | null }>): Tile {
  const note = "Forecast for your area, not yet at your doors: our street-level wind model still fails 3 of 4 wind-tunnel tests, so it isn't used here.";
  if (!f.ok) return { key: "wind", title: "Wind", big: null, unit: "", side: "", text: f.reason, source: "NWS hourly forecast for your area", tone: "plain", note };
  const day = f.data.hours.slice(0, 24).filter((h) => h.gustMph != null);
  const peak = day.reduce<(typeof day)[number] | null>((a, h) => (a && (a.gustMph ?? 0) >= (h.gustMph ?? 0) ? a : h), null);
  const now = f.data.hours[0];
  return {
    key: "wind",
    title: "Wind",
    big: r(now?.gustMph ?? now?.windMph) == null ? null : String(r(now?.gustMph ?? now?.windMph)),
    unit: "mph gusts",
    side: now?.windMph != null ? `${r(now.windMph)} mph from the ${compass(now.dirDeg)}` : "",
    text: peak ? `Strongest gusts in the next 24 hours: ${r(peak.gustMph)} mph, ${fmtTime(peak.t, f.data.timeZone)}.` : "",
    source: "NWS hourly forecast for your area",
    tone: (peak?.gustMph ?? 0) >= 58 ? "act" : (peak?.gustMph ?? 0) >= 40 ? "watch" : "quiet",
    note,
  };
}

/** Rain in the next 48 hours, in words. */
export function rainLine(f: Lookup<Forecast & { timeZone: string | null }>): string {
  if (!f.ok) return "";
  const total = f.data.rain.reduce((s, b) => s + b.inches, 0);
  if (total < 0.01) return "No rain expected in the next 48 hours.";
  const big = f.data.rain.reduce((a, b) => (b.inches > a.inches ? b : a));
  return `About ${total.toFixed(2)} in of rain expected in the next 48 hours, most of it from ${fmtTime(big.t, f.data.timeZone)}.`;
}
