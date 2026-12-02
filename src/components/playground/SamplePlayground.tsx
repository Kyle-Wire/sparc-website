"use client";

import * as React from "react";
import { PX, SketchPad, runs } from "./SketchPad";
import { DEFAULT_OPTIONS, compass, effects, fireZones, treeShadows, type Hazard, type Options, type Panel } from "@/lib/playground/effects";
import { checkSketch, defaults, ready, samplePlan, type Item, type Pt, type Sketch } from "@/lib/playground/sketch";
import { HEAT_HOURS, Lot3D } from "./Lot3D";
import "./playground.css";

/**
 * The public sample playground (Kyle, 1 Dec 2026): a made-up house anyone can
 * put projects on, with wind, heat, fire and flood answering at once. Every
 * answer here is worked out in the browser from closed-form physics and
 * published guidance (src/lib/playground/effects.ts), never a model run: the
 * buyer's own house goes through the full models after they buy.
 */

const KEY = "sparc:sample-sketch:v1";
const HAZARDS: { id: Hazard; name: string; colour: string }[] = [
  { id: "wind", name: "Wind", colour: "var(--wind)" },
  { id: "heat", name: "Heat", colour: "var(--heat)" },
  { id: "fire", name: "Fire", colour: "var(--fire)" },
  { id: "flood", name: "Flood", colour: "var(--flood)" },
];
const LEGEND: Record<Hazard, string> = {
  wind: "On the ground: arrows show the wind; green bands show the ground a barrier shelters, fading with distance. A barrier shorter than 10 times its height is drawn fainter.",
  heat: "In 3D, the house and trees cast their shadows from the real mid-July sun at the hour picked. On the flat plan, each grey disc is a tree's shadow at one hour from 9 AM to 5 PM; where they overlap, the shade lasts longer.",
  fire: "On the ground: the dark band is the first 5 ft around the house, the lighter one 5 to 30 ft.",
  flood: "On the ground: blue is where the rain runs off, the roof and the drive.",
};
const VERDICT: Record<Panel["verdict"], string> = { better: "better", worse: "worse", mixed: "mixed", none: "no change" };
const TIER: Record<string, string> = {
  A: "Arithmetic and geometry: the only error is in the sizes entered.",
  B: "Established field formulas and published guidance: shown with their ranges.",
};

function starter(): Sketch {
  const tree: Item = { id: "tree01", kind: "shade_tree", pts: [[9, 24]], vals: {} };
  const garden: Item = { id: "gdn001", kind: "rain_garden", pts: [[10, 7], [17, 7], [17, 11], [10, 11]], vals: {} };
  return { kind: "sparc-sketch", version: 1, frame: { kind: "demo" }, items: [tree, garden] };
}

function load(): Sketch {
  try {
    const raw = localStorage.getItem(KEY);
    const s = raw ? checkSketch(JSON.parse(raw), { w: 36, h: 40 }) : null;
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

function Overlay({ hazard, sketch, opts }: { hazard: Hazard; sketch: Sketch; opts: Options }) {
  const plan = React.useMemo(() => samplePlan(), []);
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

const STORMS = [1, 2, 3];
const WINDS = [0, 45, 90, 135, 180, 225, 270, 315];

export function SamplePlayground() {
  const plan = React.useMemo(() => samplePlan(), []);
  const [sketch, setSketch] = React.useState<Sketch>(starter);
  const [hazard, setHazard] = React.useState<Hazard>("heat");
  const [opts, setOpts] = React.useState<Options>(DEFAULT_OPTIONS);
  const [hour, setHour] = React.useState(15);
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

  const panels = effects(plan, sketch, opts);
  const p = panels[hazard];
  const hz = HAZARDS.find((h) => h.id === hazard)!;

  const detail = (
    <div className="spg-detail" style={{ ["--c" as string]: hz.colour }} aria-live="polite">
      <div className="spg-detail-head">
        <span className="kicker">{hz.name}</span>
        <span className={`spg-verdict v-${p.verdict}`}>{VERDICT[p.verdict]}</span>
      </div>
      <p className="spg-head">{p.head}</p>
      {p.big && (
        <p className="spg-big">
          <b>{p.big}</b> <span>{p.label}</span>
        </p>
      )}
      {hazard === "flood" && (
        <div className="spg-chips" role="group" aria-label="Rain in the storm">
          <span>Storm:</span>
          {STORMS.map((r) => (
            <button key={r} type="button" aria-pressed={opts.rainIn === r} onClick={() => setOpts({ ...opts, rainIn: r })}>
              {r} in of rain
            </button>
          ))}
        </div>
      )}
      {hazard === "heat" && (
        <div className="spg-chips" role="group" aria-label="Hour of the day in mid-July">
          <span>Sun at:</span>
          {HEAT_HOURS.map((h) => (
            <button key={h} type="button" aria-pressed={hour === h} onClick={() => setHour(h)}>
              {h > 12 ? `${h - 12} PM` : h === 12 ? "noon" : `${h} AM`}
            </button>
          ))}
        </div>
      )}
      {hazard === "wind" && (
        <div className="spg-chips" role="group" aria-label="Where the wind comes from">
          <span>Wind from:</span>
          {WINDS.map((d) => (
            <button key={d} type="button" aria-pressed={opts.windFrom === d} onClick={() => setOpts({ ...opts, windFrom: d })}>
              {compass(d)[0].toUpperCase() + compass(d).slice(1)}
            </button>
          ))}
        </div>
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
            <b>How sure, {t}:</b> {TIER[t]}{" "}
          </span>
        ))}
        {p.sources.length > 0 && (
          <>
            Sources:{" "}
            {p.sources.map((s, i) => (
              <React.Fragment key={s.url}>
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
        const q = panels[h.id];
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

  return (
    <div className="spg">
      <SketchPad
        plan={plan}
        sketch={sketch}
        onChange={change}
        overlay={layer ? <Overlay hazard={hazard} sketch={sketch} opts={opts} /> : null}
        side
        aside={tilesEl}
        notice={false}
        view={(a) => (
          <Lot3D plan={plan} sketch={sketch} hazard={hazard} opts={opts} hour={hour} drawing={a.drawing} selected={a.selected} tap={a.tap} select={a.select} flat={a.flat} layer={layer} onLayer={setLayer} />
        )}
        under={detail}
        planNote="A made-up house on a 79 by 105 ft lot, with Philadelphia's sun. Pick a project, then tap the ground to put it on the lot. Drag sideways to turn the view. Tap a hazard to see its layer."
      />
      <div className="spg-foot">
        <button type="button" className="btn btn-sm" onClick={() => change(starter())}>
          Start over
        </button>
        <button type="button" className="btn btn-sm" onClick={() => change({ ...sketch, items: [] })}>
          Clear the lot
        </button>
        <p className="sk-small">
          A sketch on a sample house, worked out in your browser from standard formulas and published guidance. It shows what a project tends to change, not
          what it will do at any real house, and it is not a design. On your own house, after you buy, the full models run with your projects in them.
        </p>
      </div>
    </div>
  );
}
