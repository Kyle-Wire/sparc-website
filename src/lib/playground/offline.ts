import type { Playground } from "./types";
import { formatValue, type Lattice } from "@/lib/house/flood-lab";

/**
 * The playground as one HTML file the buyer keeps: it opens from a laptop or
 * a drive with no internet and no account. It holds the playground file and,
 * for flood, the answers of the house's emulator at fixed slider stops
 * (made in the buyer's browser by toLattice), never FloodSim's code.
 *
 * The page's script is offlineApp below, written into the file with
 * Function.prototype.toString, so it must use nothing from outside its own
 * body: no imports, no helpers, only its two arguments and browser globals.
 */
export interface OfflineData {
  pg: Playground;
  flood: { lattice: Lattice; titles: string[]; labels: string[][] } | null;
  plan: string[];
}

const TITLES: Record<string, string> = {
  ari: "Storm",
  se: "Ground before the rain",
  "design:1.media": "French drain depth",
  "design:2.ponding": "Rain garden bowl depth",
  "design:2.media": "Rain garden soil depth",
};

export function offlineData(pg: Playground, lattice: Lattice | null, plan: string[]): OfflineData {
  return {
    pg,
    plan,
    flood: lattice
      ? { lattice, titles: lattice.keys.map((k) => TITLES[k] ?? k), labels: lattice.keys.map((k, j) => lattice.stops[j].map((v) => formatValue(k, v))) }
      : null,
  };
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

export function offlineHtml(data: OfflineData): string {
  // JSON inside a script: keep "</script>" and line separators from ending or breaking it.
  const json = JSON.stringify(data).replace(/</g, "\\u003c").replace(new RegExp("\\u2028", "g"), "\\u2028").replace(new RegExp("\\u2029", "g"), "\\u2029");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(data.pg.label)} · Home playground · SPARC Labs Field Kit</title>
<style>${CSS}</style></head>
<body><main id="app"></main>
<script>window.__PG=${json};</script>
<script>(${offlineApp.toString()})(window.__PG, document.getElementById("app"));</script>
</body></html>`;
}

const CSS = `
:root{--ink:#16181d;--ink2:#3d424c;--muted:#6b7280;--paper:#f6f5f1;--paper2:#e9e7e1;--line:#cfccc4;--white:#fff;--flood:#0b6a88;--heat:#c2410c;--ground:#7c5a1e;--wind:#2f6b3f;--fire:#9a3412;--accent:#c8102e}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:1100px;margin:0 auto;padding:24px 16px 60px}
.mono{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
h1{font-size:clamp(26px,4vw,38px);line-height:1.05;margin:8px 0 6px;letter-spacing:-.02em}
h2{font-size:22px;margin:0 0 4px}.lead{color:var(--ink2);max-width:66ch}
.bar{display:flex;height:5px;margin-bottom:18px}.bar i{flex:1}
.grid{display:grid;grid-template-columns:300px minmax(0,1fr);gap:18px;align-items:start;margin-top:18px}
.card{background:var(--white);border:1px solid var(--line);padding:16px 18px;margin-bottom:12px}
.proj label{display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-top:1px solid var(--paper2);cursor:pointer}
.proj label:first-of-type{border-top:0}.proj b{display:block}.proj small{color:var(--muted)}
.chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}.chip{font:10px ui-monospace,monospace;text-transform:uppercase;border:1px solid currentColor;padding:1px 5px}
section.hz{border-top:5px solid var(--c);background:var(--white);border-left:1px solid var(--line);border-right:1px solid var(--line);border-bottom:1px solid var(--line);padding:16px 18px;margin-bottom:14px}
section.hz>.mono{color:var(--c)}
figure{margin:14px 0 0}figcaption b{display:block;font-size:16px}
svg{width:100%;height:auto;display:block;margin-top:8px}
.notes{margin:8px 0 0;padding-left:18px;color:var(--ink2);font-size:13px}.wait{background:#fffaf0;border-left:4px solid #b45309;padding:8px 12px;font-size:13.5px;margin-top:8px}
.row{display:grid;grid-template-columns:minmax(120px,190px) 1fr;gap:10px;align-items:center;padding:5px 0;border-top:1px solid var(--paper2);font-size:13px}
.bars div{display:flex;align-items:center;gap:8px;height:16px;margin:2px 0}.bars i{display:block;height:12px}.bars span{font:12px ui-monospace,monospace;white-space:nowrap}
.key{display:flex;flex-wrap:wrap;gap:12px;font-size:12px;color:var(--ink2);margin-top:6px}.key i{display:inline-block;width:14px;height:10px;margin-right:5px}
.sl{padding:8px 0;border-top:1px solid var(--paper2)}.sl div{display:flex;justify-content:space-between;font-weight:600;font-size:14px}.sl input{width:100%}
.reads{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:10px}.reads .v{font-size:26px;font-weight:750}
.src{font:10.5px ui-monospace,monospace;color:var(--muted);margin-top:6px}
@media(max-width:820px){.grid{grid-template-columns:1fr}.reads{grid-template-columns:1fr}}
@media print{.grid{grid-template-columns:1fr}}
`;

/* eslint-disable @typescript-eslint/no-explicit-any */
/** The offline page. Self-contained: see the note at the top of this file. */
function offlineApp(D: any, root: HTMLElement) {
  const C: Record<string, string> = { flood: "var(--flood)", heat: "var(--heat)", ground: "var(--ground)", wind: "var(--wind)", fire: "var(--fire)" };
  const NAME: Record<string, string> = { flood: "Flood · Alder", heat: "Heat · Ginkgo", ground: "Ground · Yew", wind: "Wind · Poplar", fire: "Wildfire · Ash" };
  const REACH: Record<string, string> = { live: "test now", ran: "runs ready", next: "next update", advice: "advice" };
  const U: Record<string, [string, (v: number) => number, number]> = {
    m: ["in", (v) => v / 0.0254, 1],
    cm: ["in", (v) => v / 2.54, 1],
    mm: ["in", (v) => v / 25.4, 2],
    c: ["°F", (v) => (v * 9) / 5 + 32, 0],
    ms: ["mph", (v) => v * 2.236936, 0],
  };
  const INK = ["var(--ink)", "var(--flood)", "var(--wind)", "var(--heat)", "var(--ground)"];
  const e = (s: any) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);
  const pg = D.pg;
  const KEY = "sparc-playground:" + pg.label;
  let on: string[] = D.plan || [];
  try {
    const s = localStorage.getItem(KEY);
    if (s) on = JSON.parse(s);
  } catch {
    /* storage can be off; the page still works */
  }
  const fmt = (u: string, v: number) => U[u][1](v).toFixed(U[u][2]) + " " + U[u][0];
  const hour = (h: number) => (h === 12 ? "noon" : h < 12 ? h + " AM" : h - 12 + " PM");

  function ticks(lo: number, hi: number, n: number) {
    if (!(hi > lo)) return [lo];
    const raw = (hi - lo) / n, mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) || 10 * mag;
    const out: number[] = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) out.push(Math.round(v / step) * step);
    return out;
  }

  function chart(c: any, key: string) {
    const rel = pg.projects.filter((p: any) => on.indexOf(p.id) >= 0 && ["live", "ran", "next"].indexOf(p.reach[key] || "none") >= 0);
    const want = rel.map((p: any) => p.id).sort().join("|");
    const base = c.series.filter((s: any) => !s.projects.length);
    const mine = want ? c.series.filter((s: any) => s.projects.slice().sort().join("|") === want) : [];
    const waiting = want && !mine.length ? rel.filter((p: any) => p.reach[key] !== "live").map((p: any) => p.name) : [];
    const all = base.concat(mine);
    const col = (s: any, i: number) => (s.faint ? "#6b7280" : s.projects.length ? "var(--accent)" : INK[i % INK.length]);
    const u = c.y.unit;
    let body = "";
    if (c.kind === "ladder") {
      const max = Math.max(1e-9, ...all.flatMap((s: any) => s.points.map((p: any) => U[u][1](p[1]))));
      body += '<div class="key">' + all.map((s: any, i: number) => '<span><i style="background:' + col(s, i) + '"></i>' + e(s.label) + "</span>").join("") + "</div>";
      (c.x.cases || []).forEach((cs: string, ci: number) => {
        body += '<div class="row"><div>' + e(cs) + '</div><div class="bars">' +
          all.map((s: any, i: number) => {
            const p = s.points.find((q: any) => q[0] === ci);
            return p ? '<div><i style="width:' + ((U[u][1](p[1]) / max) * 100).toFixed(1) + "%;background:" + col(s, i) + '"></i><span>' + fmt(u, p[1]) + "</span></div>" : '<div><span>not run</span></div>';
          }).join("") + "</div></div>";
      });
    } else {
      const W = 760, H = 300, L = 54, R = 240, T = 14, B = 34;
      const xs = all.flatMap((s: any) => s.points.map((p: any) => p[0])), ys = all.flatMap((s: any) => s.points.map((p: any) => U[u][1](p[1])));
      let x0 = Math.min(...xs), x1 = Math.max(...xs);
      if (c.x.unit === "hour") { x0 = Math.min(x0, 9); x1 = Math.max(x1, 21); }
      const yt = ticks(Math.min(...ys), Math.max(...ys), 5), y0 = Math.min(yt[0], ...ys), y1 = Math.max(yt[yt.length - 1], ...ys);
      const X = (v: number) => L + ((v - x0) / (x1 - x0 || 1)) * (W - L - R), Y = (v: number) => T + (1 - (v - y0) / (y1 - y0 || 1)) * (H - T - B);
      let s = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + e(c.title) + '">';
      yt.forEach((v) => { s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="#e9e7e1" stroke-width="' + (v === 0 ? 2 : 1) + '"/><text x="' + (L - 8) + '" y="' + (Y(v) + 4) + '" text-anchor="end" font-size="11" fill="#6b7280">' + (Math.abs((yt[1] || 1) - yt[0]) < 1 ? v.toFixed(U[u][2]) : v.toFixed(0)) + "</text>"; });
      (c.x.unit === "hour" ? ticks(x0, x1, 6) : ticks(x0, x1, 8).filter((v) => Number.isInteger(v))).forEach((v) => { s += '<text x="' + X(v) + '" y="' + (H - 10) + '" text-anchor="middle" font-size="11" fill="#6b7280">' + (c.x.unit === "hour" ? hour(v) : v) + "</text>"; });
      const ends: any[] = [];
      all.forEach((sr: any, i: number) => {
        const few = !sr.faint && sr.points.length <= 24;
        s += '<path fill="none" stroke="' + col(sr, i) + '" stroke-width="' + (sr.faint ? 1 : few ? 2.5 : 2.25) + '" stroke-opacity="' + (sr.faint ? 0.55 : 1) + '"' + (sr.projects.length ? ' stroke-dasharray="6 4"' : "") + ' d="' + sr.points.map((p: any, k: number) => (k ? "L" : "M") + X(p[0]).toFixed(1) + "," + Y(U[u][1](p[1])).toFixed(1)).join("") + '"/>';
        if (few) sr.points.forEach((p: any) => { s += '<circle r="4" fill="' + col(sr, i) + '" cx="' + X(p[0]) + '" cy="' + Y(U[u][1](p[1])) + '"/>'; });
        const last = sr.points[sr.points.length - 1];
        ends.push({ y: Y(U[u][1](last[1])), t: sr.label + (few ? ": " + fmt(u, last[1]) : ""), c: col(sr, i) });
      });
      ends.sort((a, b) => a.y - b.y).forEach((x, k, a) => { if (k && x.y - a[k - 1].y < 15) x.y = a[k - 1].y + 15; s += '<text x="' + (W - R + 8) + '" y="' + (x.y + 4) + '" font-size="12" font-weight="600" fill="' + x.c + '">' + e(x.t) + "</text>"; });
      body = s + "</svg>";
    }
    return '<figure><figcaption><b>' + e(c.title) + '</b><span class="mono">' + e(c.y.label) + " · " + U[u][0] + "</span></figcaption>" + body +
      (waiting.length ? '<p class="wait">Not on this chart yet: ' + e(waiting.join(", ")) + ". The model runs " + (waiting.length > 1 ? "them" : "it") + " for your house with your next update.</p>" : "") +
      (c.notes.length ? '<ul class="notes">' + c.notes.map((n: string) => "<li>" + e(n) + "</li>").join("") + "</ul>" : "") +
      '<div class="src">' + e(Array.from(new Set(c.series.map((x: any) => x.source))).join(" · ")) + "</div></figure>";
  }

  const F = D.flood;
  const at: number[] = F ? F.lattice.stops.map((st: number[], j: number) => (F.lattice.keys[j] === "ari" ? Math.max(0, st.indexOf(10)) : Math.floor((st.length - 1) / 2))) : [];
  function floodLab() {
    if (!F) return "";
    const L = F.lattice, strides = L.stops.map((_: any, j: number) => L.stops.slice(j + 1).reduce((a: number, s: number[]) => a * s.length, 1));
    const r = L.rows[at.reduce((a: number, k: number, j: number) => a + k * strides[j], 0)];
    const depth = (mm: number) => (mm < 0.5 ? "Dry" : (mm / 25.4 < 1 ? (mm / 25.4).toFixed(2) : (mm / 25.4).toFixed(1)) + " in");
    return '<div class="card"><div class="mono">Try the fixes · answers from your house\'s own flood model</div>' +
      L.keys.map((_: string, j: number) => '<div class="sl"><div><span>' + e(F.titles[j]) + "</span><span>" + e(F.labels[j][at[j]]) + '</span></div><input type="range" min="0" max="' + (L.stops[j].length - 1) + '" step="1" value="' + at[j] + '" data-j="' + j + '"></div>').join("") +
      '<div class="reads"><div><div class="mono">Against the house</div><div class="v">' + depth(r[0]) + "</div><small>range " + depth(r[1]) + " to " + depth(r[2]) + '</small></div><div><div class="mono">In the back yard</div><div class="v">' + depth(r[3]) + "</div><small>range " + depth(r[4]) + " to " + depth(r[5]) + '</small></div><div><div class="mono">On the lot</div><div class="v">' + Math.round(r[6] / 10 * 264.172) + ' gal</div><small>water standing on open ground</small></div></div>' +
      "<p class=\"src\">" + (r[9] ? "Sure of this answer" : "Harder to call here: the full model would check it") + " · within ±" + (r[10] / 25.4).toFixed(2) + " in on the lot · " + L.study.runs + " full-model runs · FloodSim " + e(L.study.floodsim) + "</p></div>";
  }

  function draw() {
    let h = '<div class="bar">' + ["flood", "heat", "ground", "wind", "fire"].map((k) => '<i style="background:' + C[k] + '"></i>').join("") + "</div>" +
      '<div class="mono">SPARC Labs Field Kit · ' + e(pg.label) + " · offline copy, made " + e(pg.made) + "</div><h1>Your home playground</h1>" +
      '<p class="lead">Turn projects on and off and see what each model says. Every line is a run the models made for this house; where a project hasn\'t been run yet, the chart says so instead of guessing. This file works with no internet. Keep it.</p>' +
      '<div class="grid"><div><div class="card proj"><div class="mono">Your projects</div>' +
      pg.projects.map((p: any) => '<label><input type="checkbox" data-p="' + e(p.id) + '"' + (on.indexOf(p.id) >= 0 ? " checked" : "") + "><span><b>" + e(p.name) + "</b><small>" + e(p.what) + (p.cost ? " " + e(p.cost.text) + " (" + e(p.cost.source) + ")." : "") + '</small><span class="chips">' +
        Object.keys(p.reach).filter((k) => p.reach[k] !== "none").map((k) => '<span class="chip" style="color:' + C[k] + '">' + k + ": " + (REACH[p.reach[k]] || p.reach[k]) + "</span>").join("") + "</span></span></label>").join("") +
      "</div></div><div>";
    pg.hazards.forEach((hz: any) => {
      h += '<section class="hz" style="--c:' + C[hz.key] + '"><div class="mono">' + NAME[hz.key] + "</div><p>" + e(hz.ran) + "</p>" + hz.charts.map((c: any) => chart(c, hz.key)).join("") + (hz.key === "flood" ? floodLab() : "") + "</section>";
    });
    root.innerHTML = h + "</div></div>";
  }
  root.addEventListener("change", (ev) => {
    const t = ev.target as HTMLInputElement;
    if (t.dataset.p) {
      on = t.checked ? on.concat(t.dataset.p) : on.filter((x) => x !== t.dataset.p);
      try { localStorage.setItem(KEY, JSON.stringify(on)); } catch { /* fine */ }
      draw();
    }
  });
  root.addEventListener("input", (ev) => {
    const t = ev.target as HTMLInputElement;
    if (t.dataset.j) { at[Number(t.dataset.j)] = Number(t.value); draw(); const n = root.querySelector('input[data-j="' + t.dataset.j + '"]') as HTMLInputElement | null; n?.focus(); }
  });
  draw();
}
