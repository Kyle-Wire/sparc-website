import type { Chart, Series } from "@/lib/playground/types";
import { fmt as fmtU, hourLabel, show as showU, shown, ticks, type Sys } from "@/lib/playground/units";
import type { Unit } from "@/lib/playground/types";
import { useUnits } from "@/components/system/Units";

const INK = ["var(--ink)", "var(--flood)", "var(--wind)", "var(--heat)", "var(--ground)"];

/**
 * One playground chart, readable without a background: a plain question as the
 * title, the axis in words with US units, each line named at its end, and the
 * chart's gaps and artefacts printed under it. `mine` are runs with the buyer's
 * projects on; `waiting` names projects whose run hasn't been made yet.
 */
export function PlayChart({ chart, mine, waiting, accent }: { chart: Chart; mine: Series[]; waiting: string[]; accent: string }) {
  const sys = useUnits();
  const base = chart.series.filter((s) => s.projects.length === 0);
  return (
    <figure className="pg-chart" data-units="off">
      <figcaption>
        <b>{chart.title}</b>
        <span className="mono">
          {chart.y.label} · {shown(chart.y.unit, sys).unit}
        </span>
      </figcaption>
      {chart.kind === "ladder" ? <Ladder chart={chart} base={base} mine={mine} accent={accent} /> : <Lines chart={chart} base={base} mine={mine} accent={accent} />}
      {waiting.length > 0 && (
        <p className="pg-waiting">
          Not on this chart yet: {waiting.join(", ")}. The model runs {waiting.length > 1 ? "them" : "it"} for your house with your next update.
        </p>
      )}
      {chart.notes.length > 0 && (
        <ul className="pg-notes">
          {chart.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
      <p className="pg-source mono">{[...new Set(chart.series.map((s) => s.source))].join(" · ")}</p>
    </figure>
  );
}

function Ladder({ chart, base, mine, accent }: { chart: Chart; base: Series[]; mine: Series[]; accent: string }) {
  const sys: Sys = useUnits();
  const show = (u: Unit, v: number) => showU(u, v, sys);
  const fmt = (u: Unit, v: number) => fmtU(u, v, sys);
  const cases = chart.x.cases ?? [];
  const all = [...base, ...mine];
  const max = Math.max(1e-9, ...all.flatMap((s) => s.points.map((p) => show(chart.y.unit, p[1]))));
  return (
    <div className="pg-ladder" role="table" aria-label={chart.title}>
      <div className="pg-key" aria-hidden>
        {all.map((s, i) => (
          <span key={s.id}>
            <i style={{ background: s.projects.length ? accent : INK[i % INK.length] }} />
            {s.label}
          </span>
        ))}
      </div>
      {cases.map((c, ci) => (
        <div className="pg-row" role="row" key={c}>
          <div className="pg-case" role="rowheader">
            {c}
          </div>
          <div className="pg-bars" role="cell">
            {all.map((s, i) => {
              const p = s.points.find((q) => q[0] === ci);
              return (
                <div className="pg-bar" key={s.id} title={s.label}>
                  {p ? (
                    <>
                      <i style={{ width: `${(show(chart.y.unit, p[1]) / max) * 100}%`, background: s.projects.length ? accent : INK[i % INK.length] }} />
                      <span>{fmt(chart.y.unit, p[1])}</span>
                    </>
                  ) : (
                    <span className="pg-none">not run</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function Lines({ chart, base, mine, accent }: { chart: Chart; base: Series[]; mine: Series[]; accent: string }) {
  const sys: Sys = useUnits();
  const show = (u: Unit, v: number) => showU(u, v, sys);
  const fmt = (u: Unit, v: number) => fmtU(u, v, sys);
  const SHOWN = { [chart.y.unit]: shown(chart.y.unit, sys) } as Record<Unit, ReturnType<typeof shown>>;
  const W = 760, H = 300, L = 54, R = 240, T = 14, B = 34;
  const all = [...base, ...mine];
  const xs = all.flatMap((s) => s.points.map((p) => p[0]));
  const ys = all.flatMap((s) => s.points.map((p) => show(chart.y.unit, p[1])));
  let x0 = Math.min(...xs), x1 = Math.max(...xs);
  if (chart.x.unit === "hour") [x0, x1] = [Math.min(x0, 9), Math.max(x1, 21)];
  const yt = ticks(Math.min(...ys, chart.y.unit === "mm" ? -0.1 : Infinity), Math.max(...ys, chart.y.unit === "mm" ? 0.1 : -Infinity), 5);
  const y0 = Math.min(yt[0], ...ys), y1 = Math.max(yt[yt.length - 1], ...ys);
  const X = (v: number) => L + ((v - x0) / (x1 - x0 || 1)) * (W - L - R);
  const Y = (v: number) => T + (1 - (v - y0) / (y1 - y0 || 1)) * (H - T - B);
  const xt = chart.x.unit === "hour" ? ticks(x0, x1, 6) : ticks(x0, x1, 8).filter((v) => Number.isInteger(v));
  const xl = (v: number) => (chart.x.unit === "hour" ? hourLabel(v) : chart.x.unit === "minute" ? `${v} min` : String(v));
  // Label each line at its end, nudged apart so names never overlap.
  const ends = all.map((s, i) => ({ s, i, y: Y(show(chart.y.unit, s.points[s.points.length - 1]?.[1] ?? 0)) })).sort((a, b) => a.y - b.y);
  for (let k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 15) ends[k].y = ends[k - 1].y + 15;
  const colour = (s: Series, i: number) => (s.faint ? "var(--muted)" : s.projects.length ? accent : INK[i % INK.length]);
  const dots = (s: Series) => !s.faint && s.points.length <= 24;
  return (
    <svg className="pg-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={chart.title}>
      {yt.map((v) => (
        <g key={`y${v}`}>
          <line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke="var(--paper-2)" strokeWidth={v === 0 ? 2 : 1} />
          <text x={L - 8} y={Y(v) + 4} textAnchor="end" className="pg-tick">
            {v.toFixed(SHOWN[chart.y.unit].digits > 0 && Math.abs(yt[1] - yt[0]) < 1 ? SHOWN[chart.y.unit].digits : 0)}
          </text>
        </g>
      ))}
      {xt.map((v) => (
        <text key={`x${v}`} x={X(v)} y={H - 10} textAnchor="middle" className="pg-tick">
          {xl(v)}
        </text>
      ))}
      {all.map((s, i) => {
        const d = s.points.map((p, k) => `${k ? "L" : "M"}${X(p[0]).toFixed(1)},${Y(show(chart.y.unit, p[1])).toFixed(1)}`).join("");
        return (
          <g key={s.id}>
            <path d={d} fill="none" stroke={colour(s, i)} strokeWidth={s.faint ? 1 : dots(s) ? 2.5 : 2.25} strokeOpacity={s.faint ? 0.55 : 1} strokeDasharray={s.projects.length ? "6 4" : undefined} />
            {dots(s) && s.points.map((p) => <circle key={p[0]} cx={X(p[0])} cy={Y(show(chart.y.unit, p[1]))} r={4} fill={colour(s, i)} />)}
          </g>
        );
      })}
      {ends.map(({ s, i, y }) => (
        <text key={`n${s.id}`} x={W - R + 8} y={y + 4} className="pg-name" fill={colour(s, i)}>
          {s.label}
          {s.points.length <= 24 ? `: ${fmt(chart.y.unit, s.points[s.points.length - 1][1])}` : ""}
        </text>
      ))}
    </svg>
  );
}
