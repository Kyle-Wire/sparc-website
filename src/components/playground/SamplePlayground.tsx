"use client";

import * as React from "react";
import { PX, SketchPad, runs } from "./SketchPad";
import { DEFAULT_OPTIONS, compass, effects, fireZones, treeShadows, type Hazard, type Options, type Panel } from "@/lib/playground/effects";
import { checkSketch, defaults, ready, type Item, type Plan, type Pt, type Sketch } from "@/lib/playground/sketch";
import { patchPlan } from "@/lib/playground/patch";
import { Lot3D } from "./Lot3D";
import {
  CHANGE,
  FLOOD_CLASSES,
  HEAT_CLASSES,
  PET,
  PET_HOURS,
  STORMS,
  WIND_CLASSES,
  atWalls,
  floodColour,
  floodRun,
  ground,
  heatColour,
  petField,
  shadeAt,
  stormInches,
  windColour,
  windField,
  type FloodResult,
  type PetHour,
  type StormId,
} from "@/lib/playground/fields";
import "./playground.css";

/**
 * The public sample playground (Kyle, 1 Dec 2026): since 8 Dec a real patch
 * of our Philadelphia sample block (src/lib/playground/patch.ts: lidar ground,
 * mapped buildings, FloodSim, HeatSim and WindSim runs) anyone can
 * put projects on, with wind, heat, fire and flood answering at once. Since
 * 2 Dec (Kyle: "we should see the flood map under a specific rainfall event
 * ... then we would place the pieces and it would emulate the change"), each
 * hazard is a map in the report's colours, worked out in the browser for this
 * patch (src/lib/playground/fields.ts): a small flood model under an
 * Atlas 14 storm, feels-like heat from sun and shade, and the share of the open
 * wind. The notes under each map come from closed-form physics and published
 * guidance (src/lib/playground/effects.ts). The buyer's own house goes through
 * the full models after they buy.
 */

const KEY = "sparc:sample-sketch:v2";
const HAZARDS: { id: Hazard; name: string; colour: string }[] = [
  { id: "wind", name: "Wind", colour: "var(--wind)" },
  { id: "heat", name: "Heat", colour: "var(--heat)" },
  { id: "fire", name: "Fire", colour: "var(--fire)" },
  { id: "flood", name: "Flood", colour: "var(--flood)" },
];
const LEGEND: Record<Hazard, string> = {
  wind: "The share of the open wind left at each spot, in the report's classes. The map as it is comes from WindSim's run of this neighborhood for the most common wind. These back yards are already sheltered by the rows of houses, so most projects change little here. What you add is a simple shelter rule on top: calmest close behind a fence, hedge or tree, fading by about 15 heights behind a solid barrier and 30 behind one about half open.",
  heat: "Feels-like temperature (PET) at the hour picked on a hot mid-July day, in the report's classes. The map as it is comes from HeatSim's run of this block on the hottest day of July 2025. Where your project puts new shade, the spot takes HeatSim's value for shade at that hour. PET is not the air temperature.",
  fire: "This is a city block where wildfire is not a likely hazard. The notes below show what each project would do to a house's fire exposure where it is.",
  flood: "A small flood model of this patch, run in your browser on the real ground: NOAA's Philadelphia rain for the storm falls on the yards and streets, runs downhill over the lidar ground and soaks in a little. Roofs drain to the sewer, as they mostly do here. It is quicker and rougher than FloodSim: tap FloodSim's full run to compare. Pale blue is water under 2 in, which the report does not draw.",
};
const VERDICT: Record<Panel["verdict"], string> = { better: "better", worse: "worse", mixed: "mixed", none: "no change" };
const TIER: Record<string, string> = {
  M: "A small model of this real patch, run in your browser on top of the full models' maps. It shows how a project changes the map here, not what it will do at your house.",
  A: "Arithmetic and geometry: the only error is in the sizes entered.",
  B: "Established field formulas and published guidance: shown with their ranges.",
};

/** The patch opens as it is, with nothing on it: the first thing to see is where the water stands. */
function starter(): Sketch {
  return { kind: "sparc-sketch", version: 1, frame: { kind: "demo" }, items: [] };
}

function load(): Sketch {
  try {
    const raw = localStorage.getItem(KEY);
    const s = raw ? checkSketch(JSON.parse(raw), { w: 90, h: 80 }) : null;
    return s ?? starter();
  } catch {
    return starter();
  }
}

/** The ground a barrier shelters, swept downwind: bands that fade with distance. */
function shelter(it: Item, windFrom: number): { d: string; o: number }[] {
  const v = { ...defaults(it.kind), ...it.vals } as Record<string, number & string>;
  const a = (windFrom * Math.PI) / 180;
  const u: Pt = [-Math.sin(a), Math.cos(a)],
    n: Pt = [-u[1], u[0]];
  const H = v.height;
  const solid = it.kind === "windbreak" && v.type !== "hedge";
  const segs: [Pt, Pt][] = [];
  if (it.kind === "shade_tree") {
    const r = v.spread / 2,
      c = it.pts[0];
    segs.push([
      [c[0] - n[0] * r, c[1] - n[1] * r],
      [c[0] + n[0] * r, c[1] + n[1] * r],
    ]);
  } else for (let i = 1; i < it.pts.length; i++) segs.push([it.pts[i - 1], it.pts[i]]);
  const bands = solid ? [[0, 4, 0.22], [4, 8, 0.12]] : [[0, 5, 0.22], [5, 15, 0.13], [15, 30, 0.06]];
  // a barrier shorter than 10 times its height lets wind round its ends: draw its shelter fainter
  const across = segs.flat().map((q) => q[0] * n[0] + q[1] * n[1]);
  const fade = Math.min(1, (Math.max(...across) - Math.min(...across)) / (10 * H));
  const out: { d: string; o: number }[] = [];
  for (const [d0, d1, o0] of bands) {
    const o = o0 * Math.max(0.25, fade);
    for (const [p, q] of segs) {
      const P = (pt: Pt, d: number) => `${Math.round((pt[0] + u[0] * d * H) * PX)},${Math.round((pt[1] + u[1] * d * H) * PX)}`;
      out.push({ d: `M${P(p, d0)}L${P(q, d0)}L${P(q, d1)}L${P(p, d1)}Z`, o });
    }
  }
  return out;
}

function FieldOverlay({ field, plan }: { field: (string | null)[]; plan: Plan }) {
  const by = new Map<string, number[]>();
  field.forEach((c, k) => {
    if (!c) return;
    const list = by.get(c);
    if (list) list.push(k);
    else by.set(c, [k]);
  });
  return (
    <g pointerEvents="none">
      {[...by].flatMap(([c, ks]) =>
        runs(plan, ks).map((r) => <rect key={`${c}${r.x}-${r.y}`} x={r.x * PX} y={r.y * PX} width={r.w * PX + 0.5} height={PX + 0.5} fill={c} fillOpacity={0.85} />),
      )}
    </g>
  );
}

function Overlay({ hazard, sketch, opts, field, plan }: { hazard: Hazard; sketch: Sketch; opts: Options; field: (string | null)[] | null; plan: Plan }) {
  if (field && hazard !== "fire") return <FieldOverlay field={field} plan={plan} />;
  const drawn = sketch.items.filter((i) => ready(i) && i.pts.length);
  const clip = (g: React.ReactNode) => (
    <g pointerEvents="none" clipPath="url(#spg-clip)">
      <defs>
        <clipPath id="spg-clip">
          <rect x={0} y={0} width={plan.w * PX} height={plan.h * PX} />
        </clipPath>
      </defs>
      {g}
    </g>
  );
  if (hazard === "fire") {
    const z = fireZones(plan);
    return (
      <g pointerEvents="none">
        {runs(plan, z.mid).map((r) => (
          <rect key={`m${r.x}-${r.y}`} x={r.x * PX} y={r.y * PX} width={r.w * PX + 0.5} height={PX + 0.5} fill="var(--fire)" fillOpacity={0.07} />
        ))}
        {runs(plan, z.near).map((r) => (
          <rect key={`n${r.x}-${r.y}`} x={r.x * PX} y={r.y * PX} width={r.w * PX + 0.5} height={PX + 0.5} fill="var(--fire)" fillOpacity={0.22} />
        ))}
      </g>
    );
  }
  if (hazard === "heat") {
    const shadows = drawn.filter((i) => i.kind === "shade_tree").flatMap((t) => treeShadows(t, plan.lat ?? 40, 0));
    return clip(
      <>
        {shadows.map((s, i) => (
          <circle key={i} cx={Math.round(s.c[0] * PX)} cy={Math.round(s.c[1] * PX)} r={Math.round(s.r * PX)} fill="var(--ink)" fillOpacity={0.07} />
        ))}
      </>,
    );
  }
  if (hazard === "wind") {
    const a = (opts.windFrom * Math.PI) / 180;
    const u: Pt = [-Math.sin(a), Math.cos(a)];
    const W = plan.w * PX,
      H = plan.h * PX;
    // arrows coming in from the upwind side, across the plan
    const n: Pt = [-u[1], u[0]];
    const R = 0.4 * Math.min(W, H);
    const arrows: Pt[] = [-2, -1, 0, 1, 2].map((k) => [W / 2 - u[0] * R + n[0] * k * 0.22 * W, H / 2 - u[1] * R + n[1] * k * 0.22 * H]);
    return clip(
      <>
        <defs>
          <marker id="spg-ah" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M0 0L6 3L0 6z" fill="var(--wind)" />
          </marker>
        </defs>
        {drawn
          .filter((i) => i.kind === "windbreak" || i.kind === "shade_tree")
          .flatMap((it) => shelter(it, opts.windFrom).map((b, j) => <path key={`${it.id}${j}`} d={b.d} fill="var(--wind)" fillOpacity={b.o} />))}
        {arrows.map((p, i) => (
          <line
            key={i}
            x1={Math.round(p[0])}
            y1={Math.round(p[1])}
            x2={Math.round(p[0] + u[0] * 70)}
            y2={Math.round(p[1] + u[1] * 70)}
            stroke="var(--wind)"
            strokeWidth={2.5}
            markerEnd="url(#spg-ah)"
          />
        ))}
      </>,
    );
  }
  // flood: where the rain runs off
  return (
    <g pointerEvents="none">
      {[...runs(plan, plan.house), ...runs(plan, plan.paving ?? [])].map((r) => (
        <rect key={`f${r.x}-${r.y}`} x={r.x * PX} y={r.y * PX} width={r.w * PX + 0.5} height={PX + 0.5} fill="var(--flood)" fillOpacity={0.3} />
      ))}
    </g>
  );
}

const WINDS = [0, 45, 90, 135, 180, 225, 270, 315];

const EMPTY: Sketch = { kind: "sparc-sketch", version: 1, frame: { kind: "demo" }, items: [] };
const IN = 0.0254;
const inches = (m: number) => (m < 0.25 * IN ? "0" : (m / IN).toFixed(m < 10 * IN ? 1 : 0));
const fahr = (c: number) => Math.round((c * 9) / 5 + 32);
const hourName = (h: number) => (h > 12 ? `${h - 12} PM` : h === 12 ? "noon" : `${h} AM`);
const SRC_MAP = {
  atlas: { text: "NOAA Atlas 14, rainfall frequency for Philadelphia", url: "https://hdsc.nws.noaa.gov/pfds/" },
  floodsim: { text: "FloodSim's land-cover and soil defaults (Manning's n, infiltration)", url: "https://sparclabs.co/how-we-test" },
  heat: { text: "HeatSim's feels-like (PET) on our Philadelphia sample block", url: "https://sparclabs.co/example" },
};

/** Runs the flood model in a worker; the yard as it is and the yard with projects, per storm. */
function useFlood(plan: Plan, sketch: Sketch, storm: StormId) {
  const [runs, setRuns] = React.useState<Record<string, FloodResult>>({});
  const [latest, setLatest] = React.useState<{ key: string; r: FloodResult } | null>(null);
  const worker = React.useRef<Worker | null>(null);
  const live = sketch.items.filter((i) => ready(i));
  const keyNow = `${storm}|${JSON.stringify(live)}`;
  const keyBase = `${storm}|[]`;
  React.useEffect(() => {
    try {
      worker.current = new Worker(new URL("./flood.worker.ts", import.meta.url));
      worker.current.onmessage = (e: MessageEvent<{ tag: string; result: FloodResult }>) => {
        const { tag, result } = e.data;
        setRuns((m) => ({ ...m, [tag]: result }));
        setLatest((l) => (tag.endsWith("|[]") && l && !l.key.endsWith("|[]") ? l : { key: tag, r: result }));
      };
    } catch {
      worker.current = null;
    }
    return () => worker.current?.terminate();
  }, []);
  React.useEffect(() => {
    const t = setTimeout(() => {
      const want: [string, Sketch][] = [[keyBase, EMPTY]];
      if (keyNow !== keyBase) want.push([keyNow, { ...EMPTY, items: live }]);
      for (const [tag, sk] of want) {
        if (runs[tag]) {
          if (tag === keyNow) setLatest({ key: tag, r: runs[tag] });
          continue;
        }
        if (worker.current) worker.current.postMessage({ tag, sketch: sk, storm });
        else {
          const r = floodRun(plan, sk, storm);
          setRuns((m) => ({ ...m, [tag]: r }));
          if (tag === keyNow) setLatest({ key: tag, r });
        }
      }
    }, 150);
    return () => clearTimeout(t);
    // live is derived from keyNow
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyNow, keyBase, storm]);
  const base = runs[keyBase] ?? null;
  const now = runs[keyNow] ?? (latest && latest.key.startsWith(`${storm}|`) ? latest.r : null);
  return { base, now, busy: !runs[keyNow] || !base, same: keyNow === keyBase };
}

type Mode = "map" | "change" | "full";
const HELD = "#3b7fb5";

export function SamplePlayground() {
  const plan = React.useMemo(() => patchPlan(), []);
  const [sketch, setSketch] = React.useState<Sketch>(starter);
  const [hazard, setHazard] = React.useState<Hazard>("flood");
  const [opts, setOpts] = React.useState<Options>(DEFAULT_OPTIONS);
  const [hour, setHour] = React.useState<PetHour>(15);
  const [storm, setStorm] = React.useState<StormId>(100);
  const [mode, setMode] = React.useState<Mode>("map");
  const [layer, setLayer] = React.useState(true);

  React.useEffect(() => {
    // Read once after hydration (the server has no storage); same pattern as Playground.
    const read = () => setSketch(load());
    read();
  }, []);
  const change = (s: Sketch) => {
    setSketch(s);
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      /* private window: the sketch just isn't kept */
    }
  };

  const o = { ...opts, rainIn: Math.round(stormInches(storm) * 10) / 10 };
  const panels = effects(plan, sketch, o);
  const flood = useFlood(plan, sketch, storm);
  const heatNow = React.useMemo(() => petField(plan, sketch, hour), [plan, sketch, hour]);
  const heatBase = React.useMemo(() => petField(plan, EMPTY, hour), [plan, hour]);
  const windFrom = plan.full?.windFrom ?? opts.windFrom;
  const windNow = React.useMemo(() => windField(plan, sketch, windFrom), [plan, sketch, windFrom]);
  const windBase = React.useMemo(() => windField(plan, EMPTY, windFrom), [plan, windFrom]);
  const shadeShare = (sk: Sketch) => {
    const sh = shadeAt(plan, sk, hour);
    const open = plan.lot.filter((k) => !Number.isNaN(heatNow[k]));
    return open.length ? open.filter((k) => sh[k]).length / open.length : 0;
  };
  const shadeNow = shadeShare(sketch),
    shadeBase = shadeShare(EMPTY);

  // the map for the hazard picked, and its key
  const diff = (a: Float32Array, b: Float32Array, step: number, good: "lower" | "higher", show?: (k: number) => boolean) =>
    Array.from(a, (x, k) => {
      if (Number.isNaN(x) || Number.isNaN(b[k]) || (show && !show(k))) return null;
      const d = x - b[k];
      if (Math.abs(d) < step) return null;
      return (d < 0) === (good === "lower") ? CHANGE.drier : CHANGE.wetter;
    });
  let field: (string | null)[] | null = null;
  let legend: { title: string; items: [string, string][] } | null = null;
  const words = { flood: ["Drier", "Wetter"], heat: ["Cooler", "Hotter"], wind: ["Calmer", "Windier"] } as const;
  let water: Float32Array | null = null;
  const stormK = STORMS.findIndex((x) => x.id === storm);
  if (hazard === "flood" && mode === "full" && plan.full) {
    // FloodSim's own run of the whole neighbourhood, cut to this patch: as it is, no projects
    water = Float32Array.from(plan.full.flood[stormK], (cm) => cm / 100);
    field = Array.from(water, (d) => floodColour(d));
    legend = { title: `FloodSim's full run, ${STORMS[stormK].name}`, items: FLOOD_CLASSES.colours.map((c, i) => [c, FLOOD_CLASSES.labels[i]]) };
  } else if (hazard === "flood" && flood.now) {
    const now = flood.now.peak,
      base = flood.base?.peak;
    if (mode === "change" && base) {
      // a project that holds water by design (a garden's bowl, a swale, a drain's trench) is marked as holding, not as wetter
      const dig = ground(plan, sketch);
      const holds = (k: number) => dig(((k % plan.w) + 0.5) * plan.cell, (Math.floor(k / plan.w) + 0.5) * plan.cell) < -0.01;
      // drier or wetter: shallower or deeper by 1.5 cm, or standing at least 5 minutes less or more
      const wn = flood.now.wetSec,
        wb = flood.base!.wetSec;
      field = Array.from(now, (x, k) => {
        if (holds(k)) return x >= 0.02 ? HELD : null;
        if (Math.max(x, base[k]) < 0.05) return null;
        const d = x - base[k],
          dw = wn[k] - wb[k];
        if (d <= -0.015 || dw <= -300) return CHANGE.drier;
        if (d >= 0.015 || dw >= 300) return CHANGE.wetter;
        return null;
      });
      legend = { title: "Change from the yards as they are", items: [[CHANGE.drier, words.flood[0]], [CHANGE.wetter, words.flood[1]], [HELD, "Held in your project"]] };
    } else {
      water = now;
      field = Array.from(now, (d) => floodColour(d));
      legend = { title: `Deepest water, ${STORMS.find((x) => x.id === storm)!.name}`, items: [["#e6f1f4", "under 2 in"], ...FLOOD_CLASSES.colours.map((c, i): [string, string] => [c, FLOOD_CLASSES.labels[i]])] };
    }
  } else if (hazard === "heat") {
    if (mode === "change") {
      field = diff(heatNow, heatBase, 1, "lower");
      legend = { title: "Change from the yards as they are", items: [[CHANGE.drier, words.heat[0]], [CHANGE.wetter, words.heat[1]]] };
    } else {
      field = Array.from(heatNow, (p) => (Number.isNaN(p) ? null : heatColour(p)));
      legend = { title: `Feels like (PET), ${hourName(hour)}`, items: HEAT_CLASSES.colours.map((c, i) => [c, HEAT_CLASSES.labels[i]]) };
    }
  } else if (hazard === "wind") {
    if (mode === "change") {
      field = diff(windNow, windBase, 0.05, "lower");
      legend = { title: "Change from the yards as they are", items: [[CHANGE.drier, words.wind[0]], [CHANGE.wetter, words.wind[1]]] };
    } else {
      field = Array.from(windNow, (r) => (Number.isNaN(r) ? null : windColour(r)));
      legend = { title: `Share of the open wind, from the ${compass(windFrom)}`, items: WIND_CLASSES.colours.map((c, i) => [c, WIND_CLASSES.labels[i]]) };
    }
  }

  // what the maps say, ahead of the notes from guidance
  const projects = sketch.items.some((i) => ready(i));
  const model = (h: Hazard): Partial<Panel> & { compare?: [string, string, string] } => {
    if (h === "flood") {
      const b = flood.base,
        n = flood.now;
      const st = STORMS.find((x) => x.id === storm)!;
      const rain = `${stormInches(storm).toFixed(1)} in of rain in an hour`;
      if (!b || !n) return { head: `Running the ${st.name} (${rain}) over the yards…` };
      const wallFt = Math.round(b.wallLen / 0.3048);
      const asIs = `In a ${st.name} (${rain}), water stands up to ${inches(b.wall)} in deep against the back walls${wallFt ? `, along ${wallFt} ft of wall` : ""}. Half an hour after the rain stops, ${inches(b.wallEnd)} in is still there.`;
      if (!projects || flood.same) return { head: asIs, big: `${inches(b.wall)} in`, label: "deepest water against the back walls", verdict: "none" };
      const better = n.wall < b.wall - 0.25 * IN || n.wallEnd < b.wallEnd - 0.25 * IN;
      const worse = n.wall > b.wall + 0.25 * IN || n.wallEnd > b.wallEnd + 0.25 * IN;
      return {
        head:
          better || worse
            ? `With your projects, water stands up to ${inches(n.wall)} in deep against the back walls, and ${n.wallEnd < 0.25 * IN ? "none is left" : `${inches(n.wallEnd)} in is left`} half an hour after the rain (as it is: ${inches(b.wall)} in, then ${inches(b.wallEnd)} in).`
            : `Your projects don't change the water against the back walls in this storm: up to ${inches(n.wall)} in, with ${inches(n.wallEnd)} in left half an hour after the rain.`,
        big: `${inches(n.wall)} in`,
        label: "deepest water against the back walls",
        verdict: better && !worse ? "better" : worse && !better ? "worse" : better && worse ? "mixed" : "none",
        compare: ["Against the back walls, deepest / after ½ hour", `${inches(b.wall)} / ${inches(b.wallEnd)} in`, `${inches(n.wall)} / ${inches(n.wallEnd)} in`],
      };
    }
    if (h === "heat") {
      const P = PET[hour];
      const asIs = `At ${hourName(hour)}, ${Math.round(shadeBase * 100)}% of the yard is in shade. In shade it feels about ${fahr(P.shade)} °F; in sun, about ${fahr(P.sun)} °F.`;
      if (!projects) return { head: asIs, big: `${Math.round(shadeBase * 100)}%`, label: `of the yard in shade at ${hourName(hour)}`, verdict: "none" };
      const d = shadeNow - shadeBase;
      return {
        head:
          Math.abs(d) >= 0.01
            ? `At ${hourName(hour)}, your projects ${d > 0 ? "shade" : "take shade off"} ${Math.round(Math.abs(d) * 100)}% ${d > 0 ? "more" : ""} of the yard, where it feels about ${fahr(P.shade)} °F instead of ${fahr(P.sun)} °F in sun.`.replace("  ", " ")
            : `At ${hourName(hour)}, your projects don't change the shade on the yard. In shade it feels about ${fahr(P.shade)} °F; in sun, about ${fahr(P.sun)} °F.`,
        big: `${Math.round(shadeNow * 100)}%`,
        label: `of the yard in shade at ${hourName(hour)}`,
        verdict: d >= 0.01 ? "better" : d <= -0.01 ? "worse" : panels.heat.verdict,
        compare: [`Yard in shade at ${hourName(hour)}`, `${Math.round(shadeBase * 100)}%`, `${Math.round(shadeNow * 100)}%`],
      };
    }
    if (h === "wind") {
      const b = atWalls(plan, windBase),
        n = atWalls(plan, windNow);
      const from = compass(windFrom);
      const asIs = `Around the yards' walls, a wind from the ${from} blows at ${Math.round(b * 100)}% of the open wind on average.`;
      if (!projects) return { head: asIs, big: `${Math.round(b * 100)}%`, label: "of the open wind at the walls", verdict: "none" };
      const d = n - b;
      return {
        head:
          Math.abs(d) >= 0.02
            ? `With your projects, a wind from the ${from} reaches the walls at ${Math.round(n * 100)}% of the open wind on average, against ${Math.round(b * 100)}% as it is.`
            : `Your projects don't change the wind at the walls for a wind from the ${from}: ${Math.round(n * 100)}% of the open wind.`,
        big: `${Math.round(n * 100)}%`,
        label: "of the open wind at the walls",
        verdict: d <= -0.02 ? "better" : d >= 0.02 ? "worse" : "none",
        compare: ["Open wind at the walls", `${Math.round(b * 100)}%`, `${Math.round(n * 100)}%`],
      };
    }
    return {};
  };
  const shown = (h: Hazard): Panel & { compare?: [string, string, string] } => {
    const base = panels[h];
    if (h === "fire") return base;
    const m =
      h === "flood" && mode === "full" && plan.full
        ? {
            head: `This is FloodSim's own run of the whole neighborhood in the ${STORMS[stormK].name}, cut to this patch, as the yards are. Your projects are not in it. The quick model on the other two maps is rougher: in the 100-year storm it lands within one depth class of this run on 92% of the yard.`,
            big: undefined,
            compare: undefined,
            verdict: "none" as const,
          }
        : model(h);
    const sources = h === "flood" ? [SRC_MAP.atlas, SRC_MAP.floodsim, ...base.sources] : h === "heat" ? [SRC_MAP.heat, ...base.sources] : base.sources;
    return { ...base, ...m, notes: base.notes, tiers: ["M", ...base.tiers.filter((t) => t !== "M")], sources };
  };
  const p = shown(hazard);
  const hz = HAZARDS.find((h) => h.id === hazard)!;

  const detail = (
    <div className="spg-detail" style={{ ["--c" as string]: hz.colour }} aria-live="polite">
      <div className="spg-detail-head">
        <span className="kicker">{hz.name}</span>
        <span className={`spg-verdict v-${p.verdict}`}>{VERDICT[p.verdict]}</span>
      </div>
      {hazard === "flood" && (
        <div className="spg-chips" role="group" aria-label="Storm">
          <span>Storm:</span>
          {STORMS.map((r) => (
            <button key={r.id} type="button" aria-pressed={storm === r.id} onClick={() => setStorm(r.id)}>
              {r.id}-year, {(r.mm[4] / 25.4).toFixed(1)} in
            </button>
          ))}
        </div>
      )}
      {hazard === "heat" && (
        <div className="spg-chips" role="group" aria-label="Hour of the day in mid-July">
          <span>Hour:</span>
          {PET_HOURS.map((h) => (
            <button key={h} type="button" aria-pressed={hour === h} onClick={() => setHour(h)}>
              {hourName(h)}
            </button>
          ))}
        </div>
      )}
      {hazard === "wind" && !plan.full && (
        <div className="spg-chips" role="group" aria-label="Where the wind comes from">
          <span>Wind from:</span>
          {WINDS.map((d) => (
            <button key={d} type="button" aria-pressed={opts.windFrom === d} onClick={() => setOpts({ ...opts, windFrom: d })}>
              {compass(d)[0].toUpperCase() + compass(d).slice(1)}
            </button>
          ))}
        </div>
      )}
      {hazard !== "fire" && (
        <div className="spg-mode" role="group" aria-label="What the map shows">
          <span>Map:</span>
          <button type="button" aria-pressed={mode === "map" || (mode === "full" && hazard !== "flood")} onClick={() => setMode("map")}>
            {hazard === "flood" ? "Water depth" : hazard === "heat" ? "Feels like" : "Wind"}
          </button>
          <button type="button" aria-pressed={mode === "change"} onClick={() => setMode("change")}>
            Change from your projects
          </button>
          {hazard === "flood" && plan.full && (
            <button type="button" aria-pressed={mode === "full"} onClick={() => setMode("full")}>
              FloodSim&apos;s full run
            </button>
          )}
        </div>
      )}
      <p className="spg-head">{p.head}</p>
      {p.compare ? (
        <div className="spg-compare">
          <div>
            <span>As it is</span>
            <b>{p.compare[1]}</b>
          </div>
          <div>
            <span>With your projects</span>
            <b>{p.compare[2]}</b>
          </div>
        </div>
      ) : (
        p.big && (
          <p className="spg-big">
            <b>{p.big}</b> <span>{p.label}</span>
          </p>
        )
      )}
      <p className="spg-legend">{LEGEND[hazard]}</p>
      {p.notes.length > 0 && (
        <ul className="spg-notes">
          {p.notes.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      )}
      <p className="spg-how">
        {p.tiers.map((t) => (
          <span key={t}>
            <b>How sure, {t === "M" ? "map" : t}:</b> {TIER[t]}{" "}
          </span>
        ))}
        {p.sources.length > 0 && (
          <>
            Sources:{" "}
            {p.sources.map((s, i) => (
              <React.Fragment key={s.url + s.text}>
                {i > 0 && "; "}
                <a href={s.url} target="_blank" rel="noreferrer">
                  {s.text}
                </a>
              </React.Fragment>
            ))}
            .
          </>
        )}
      </p>
    </div>
  );

  const tilesEl = (
    <div className="spg-tiles" role="tablist" aria-label="What changed">
      {HAZARDS.map((h) => {
        const q = h.id === hazard ? p : shown(h.id);
        return (
          <button
            key={h.id}
            type="button"
            role="tab"
            aria-selected={hazard === h.id}
            className="spg-tile"
            style={{ ["--c" as string]: h.colour }}
            onClick={() => setHazard(h.id)}
          >
            <span className="kicker">{h.name}</span>
            <span className={`spg-verdict v-${q.verdict}`}>{VERDICT[q.verdict]}</span>
            {q.big && <b className="spg-tile-big">{q.big}</b>}
          </button>
        );
      })}
    </div>
  );

  const busy = hazard === "flood" && flood.busy ? "Running the storm…" : null;
  return (
    <div className="spg">
      <SketchPad
        plan={plan}
        sketch={sketch}
        onChange={change}
        overlay={layer ? <Overlay hazard={hazard} sketch={sketch} opts={opts} field={field} plan={plan} /> : null}
        side
        aside={tilesEl}
        notice
        view={(a) => (
          <Lot3D
            plan={plan}
            sketch={sketch}
            hazard={hazard}
            opts={opts}
            hour={hour}
            drawing={a.drawing}
            selected={a.selected}
            tap={a.tap}
            select={a.select}
            flat={a.flat}
            layer={layer}
            onLayer={setLayer}
            field={field}
            water={layer ? water : null}
            legend={legend}
            busy={busy}
          />
        )}
        under={detail}
        planNote="Real back yards on our Philadelphia sample block: lidar ground, mapped buildings, 295 by 262 ft. Pick a project, then tap the ground to place it. Drag sideways to turn the view. Tap a hazard to see its map."
      />
      <div className="spg-foot">
        <button type="button" className="btn btn-sm" onClick={() => change(starter())}>
          Start over
        </button>
        <button type="button" className="btn btn-sm" onClick={() => change({ ...sketch, items: [] })}>
          Clear the lot
        </button>
        <p className="sk-small">
          Real ground and buildings from a patch of our Philadelphia sample block, with the full models&apos; maps as the starting point. What your projects change is
          worked out in your browser by a small flood model, sun and shade, and a wind shelter rule. It shows how a project changes things here, not what it will
          do at your house, and it is not a design. After you buy, the flood what-if is built for your own lot where its check passes there.
        </p>
      </div>
    </div>
  );
}
