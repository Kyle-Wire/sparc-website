"use client";

import * as React from "react";
import {
  KIND,
  KINDS,
  MAX_ITEMS,
  ON_HOUSE,
  checks,
  clampVal,
  defaults,
  describe,
  fromShown,
  FIELD_UNIT,
  isCustom,
  newId,
  showValue,
  toShown,
  type Field,
  type Item,
  type Plan,
  type Pt,
  type Sketch,
} from "@/lib/playground/sketch";

export const PX = 22; // svg units per metre (the svg scales to its box)
const FT = 0.3048;

/** The outline of a set of cells, as one path of cell edges. */
export function outline(plan: Plan, cells: number[]): string {
  const set = new Set(cells);
  let d = "";
  for (const k of cells) {
    const i = k % plan.w, j = Math.floor(k / plan.w), x = i * PX, y = j * PX;
    if (!set.has(k - plan.w) || j === 0) d += `M${x},${y}h${PX}`;
    if (!set.has(k + plan.w) || j === plan.h - 1) d += `M${x},${y + PX}h${PX}`;
    if (!set.has(k - 1) || i === 0) d += `M${x},${y}v${PX}`;
    if (!set.has(k + 1) || i === plan.w - 1) d += `M${x + PX},${y}v${PX}`;
  }
  return d;
}

/** Runs of cells along each row, so a plan draws as a few rectangles, not one per cell. */
export function runs(plan: Plan, cells: number[]): { x: number; y: number; w: number }[] {
  const set = new Set(cells),
    out: { x: number; y: number; w: number }[] = [];
  for (let j = 0; j < plan.h; j++) {
    let start = -1;
    for (let i = 0; i <= plan.w; i++) {
      const on = i < plan.w && set.has(j * plan.w + i);
      if (on && start < 0) start = i;
      if (!on && start >= 0) {
        out.push({ x: start, y: j, w: i - start });
        start = -1;
      }
    }
  }
  return out;
}

function NumberField({ f, value, onChange }: { f: Field; value: number | string; onChange: (v: number | string) => void }) {
  if (f.show === "choice") {
    return (
      <select value={String(value)} onChange={(e) => onChange(e.target.value)}>
        {f.choices!.map((c) => (
          <option key={c.value} value={c.value}>
            {c.label}
          </option>
        ))}
      </select>
    );
  }
  const shown = +toShown(f, Number(value)).toFixed(f.show === "pct" || f.show === "ft" ? 0 : 1);
  const lo = f.min != null ? +toShown(f, f.min).toFixed(1) : undefined,
    hi = f.max != null ? +toShown(f, f.max).toFixed(1) : undefined;
  return (
    <span className="sk-num">
      <input
        type="number"
        inputMode="decimal"
        step={f.show === "pct" || f.show === "ft" ? 1 : 0.5}
        min={lo}
        max={hi}
        defaultValue={shown}
        key={shown}
        onBlur={(e) => {
          const n = Number(e.target.value);
          const v = clampVal(f, fromShown(f, n));
          onChange(v);
          e.target.value = String(+toShown(f, Number(v)).toFixed(f.show === "pct" || f.show === "ft" ? 0 : 1));
        }}
      />
      <span>{f.show === "ftin" ? "ft" : FIELD_UNIT[f.show]}</span>
      {lo != null && hi != null && (
        <small>
          {lo} to {hi}
        </small>
      )}
    </span>
  );
}

function ItemCard({
  item,
  plan,
  selected,
  onSelect,
  onChange,
  onRemove,
}: {
  item: Item;
  plan: Plan | null;
  selected: boolean;
  onSelect: () => void;
  onChange: (it: Item) => void;
  onRemove: () => void;
}) {
  const k = KIND[item.kind];
  const vals = { ...defaults(item.kind), ...item.vals };
  const notes = checks(item, plan);
  const custom = isCustom(item);
  return (
    <li className={`sk-item${selected ? " on" : ""}`} style={{ ["--k" as string]: k.colour }}>
      <button type="button" className="sk-item-head" onClick={onSelect} aria-pressed={selected}>
        <i aria-hidden />
        <b>{k.name}</b>
        {custom && <span className="sk-tag">your numbers</span>}
      </button>
      <p className="sk-desc">
        {item.pts.length || ON_HOUSE.includes(k.shape) ? describe(item, plan) : "Not drawn: the models put it where it usually goes."}
      </p>
      {notes.map((n) => (
        <p key={n} className="sk-warn">
          {n}
        </p>
      ))}
      {k.fields.length > 0 && (
        <details className="sk-more">
          <summary>Change the numbers</summary>
          <p className="sk-small">
            These are typical published values. Changing them does not make the result a design. The models take what you enter, within what they can run.
          </p>
          <div className="sk-fields">
            {k.fields.map((f) => (
              <label key={f.key}>
                <span className="sk-label">{f.label}</span>
                <NumberField f={f} value={vals[f.key]} onChange={(v) => onChange({ ...item, vals: { ...item.vals, [f.key]: v } })} />
                <small>
                  {f.help} Typical published value: {showValue(f, f.def)} ({f.from}).
                </small>
              </label>
            ))}
          </div>
          <div className="sk-row">
            {custom && (
              <button type="button" className="btn btn-sm" onClick={() => onChange({ ...item, vals: {} })}>
                Back to typical numbers
              </button>
            )}
          </div>
          {k.sources.length > 0 && (
            <p className="sk-small">
              Sources:{" "}
              {k.sources.map((s, i) => (
                <React.Fragment key={s.url}>
                  {i > 0 && "; "}
                  <a href={s.url} target="_blank" rel="noreferrer">
                    {s.text}
                  </a>
                </React.Fragment>
              ))}
              .
            </p>
          )}
        </details>
      )}
      <button type="button" className="sk-remove" onClick={onRemove}>
        Remove
      </button>
    </li>
  );
}

/**
 * Draw projects on the plan of the lot: tap to place points, Done to finish.
 * Each project starts with typical, sourced numbers; "Change the numbers" is
 * there for anyone who knows their build. Nothing here runs a model: the
 * sketch is what the models take (src/lib/playground/sketch.ts).
 */
/** The project picker, grouped the way a homeowner thinks about them. */
const TOOL_GROUPS: { name: string; ids: string[] }[] = [
  { name: "Water", ids: ["rain_garden", "french_drain", "rain_barrel", "swale", "berm", "backwater_valve"] },
  { name: "Shade and shelter", ids: ["shade_tree", "shade_sail", "windbreak"] },
  { name: "Build and grade", ids: ["building", "paving", "regrade", "cool_roof"] },
  { name: "Fire", ids: ["clear_zone"] },
];

export function SketchPad({
  plan,
  sketch,
  onChange,
  planNote,
  overlay,
  notice = true,
  under,
  view,
  side = false,
  aside,
}: {
  plan: Plan | null;
  sketch: Sketch;
  onChange: (s: Sketch) => void;
  planNote: string;
  /** Drawn on the plan under the projects, in plan units (PX per metre). */
  overlay?: React.ReactNode;
  notice?: boolean;
  /** Shown under the plan, before the list. */
  under?: React.ReactNode;
  /** A view that replaces the flat plan (the 3D lot): it reports taps on the ground in plan metres. */
  /** Model on the left, results and the project list on the right (the public sample). */
  side?: boolean;
  /** Shown at the top of the right-hand column in the side layout. */
  aside?: React.ReactNode;
  view?: (a: { drawing: Item | null; tap: (p: Pt) => void; select: (id: string) => void; selected: string | null; flat: React.ReactNode }) => React.ReactNode;
}) {
  const [drawing, setDrawing] = React.useState<Item | null>(null);
  const [sel, setSel] = React.useState<string | null>(null);
  const svg = React.useRef<SVGSVGElement>(null);

  const items = sketch.items;
  const set = (next: Item[]) => onChange({ ...sketch, items: next });
  const has = (kind: string) => items.some((i) => i.kind === kind);

  function start(kind: string) {
    const k = KIND[kind];
    if (items.length >= MAX_ITEMS) return;
    const item: Item = { id: newId(), kind, pts: [], vals: {} };
    if (ON_HOUSE.includes(k.shape) || !plan) {
      if (ON_HOUSE.includes(k.shape) && has(kind)) return;
      set([...items, item]);
      setSel(item.id);
      setDrawing(null);
      return;
    }
    setDrawing(item);
    setSel(null);
  }

  function finish(d: Item | null = drawing) {
    if (!d) return;
    const shape = KIND[d.kind].shape;
    const ok = shape === "line" ? d.pts.length >= 2 : shape === "area" ? d.pts.length >= 3 : d.pts.length === 1;
    if (ok) {
      set([...items, d]);
      setSel(d.id);
    }
    setDrawing(null);
  }

  function at(e: React.PointerEvent<SVGSVGElement>): Pt | null {
    const el = svg.current;
    const m = el?.getScreenCTM();
    if (!el || !m || !plan) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const x = Math.round((p.x / PX) * 4) / 4,
      y = Math.round((p.y / PX) * 4) / 4; // quarter-metre steps
    if (x < 0 || y < 0 || x > plan.w * plan.cell || y > plan.h * plan.cell) return null;
    return [x, y];
  }

  function tap(e: React.PointerEvent<SVGSVGElement>) {
    const p = at(e);
    if (p) addPoint(p);
  }

  /** A point on the plan, in metres, from the plan or from a 3D view. */
  function addPoint(raw: Pt) {
    if (!drawing || !plan) return;
    const p: Pt = [Math.round(raw[0] * 4) / 4, Math.round(raw[1] * 4) / 4]; // quarter-metre steps
    if (p[0] < 0 || p[1] < 0 || p[0] > plan.w * plan.cell || p[1] > plan.h * plan.cell) return;
    const next = { ...drawing, pts: [...drawing.pts, p] };
    if (KIND[drawing.kind].shape === "point") finish(next);
    else setDrawing(next);
  }

  React.useEffect(() => {
    if (!drawing) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawing(null);
      if (e.key === "Enter") finish();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const draw = (it: Item, draft = false) => {
    const k = KIND[it.kind];
    const v = { ...defaults(it.kind), ...it.vals } as Record<string, number & string>;
    const pts = it.pts.map(([x, y]) => `${x * PX},${y * PX}`).join(" ");
    const on = sel === it.id;
    const common = {
      onClick: () => !drawing && setSel(it.id),
      style: { cursor: drawing ? "crosshair" : "pointer" },
    };
    if (k.shape === "point" && it.pts[0]) {
      const [x, y] = it.pts[0];
      return (
        <g key={it.id} {...common}>
          <circle
            cx={x * PX}
            cy={y * PX}
            r={(it.kind === "shade_tree" ? v.spread / 2 : 0.45) * PX}
            fill={k.colour}
            fillOpacity={it.kind === "shade_tree" ? 0.22 : 0.85}
            stroke={k.colour}
            strokeWidth={on ? 3 : 1.5}
          />
          <circle cx={x * PX} cy={y * PX} r={4} fill={k.colour} />
        </g>
      );
    }
    if (k.shape === "area") {
      return (
        <g key={it.id} {...common}>
          {it.pts.length > 2 && !draft ? (
            <polygon points={pts} fill={k.colour} fillOpacity={0.3} stroke={k.colour} strokeWidth={on ? 3 : 2} />
          ) : (
            <polyline points={pts} fill="none" stroke={k.colour} strokeWidth={2} strokeDasharray="6 4" />
          )}
          {draft && it.pts.map(([x, y], i) => <circle key={i} cx={x * PX} cy={y * PX} r={4.5} fill="#fff" stroke={k.colour} strokeWidth={2} />)}
        </g>
      );
    }
    if (k.shape === "line") {
      const w = it.kind === "french_drain" ? Math.max(4, v.width * PX) : v.type === "hedge" ? 9 : 4;
      return (
        <g key={it.id} {...common}>
          <polyline
            points={pts}
            fill="none"
            stroke={k.colour}
            strokeOpacity={it.kind === "french_drain" ? 0.55 : 0.9}
            strokeWidth={w + (on ? 3 : 0)}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={it.kind === "windbreak" && v.type === "hedge" ? "3 3" : undefined}
          />
          {draft && it.pts.map(([x, y], i) => <circle key={i} cx={x * PX} cy={y * PX} r={4.5} fill="#fff" stroke={k.colour} strokeWidth={2} />)}
        </g>
      );
    }
    return null;
  };

  const W = (plan?.w ?? 0) * (plan?.cell ?? 1) * PX,
    H = (plan?.h ?? 0) * (plan?.cell ?? 1) * PX;
  const roof = items.find((i) => i.kind === "cool_roof");
  const strip = items.find((i) => i.kind === "clear_zone");
  const dk = drawing ? KIND[drawing.kind] : null;
  const scaleFt = 10;

  const flat = plan && (
    <svg
      ref={svg}
      className={`sk-plan${drawing ? " drawing" : ""}`}
      viewBox={`-2 -2 ${W + 4} ${H + 4}`}
      role="img"
      aria-label={`Plan of the lot, ${Math.round((plan.w * plan.cell) / FT)} by ${Math.round((plan.h * plan.cell) / FT)} ft, with ${items.length} project${items.length === 1 ? "" : "s"} drawn`}
      onPointerUp={tap}
    >
      <rect x={0} y={0} width={W} height={H} fill="#e6e3dc" />
      {plan.context &&
        runs(plan, plan.context).map((r) => <rect key={`c${r.x}-${r.y}`} x={r.x * PX} y={r.y * PX} width={r.w * PX} height={PX} fill="#cbc4b4" />)}
      {runs(plan, plan.lot).map((r) => (
        <rect key={`l${r.x}-${r.y}`} x={r.x * PX} y={r.y * PX} width={r.w * PX + 0.5} height={PX + 0.5} fill="#fbfbf5" />
      ))}
      {plan.paving &&
        runs(plan, plan.paving).map((r) => <rect key={`p${r.x}-${r.y}`} x={r.x * PX} y={r.y * PX} width={r.w * PX + 0.5} height={PX + 0.5} fill="#d5d2ca" />)}
      {strip && (
        <path
          d={outline(plan, plan.house)}
          stroke={KIND.clear_zone.colour}
          strokeOpacity={0.55}
          strokeWidth={1.524 * 2 * PX}
          strokeLinejoin="round"
          fill="none"
          onClick={() => !drawing && setSel(strip.id)}
        />
      )}
      {runs(plan, plan.house).map((r) => (
        <rect
          key={`h${r.x}-${r.y}`}
          x={r.x * PX}
          y={r.y * PX}
          width={r.w * PX + 0.5}
          height={PX + 0.5}
          fill={roof ? KIND.cool_roof.colour : "#7d7a72"}
          fillOpacity={roof ? 0.45 : 1}
        />
      ))}
      <path d={outline(plan, [...plan.lot, ...plan.house])} stroke="var(--ink)" strokeWidth={1.5} strokeDasharray="5 4" fill="none" />
      {(() => {
        const hs = runs(plan, plan.house);
        if (!hs.length) return null;
        const cx = hs.reduce((a, r) => a + (r.x + r.w / 2) * r.w, 0) / hs.reduce((a, r) => a + r.w, 0),
          cy = hs.reduce((a, r) => a + (r.y + 0.5) * r.w, 0) / hs.reduce((a, r) => a + r.w, 0);
        return (
          <text x={cx * PX} y={cy * PX} textAnchor="middle" className="sk-label-svg" fill="#fff" onClick={() => !drawing && roof && setSel(roof.id)}>
            {roof ? "Cool roof" : "House"}
          </text>
        );
      })()}
      {overlay}
      {items.map((it) => draw(it))}
      {drawing && draw(drawing, true)}
      {plan.top && (
        <text x={W / 2} y={14} textAnchor="middle" className="sk-edge">
          {plan.top}
        </text>
      )}
      {plan.bottom && (
        <text x={W / 2} y={H - 6} textAnchor="middle" className="sk-edge">
          {plan.bottom}
        </text>
      )}
      <g transform={`translate(${8},${H - 22})`}>
        <rect x={-4} y={-14} width={scaleFt * FT * PX + 8} height={22} fill="#fff" fillOpacity={0.8} />
        <line x1={0} x2={scaleFt * FT * PX} y1={0} y2={0} stroke="var(--ink)" strokeWidth={2} />
        <line x1={0} x2={0} y1={-4} y2={4} stroke="var(--ink)" strokeWidth={2} />
        <line x1={scaleFt * FT * PX} x2={scaleFt * FT * PX} y1={-4} y2={4} stroke="var(--ink)" strokeWidth={2} />
        <text x={(scaleFt * FT * PX) / 2} y={-4} textAnchor="middle" className="sk-edge">
          {scaleFt} ft
        </text>
      </g>
      {plan.frame.kind === "floodsim-grid" && (
        <text x={W - 10} y={18} textAnchor="end" className="sk-edge">
          ↑ N
        </text>
      )}
    </svg>
  );

  const tool = (k: (typeof KINDS)[number]) => {
    const once = ON_HOUSE.includes(k.shape) && has(k.id);
    return (
      <button
        key={k.id}
        type="button"
        className={`sk-tool${drawing?.kind === k.id ? " on" : ""}`}
        style={{ ["--k" as string]: k.colour }}
        onClick={() => (drawing?.kind === k.id ? setDrawing(null) : start(k.id))}
        disabled={once || items.length >= MAX_ITEMS}
        aria-pressed={drawing?.kind === k.id}
      >
        <i aria-hidden />
        {k.name}
        {once && " ✓"}
      </button>
    );
  };
  const grouped = new Set(TOOL_GROUPS.flatMap((g) => g.ids));
  const tools = (
    <div className="sk-tools" role="toolbar" aria-label="Add a project">
      {TOOL_GROUPS.map((g) => {
        const ks = g.ids.map((id) => KINDS.find((k) => k.id === id)).filter((k): k is (typeof KINDS)[number] => !!k);
        return ks.length ? (
          <div key={g.name} className="sk-group">
            <span className="sk-group-name">{g.name}</span>
            {ks.map(tool)}
          </div>
        ) : null;
      })}
      {KINDS.some((k) => !grouped.has(k.id)) && (
        <div className="sk-group">
          <span className="sk-group-name">More</span>
          {KINDS.filter((k) => !grouped.has(k.id)).map(tool)}
        </div>
      )}
    </div>
  );

  const prompt = (
    <div className={`sk-prompt${dk ? " on" : ""}`} role="status">
      {dk ? (
        <>
          <span>
            <b>{dk.name}:</b> {dk.how}
          </span>
          <span className="sk-row">
            {dk.shape !== "point" && (
              <>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={!drawing?.pts.length}
                  onClick={() => setDrawing((d) => d && { ...d, pts: d.pts.slice(0, -1) })}
                >
                  Undo point
                </button>
                <button
                  type="button"
                  className="btn btn-accent btn-sm"
                  disabled={(drawing?.pts.length ?? 0) < (dk.shape === "area" ? 3 : 2)}
                  onClick={() => finish()}
                >
                  Done
                </button>
              </>
            )}
            <button type="button" className="btn btn-sm" onClick={() => setDrawing(null)}>
              Cancel
            </button>
          </span>
        </>
      ) : (
        <span>{side ? "Pick a project, then tap the ground to place it. Drag to turn the view." : "Pick a project above, then draw it on your lot. Rough is fine."}</span>
      )}
    </div>
  );
  const list = (
    <>
    {items.length === 0 ? (
      <p className="sk-small">Nothing drawn yet. Each project you add shows here with its typical numbers, which you can change.</p>
    ) : (
      <ul>
        {items.map((it) => (
          <ItemCard
            key={it.id}
            item={it}
            plan={plan}
            selected={sel === it.id}
            onSelect={() => setSel(sel === it.id ? null : it.id)}
            onChange={(n) => set(items.map((x) => (x.id === it.id ? n : x)))}
            onRemove={() => {
              set(items.filter((x) => x.id !== it.id));
              if (sel === it.id) setSel(null);
            }}
          />
        ))}
      </ul>
    )}
    </>
  );
  const canvas = view ? view({ drawing, tap: addPoint, select: (id) => !drawing && setSel(id), selected: sel, flat }) : flat;

  const noticeEl = notice ? (
    <p className="sk-notice">
        This is an educational sketch tool. It shows what our models estimate for a rough drawing using typical assumptions. It is not a design, a plan or
        engineering or landscape architecture advice, and it is not enough to build from. Before you build: have a licensed professional design it; call 811 at
        least three business days before any digging (Pennsylvania law); check your municipality&rsquo;s permit rules; keep rain gardens at least 10 feet from a
        below-ground basement (Philadelphia Water Department guidance); and do not send water onto a neighbor&rsquo;s land.
      </p>
  ) : null;

  if (side)
    // the studio (the public sample): tools on a rail, the model as the hero,
    // results docked beside it, as product configurators keep the preview and
    // its price in view while options change
    return (
      <>
      <div className="sk sk-studio">
        <div className="st-bar">{aside}</div>
        <nav className="st-rail" aria-label="Projects">
          {tools}
        </nav>
        <div className={`st-canvas${drawing ? " drawing" : ""}`}>
          {plan ? canvas : <p className="sk-small">{planNote}</p>}
          <div className="st-prompt">{prompt}</div>
        </div>
        <div className="st-panel">
          {under}
          <h3 className="sk-list-head">Your projects</h3>
          {list}
        </div>
      </div>
      {noticeEl}
      </>
    );

  return (
    <div className="sk">
      {tools}

      {noticeEl}
      <div className="sk-body">
        <div className="sk-planwrap">
          {plan ? (
            <>
              {prompt}
              {canvas}
              <p className="sk-small">{planNote}</p>
              {under}
            </>
          ) : (
            <p className="sk-small">{planNote}</p>
          )}
        </div>

        <div className="sk-list">
          {list}
        </div>
      </div>
    </div>
  );
}
