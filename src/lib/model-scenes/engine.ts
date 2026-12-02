/**
 * Living overview scenes for the model pages (thread "Replace model images on
 * the site", 29 Nov 2026). Kyle will replace the model drawings with his own;
 * until then each model gets a small canvas scene drawn from the same kind of
 * physics the model uses, on one made-up block of row houses:
 *
 *   flood      water fills the low ground of a sloping block as rain falls,
 *              and streaks run down the slope (depth = level − ground)
 *   heat       a day and night cycle: paving and roofs warm, trees stay cool,
 *              shadows swing with the sun, the dense blocks hold heat at night
 *   ground     a radar pass sweeps the block and paints interference bands
 *              over two slowly sinking patches, the way InSAR shows motion
 *   wind       particles carried by a potential-flow solve around the
 *              buildings: faster in the gaps, sheltered in the lee
 *   wildfire   a cellular fire front runs downwind through a forest; embers
 *              blow ahead and start spot fires in the yards
 *   hurricane  a coastal weather radar's view of a hurricane coming ashore:
 *              reflectivity bands spiralling into the eyewall and eye, painted
 *              by a sweeping beam (radar look added 2 Dec 2026)
 *   bristlecone tree rings laid down one by one, then read by a sweeping line
 *   stormahead a squall line of rain cells, each growing and dying, carried by
 *              the steering wind toward one house, with the official forecast
 *              cone ahead of it and Storm Ahead's five stages lit as it comes
 *              (added 30 Nov 2026 for the Storm Ahead page)
 *
 * They are illustrations, not results: no real place, no numbers, words only.
 * No circular map crops (Kyle, 23 Nov 2026). Everything is seeded, so every
 * reader sees the same block.
 */

export type SceneSlug = "flood" | "heat" | "ground" | "wind" | "wildfire" | "hurricane" | "bristlecone" | "stormahead";

/* ---------------- shared geometry ---------------- */
export const W = 960;
export const H = 336;
const CELL = 5;
const GW = W / CELL; // 192
const GH = Math.ceil(H / CELL); // 68 (covers 340)

type Rect = { x: number; y: number; w: number; h: number };
type Pt = { x: number; y: number };

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(x: number, y: number, s: number) {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x: number, y: number, s: number) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x: number, y: number, s: number, oct = 4) {
  let f = 0, amp = 0.5, fr = 1;
  for (let i = 0; i < oct; i++) {
    f += amp * vnoise(x * fr, y * fr, s + i * 17);
    amp *= 0.5;
    fr *= 2;
  }
  return f; // ~0..1
}

const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
function ramp(stops: [number, RGB][], t: number): RGB {
  t = clamp(t);
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const [t0, c0] = stops[i - 1], [t1, c1] = stops[i];
      const k = (t - t0) / (t1 - t0 || 1);
      return [lerp(c0[0], c1[0], k), lerp(c0[1], c1[1], k), lerp(c0[2], c1[2], k)];
    }
  }
  return stops[stops.length - 1][1];
}

/* The block: two rows of Philadelphia-style row houses each side of a cross
 * street, cut by three side streets, with street trees and yard trees. */
type Town = { streets: Rect[]; houses: Rect[]; trees: (Pt & { r: number })[]; solid: Uint8Array; street: Uint8Array; tree: Float32Array };

function makeTown(seed = 1899): Town {
  const r = rng(seed);
  const streets: Rect[] = [{ x: 0, y: 152, w: W, h: 18 }];
  const vx = [238, 520, 796];
  for (const x of vx) streets.push({ x, y: 0, w: 16, h: H });
  const houses: Rect[] = [];
  const trees: (Pt & { r: number })[] = [];
  const edges = [0, ...vx.flatMap((x) => [x, x + 16]), W];
  for (let b = 0; b < edges.length; b += 2) {
    const x0 = edges[b] + 7, x1 = edges[b + 1] - 7;
    // four rows: top block back row, top block front row, bottom front, bottom back
    const rows = [
      { y: 6, d: 34 + r() * 8, face: "top" },
      { y: 152 - 7, d: 40 + r() * 10, face: "street-up" },
      { y: 170 + 7, d: 40 + r() * 10, face: "street-down" },
      { y: H - 6, d: 34 + r() * 8, face: "bottom" },
    ];
    for (const row of rows) {
      let x = x0;
      while (x < x1 - 10) {
        if (r() < 0.07) { x += 12 + r() * 14; continue; } // a gap: a lot, a garden
        const big = r() < 0.08;
        const w = Math.min(x1 - x, big ? 34 + r() * 22 : 13 + r() * 7);
        if (w < 9) break;
        const d = row.d * (big ? 1.2 : 0.88 + r() * 0.24);
        const y = row.face === "top" ? row.y : row.face === "street-up" ? row.y - d : row.face === "street-down" ? row.y : row.y - d;
        houses.push({ x, y, w: w - 1.2, h: d });
        x += w;
      }
    }
    // street trees along the cross street, yard trees in the middle of each block
    for (let x = x0 + 8; x < x1; x += 26 + r() * 22) {
      if (r() < 0.75) trees.push({ x: x + r() * 4, y: 148 - r() * 2, r: 5 + r() * 3 });
      if (r() < 0.75) trees.push({ x: x + 10 + r() * 4, y: 174 + r() * 2, r: 5 + r() * 3 });
    }
    for (let k = 0; k < (x1 - x0) / 40; k++) {
      trees.push({ x: x0 + r() * (x1 - x0), y: 58 + r() * 34, r: 6 + r() * 6 });
      trees.push({ x: x0 + r() * (x1 - x0), y: 236 + r() * 40, r: 6 + r() * 6 });
    }
  }
  const solid = new Uint8Array(GW * GH);
  const street = new Uint8Array(GW * GH);
  const tree = new Float32Array(GW * GH);
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++) {
      const cx = (i + 0.5) * CELL, cy = (j + 0.5) * CELL;
      for (const h of houses) if (cx > h.x && cx < h.x + h.w && cy > h.y && cy < h.y + h.h) solid[j * GW + i] = 1;
      for (const s of streets) if (cx > s.x && cx < s.x + s.w && cy > s.y && cy < s.y + s.h) street[j * GW + i] = 1;
      let tv = 0;
      for (const t of trees) {
        const d2 = (cx - t.x) ** 2 + (cy - t.y) ** 2;
        tv += Math.exp(-d2 / (2 * (t.r * 1.6) ** 2));
      }
      tree[j * GW + i] = Math.min(1, tv);
    }
  return { streets, houses, trees, solid, street, tree };
}

/* ---------------- drawing helpers ---------------- */
const PAPER = "#f5f5f4";
const INK = "#141414";

type Ctx = CanvasRenderingContext2D;

function drawStreets(g: Ctx, town: Town, fill = "#e2e1dc", line = "rgba(20,20,20,.18)") {
  g.fillStyle = fill;
  for (const s of town.streets) g.fillRect(s.x, s.y, s.w, s.h);
  g.strokeStyle = line;
  g.lineWidth = 1;
  g.setLineDash([8, 10]);
  g.beginPath();
  g.moveTo(0, 161);
  g.lineTo(W, 161);
  g.stroke();
  g.setLineDash([]);
}

function drawHouses(g: Ctx, houses: Rect[], fill = "#fbfaf7", stroke = "#2b2a27", shadow = "rgba(20,20,20,.14)") {
  g.fillStyle = shadow;
  for (const h of houses) g.fillRect(h.x + 2, h.y + 2, h.w, h.h);
  g.fillStyle = fill;
  g.strokeStyle = stroke;
  g.lineWidth = 0.9;
  for (const h of houses) {
    g.fillRect(h.x, h.y, h.w, h.h);
    g.strokeRect(h.x + 0.45, h.y + 0.45, h.w - 0.9, h.h - 0.9);
  }
  // a ridge line on each roof
  g.strokeStyle = "rgba(43,42,39,.28)";
  g.beginPath();
  for (const h of houses) {
    if (h.w > h.h) continue;
    g.moveTo(h.x + 2, h.y + h.h / 2);
    g.lineTo(h.x + h.w - 2, h.y + h.h / 2);
  }
  g.stroke();
}

function drawTrees(g: Ctx, trees: (Pt & { r: number })[], fill = "rgba(78,120,74,.55)", stroke = "rgba(46,80,44,.55)") {
  g.fillStyle = fill;
  g.strokeStyle = stroke;
  g.lineWidth = 0.8;
  for (const t of trees) {
    g.beginPath();
    g.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
}

/** A field on the coarse grid, painted smoothly over the whole frame. */
class FieldLayer {
  can: HTMLCanvasElement;
  img: ImageData;
  constructor() {
    this.can = document.createElement("canvas");
    this.can.width = GW;
    this.can.height = GH;
    this.img = new ImageData(GW, GH);
  }
  paint(fn: (i: number, j: number, k: number) => [number, number, number, number]) {
    const d = this.img.data;
    for (let j = 0; j < GH; j++)
      for (let i = 0; i < GW; i++) {
        const k = j * GW + i;
        const [r, g, b, a] = fn(i, j, k);
        d[k * 4] = r;
        d[k * 4 + 1] = g;
        d[k * 4 + 2] = b;
        d[k * 4 + 3] = a;
      }
    this.can.getContext("2d")!.putImageData(this.img, 0, 0);
  }
  draw(g: Ctx) {
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    g.drawImage(this.can, 0, 0, GW * CELL, GH * CELL);
  }
}

/** Fading trails, kept at the same pixel size as the visible canvas. */
class Trails {
  can: HTMLCanvasElement;
  g: Ctx;
  constructor() {
    this.can = document.createElement("canvas");
    this.g = this.can.getContext("2d")!;
  }
  size(pw: number, ph: number, s: number) {
    if (this.can.width !== pw || this.can.height !== ph) {
      this.can.width = pw;
      this.can.height = ph;
    }
    this.g.setTransform(s, 0, 0, s, 0, 0);
  }
  fade(a: number) {
    const g = this.g;
    g.globalCompositeOperation = "destination-out";
    g.fillStyle = `rgba(0,0,0,${a})`;
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "source-over";
  }
  clear() {
    this.g.clearRect(0, 0, W, H);
  }
}

/* ---------------- labels ---------------- */
export type LabelStyle = { dark?: boolean };
type Frame = { g: Ctx; t: number; dt: number; s: number; cssW: number; font: string; still: boolean };

/** A word label with a thin leader, sized in screen pixels so it reads on a phone. */
function label(f: Frame, text: string, x: number, y: number, opts: { to?: Pt; align?: CanvasTextAlign; dark?: boolean; minW?: number; alpha?: number } = {}) {
  if (opts.minW && f.cssW < opts.minW) return;
  const g = f.g;
  const px = f.cssW < 520 ? 11 : 13;
  const size = px / f.s;
  g.save();
  g.globalAlpha = opts.alpha ?? 1;
  g.font = `600 ${size}px ${f.font}`;
  g.textAlign = opts.align ?? "left";
  g.textBaseline = "middle";
  if (opts.to) {
    g.strokeStyle = opts.dark ? "rgba(255,255,255,.8)" : "rgba(20,20,20,.75)";
    g.lineWidth = 1 / f.s;
    g.beginPath();
    g.moveTo(x, y + (opts.to.y > y ? size * 0.7 : -size * 0.7));
    g.lineTo(opts.to.x, opts.to.y);
    g.stroke();
    g.fillStyle = opts.dark ? "#fff" : INK;
    g.beginPath();
    g.arc(opts.to.x, opts.to.y, 2.2 / f.s, 0, Math.PI * 2);
    g.fill();
  }
  g.lineJoin = "round";
  g.lineWidth = 4 / f.s;
  g.strokeStyle = opts.dark ? "rgba(10,12,20,.75)" : "rgba(255,255,255,.92)";
  g.strokeText(text, x, y);
  g.fillStyle = opts.dark ? "#fff" : INK;
  g.fillText(text, x, y);
  g.restore();
}

/** A legend strip: a gradient between two words, bottom right. */
function legend(f: Frame, from: string, to: string, stops: [number, RGB][], dark = false) {
  if (f.cssW < 420) return;
  const g = f.g;
  const px = f.cssW < 620 ? 10.5 : 12;
  const size = px / f.s;
  const bw = 120 / f.s, bh = 8 / f.s, pad = 10 / f.s;
  g.save();
  g.font = `600 ${size}px ${f.font}`;
  const tw1 = g.measureText(from).width, tw2 = g.measureText(to).width;
  const boxW = tw1 + tw2 + bw + pad * 4, boxH = bh + pad * 2;
  const x0 = W - boxW - 12 / f.s, y0 = H - boxH - 12 / f.s;
  g.fillStyle = dark ? "rgba(12,14,22,.72)" : "rgba(255,255,255,.88)";
  g.strokeStyle = dark ? "rgba(255,255,255,.25)" : "rgba(20,20,20,.25)";
  g.lineWidth = 1 / f.s;
  roundRect(g, x0, y0, boxW, boxH, 6 / f.s);
  g.fill();
  g.stroke();
  g.fillStyle = dark ? "#fff" : INK;
  g.textBaseline = "middle";
  g.fillText(from, x0 + pad, y0 + boxH / 2);
  const gx = x0 + pad * 2 + tw1;
  const grad = g.createLinearGradient(gx, 0, gx + bw, 0);
  for (const [t, c] of stops) grad.addColorStop(t, `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`);
  g.fillStyle = grad;
  roundRect(g, gx, y0 + pad, bw, bh, bh / 2);
  g.fill();
  g.fillStyle = dark ? "#fff" : INK;
  g.fillText(to, gx + bw + pad, y0 + boxH / 2);
  g.restore();
}

/** The top-left chip that says what the scene shows. */
function chip(f: Frame, long: string, color: string, dark = false, short?: string) {
  const g = f.g;
  const text = short && f.cssW < 640 ? short : long;
  const px = f.cssW < 520 ? 10.5 : 12;
  const size = px / f.s;
  const pad = 8 / f.s;
  g.save();
  g.font = `600 ${size}px ${f.font}`;
  const tw = g.measureText(text).width;
  const x0 = 12 / f.s, y0 = 12 / f.s, h = size + pad * 1.6, sw = 9 / f.s;
  g.fillStyle = dark ? "rgba(12,14,22,.72)" : "rgba(255,255,255,.9)";
  g.strokeStyle = dark ? "rgba(255,255,255,.25)" : "rgba(20,20,20,.25)";
  g.lineWidth = 1 / f.s;
  roundRect(g, x0, y0, tw + sw + pad * 3, h, 6 / f.s);
  g.fill();
  g.stroke();
  g.fillStyle = color;
  roundRect(g, x0 + pad, y0 + (h - sw) / 2, sw, sw, 2 / f.s);
  g.fill();
  g.fillStyle = dark ? "#fff" : INK;
  g.textBaseline = "middle";
  g.fillText(text, x0 + pad * 2 + sw, y0 + h / 2 + 0.5 / f.s);
  g.restore();
}

function roundRect(g: Ctx, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/* ---------------- the scenes ---------------- */
interface Scene {
  still: number; // the moment shown when nothing moves
  frame(f: Frame, trails: Trails): void;
  reset?(): void;
}

let TOWN: Town | null = null;
const town = () => (TOWN ??= makeTown());

/* ---- Alder: flood ---- */
function floodScene(): Scene {
  const T = town();
  const z = new Float32Array(GW * GH);
  let zmin = 1e9, zmax = -1e9;
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++) {
      const x = i / GW, y = j / GH;
      // a block that falls toward the low corner, bottom right, with a swale
      let v = 0.9 * (1 - x) + 0.5 * (1 - y) + 0.55 * fbm(i / 22, j / 22, 7);
      v -= 0.35 * Math.exp(-(((y - 0.8) * 3.2) ** 2)) * smooth(0.3, 1, x); // the swale along the bottom
      if (T.street[j * GW + i]) v -= 0.09;
      v -= 0.5 * Math.exp(-(((i * CELL - 528) / 70) ** 2 + ((j * CELL - 175) / 45) ** 2)); // a dip at the crossing
      v -= 0.45 * Math.exp(-(((i * CELL - 300) / 60) ** 2 + ((j * CELL - 250) / 40) ** 2)); // a low back yard // streets sit a little lower: water uses them
      z[j * GW + i] = v;
      if (v < zmin) zmin = v;
      if (v > zmax) zmax = v;
    }
  const gx = new Float32Array(GW * GH), gy = new Float32Array(GW * GH);
  for (let j = 1; j < GH - 1; j++)
    for (let i = 1; i < GW - 1; i++) {
      const k = j * GW + i;
      gx[k] = (z[k + 1] - z[k - 1]) / 2;
      gy[k] = (z[k + GW] - z[k - GW]) / 2;
    }
  const layer = new FieldLayer();
  const relief = new FieldLayer();
  relief.paint((i, j, k) => {
    // hillshade so the slope reads
    const sh = clamp(0.5 + (gx[k] * -1 + gy[k] * -1) * 18);
    const c = lerp(226, 250, sh);
    return [c, c - 1, c - 5, 255];
  });
  const STOPS: [number, RGB][] = [[0, hex("#cfe7ef")], [0.45, hex("#5aa3c0")], [1, hex("#0b4f68")]];
  const r = rng(3);
  const rain = Array.from({ length: 160 }, () => ({ x: r() * W, y: r() * H, v: 380 + r() * 220 }));
  const drops = Array.from({ length: 260 }, () => ({ x: r() * W, y: r() * H, age: r() * 3 }));
  return {
    still: 7.5,
    frame(f, tr) {
      const { g, t, dt } = f;
      const phase = (Math.sin((t / 12) * Math.PI * 2 - Math.PI / 2) + 1) / 2; // 0..1 over 12 s
      const level = zmin + (zmax - zmin) * (0.2 + 0.24 * phase);
      relief.draw(g);
      drawStreets(g, T, "rgba(214,212,205,.75)");
      layer.paint((_i, _j, k) => {
        const d = level - z[k];
        if (d <= 0) return [0, 0, 0, 0];
        const n = clamp(d / ((zmax - zmin) * 0.22));
        const c = ramp(STOPS, n);
        return [c[0], c[1], c[2], 70 + 185 * smooth(0, 0.25, n)];
      });
      layer.draw(g);
      drawTrees(g, T.trees, "rgba(78,120,74,.45)", "rgba(46,80,44,.5)");
      // runoff streaks, downhill
      tr.fade(f.still ? 0 : 0.12);
      const tg = tr.g;
      tg.strokeStyle = "rgba(11,106,136,.75)";
      tg.lineWidth = 1.3;
      tg.beginPath();
      const steps = f.still ? 8 : 1;
      for (const p of drops) {
        for (let s = 0; s < steps; s++) {
          const i = clamp(Math.floor(p.x / CELL), 1, GW - 2), j = clamp(Math.floor(p.y / CELL), 1, GH - 2);
          const k = j * GW + i;
          const sp = 900;
          const vx = -gx[k] * sp, vy = -gy[k] * sp;
          const ddt = f.still ? 0.03 : dt;
          const nx = p.x + vx * ddt, ny = p.y + vy * ddt;
          tg.moveTo(p.x, p.y);
          tg.lineTo(nx, ny);
          p.x = nx;
          p.y = ny;
          p.age += ddt;
        }
        const k = clamp(Math.floor(p.y / CELL), 0, GH - 1) * GW + clamp(Math.floor(p.x / CELL), 0, GW - 1);
        if (p.age > 2.4 || p.x < 0 || p.x > W || p.y < 0 || p.y > H || level - z[k] > 0.02 || T.solid[k]) {
          p.x = r() * W;
          p.y = r() * H;
          p.age = 0;
        }
      }
      tg.stroke();
      g.drawImage(tr.can, 0, 0, W, H);
      drawHouses(g, T.houses);
      // rain
      g.strokeStyle = "rgba(11,79,104,.4)";
      g.lineWidth = 1;
      g.beginPath();
      for (const d of rain) {
        if (!f.still) {
          d.y += d.v * dt;
          d.x -= d.v * dt * 0.18;
          if (d.y > H) { d.y -= H + 20; d.x = r() * (W + 60); }
        }
        g.moveTo(d.x, d.y);
        g.lineTo(d.x + 3, d.y - 14);
      }
      g.stroke();
      chip(f, "Rain on a sloping block: where the water runs and pools", "#0b6a88", false, "Where rain runs and pools");
      label(f, "high ground", 70, 118, { minW: 560 });
      label(f, "water gathers in the low ground", 700, 128, { align: "right", minW: 560, to: { x: 820, y: 200 } });
      legend(f, "shallow", "deep", STOPS);
    },
  };
}

/* ---- Ginkgo: heat ---- */
function heatScene(): Scene {
  const T = town();
  const base = new Float32Array(GW * GH);
  const night = new Float32Array(GW * GH);
  // how much each cell heats by day (paving, roofs) and how much it holds at night (built density)
  const dens = new Float32Array(GW * GH);
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++) {
      let s = 0, n = 0;
      for (let dj = -5; dj <= 5; dj++)
        for (let di = -5; di <= 5; di++) {
          const ii = i + di, jj = j + dj;
          if (ii < 0 || jj < 0 || ii >= GW || jj >= GH) continue;
          const k = jj * GW + ii;
          s += T.solid[k] + T.street[k] * 0.8;
          n++;
        }
      dens[j * GW + i] = s / n;
    }
  for (let k = 0; k < GW * GH; k++) {
    const i = k % GW, j = (k / GW) | 0;
    const noise = fbm(i / 18, j / 18, 31);
    base[k] = clamp(0.25 + 0.55 * dens[k] + 0.25 * T.street[k] - 0.55 * T.tree[k] + 0.25 * (noise - 0.5));
    night[k] = clamp(0.02 + 1.05 * dens[k] - 0.55 * T.tree[k] + 0.2 * (noise - 0.5));
  }
  const layer = new FieldLayer();
  const DAY: [number, RGB][] = [[0, hex("#f3efe3")], [0.35, hex("#f6d58a")], [0.7, hex("#ea7a3c")], [1, hex("#b3261a")]];
  const NIGHT: [number, RGB][] = [[0, hex("#141b30")], [0.5, hex("#38305a")], [0.8, hex("#8a3a4a")], [1, hex("#c8502e")]];
  const LOOP = 16;
  return {
    still: 6.2,
    frame(f) {
      const { g, t } = f;
      const hour = (7 + ((t % LOOP) / LOOP) * 24) % 24; // 7 am round to 7 am
      const sunUp = hour > 6 && hour < 19.5;
      const day = smooth(5.5, 8.5, hour) * (1 - smooth(18, 20.5, hour)); // 0 night .. 1 day
      const noon = Math.sin(clamp((hour - 6) / 13.5) * Math.PI); // sun height
      const heatK = clamp(0.35 + 0.75 * smooth(8, 15, hour) - 0.6 * smooth(15.5, 20, hour));
      g.fillStyle = PAPER;
      g.fillRect(0, 0, W, H);
      layer.paint((_i, _j, k) => {
        const cd = ramp(DAY, base[k] * heatK + 0.08);
        const cn = ramp(NIGHT, night[k]);
        return [lerp(cn[0], cd[0], day), lerp(cn[1], cd[1], day), lerp(cn[2], cd[2], day), 255];
      });
      layer.draw(g);
      // shadows swing with the sun: east to west
      if (sunUp) {
        const az = lerp(-1, 1, clamp((hour - 6) / 13.5)); // -1 morning (sun east), +1 evening
        const len = 8 + 46 * (1 - noon);
        const dx = az * len, dy = 4 + len * 0.35; // cast away from the sun
        g.fillStyle = `rgba(28,34,60,${0.2 * day})`;
        g.beginPath();
        for (const h of T.houses) for (let q = 1; q <= 4; q++) g.rect(h.x + (dx * q) / 4, h.y + (dy * q) / 4, h.w, h.h);
        g.fill();
      }
      drawTrees(g, T.trees, day > 0.5 ? "rgba(70,120,72,.62)" : `rgba(30,48,40,${0.5 + 0.3 * (1 - day)})`, "rgba(30,60,30,.5)");
      const roofHot = ramp(DAY, 0.1 + 0.4 * heatK), paperC = hex("#fbfaf7");
      const roof: RGB = [lerp(paperC[0], roofHot[0], 0.35), lerp(paperC[1], roofHot[1], 0.35), lerp(paperC[2], roofHot[2], 0.35)];
      const roofN = hex("#27243a");
      const rf: RGB = [lerp(roofN[0], roof[0], day), lerp(roofN[1], roof[1], day), lerp(roofN[2], roof[2], day)];
      drawHouses(g, T.houses, `rgb(${rf[0] | 0},${rf[1] | 0},${rf[2] | 0})`, day > 0.5 ? "#2b2a27" : "#0d0f18", "rgba(0,0,0,.12)");
      // the sun or the moon on an arc along the top
      const sx = lerp(W - 40, 40, clamp((hour - 6) / 13.5)); // east (right) to west
      const sy = 46 - 28 * noon;
      if (sunUp) {
        const grd = g.createRadialGradient(sx, sy, 2, sx, sy, 34);
        grd.addColorStop(0, "rgba(255,214,120,.95)");
        grd.addColorStop(1, "rgba(255,214,120,0)");
        g.fillStyle = grd;
        g.fillRect(sx - 36, sy - 36, 72, 72);
        g.fillStyle = "#ffcf5a";
        g.beginPath();
        g.arc(sx, sy, 9, 0, Math.PI * 2);
        g.fill();
      } else {
        const nh = hour >= 19.5 ? hour - 19.5 : hour + 4.5; // 0..11
        const mx = lerp(W - 60, 60, nh / 11), my = 40 - 18 * Math.sin((nh / 11) * Math.PI);
        g.fillStyle = "#e9ecf5";
        g.beginPath();
        g.arc(mx, my, 8, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#1c2238";
        g.beginPath();
        g.arc(mx + 4, my - 2, 7, 0, Math.PI * 2);
        g.fill();
      }
      const h12 = Math.floor(hour) % 12 === 0 ? 12 : Math.floor(hour) % 12;
      const clock = `${h12} ${hour >= 12 ? "pm" : "am"}`;
      chip(f, `Street heat through a day and a night · ${clock}`, "#cc331f", day < 0.5, `Street heat · ${clock}`);
      if (day > 0.5) {
        label(f, "shade under the trees stays cooler", 600, 120, { minW: 560, to: { x: 640, y: 146 } });
      } else {
        label(f, "dense blocks hold the day's heat", 380, 120, { minW: 560, dark: true, to: { x: 400, y: 160 } });
      }
      legend(f, "cooler", "hotter", day > 0.5 ? DAY : NIGHT, day < 0.5);
    },
  };
}

/* ---- Yew: ground ---- */
function groundScene(): Scene {
  const T = town();
  const disp = new Float32Array(GW * GH);
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++) {
      const x = i * CELL, y = j * CELL;
      const b1 = Math.exp(-(((x - 640) / 120) ** 2 + ((y - 200) / 90) ** 2));
      const b2 = 0.55 * Math.exp(-(((x - 230) / 80) ** 2 + ((y - 90) / 70) ** 2));
      disp[j * GW + i] = 3.2 * b1 + 2.1 * b2 + 0.4 * (x / W) + 0.25 * fbm(i / 30, j / 30, 11);
    }
  const layer = new FieldLayer();
  // a cyclic palette, soft enough to sit under the houses
  const cyc = (p: number): RGB => {
    const a = p * Math.PI * 2;
    return [
      150 + 95 * Math.cos(a),
      150 + 85 * Math.cos(a - 2.1),
      155 + 90 * Math.cos(a + 2.1),
    ];
  };
  const LOOP = 11;
  return {
    still: 9.5,
    frame(f) {
      const { g, t } = f;
      const lt = t % LOOP;
      const scan = smooth(0, 6.5, lt) * (W + 80) - 40; // the radar pass, left to right
      const fade = 1 - smooth(9.6, 11, lt);
      g.fillStyle = PAPER;
      g.fillRect(0, 0, W, H);
      drawStreets(g, T);
      layer.paint((i, _j, k) => {
        const x = i * CELL;
        if (x > scan) return [0, 0, 0, 0];
        const p = (disp[k] + lt * 0.08) % 1;
        const c = cyc(p);
        const edge = smooth(scan, scan - 60, x);
        return [c[0], c[1], c[2], 175 * edge * fade];
      });
      layer.draw(g);
      drawHouses(g, T.houses, "rgba(252,251,248,.92)", "#2b2a27");
      // the scan line and its beam from above
      if (scan > -20 && scan < W + 20 && fade > 0.5) {
        g.strokeStyle = "rgba(122,79,18,.9)";
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(scan, 0);
        g.lineTo(scan, H);
        g.stroke();
        const grd = g.createLinearGradient(scan - 50, 0, scan, 0);
        grd.addColorStop(0, "rgba(122,79,18,0)");
        grd.addColorStop(1, "rgba(122,79,18,.16)");
        g.fillStyle = grd;
        g.fillRect(scan - 50, 0, 50, H);
        // the satellite marker riding the line
        g.save();
        g.translate(scan, 30);
        g.fillStyle = "#7a4f12";
        g.fillRect(-4, -4, 8, 8);
        g.fillStyle = "#c9a15a";
        g.fillRect(-18, -2.5, 11, 5);
        g.fillRect(7, -2.5, 11, 5);
        g.restore();
      }
      chip(f, "A radar pass from orbit: color bands where the ground moves", "#7a4f12", false, "Radar from orbit: ground motion");
      if (lt > 5.5) {
        label(f, "tight bands: this patch is sinking faster", 930, 128, { align: "right", minW: 560, to: { x: 700, y: 196 }, alpha: smooth(5.5, 6.5, lt) * fade });
      }
      legend(f, "one full cycle of color", "a little more sinking", [[0, cyc(0)], [0.25, cyc(0.25)], [0.5, cyc(0.5)], [0.75, cyc(0.75)], [1, cyc(1)]]);
    },
  };
}

/* ---- Poplar: wind ---- */
function windScene(): Scene {
  const T = town();
  // potential flow around the buildings: SOR on the velocity potential, wind from the west
  const phi = new Float32Array(GW * GH);
  const solid = T.solid;
  const TH = 0.42, CX0 = Math.cos(TH), SY0 = Math.sin(TH); // from the west-north-west, heading east-south-east
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) phi[j * GW + i] = i * CX0 + j * SY0;
  for (let it = 0; it < 900; it++) {
    for (let j = 1; j < GH - 1; j++)
      for (let i = 1; i < GW - 1; i++) {
        const k = j * GW + i;
        if (solid[k]) continue;
        let s = 0, n = 0;
        if (!solid[k - 1]) { s += phi[k - 1]; n++; }
        if (!solid[k + 1]) { s += phi[k + 1]; n++; }
        if (!solid[k - GW]) { s += phi[k - GW]; n++; }
        if (!solid[k + GW]) { s += phi[k + GW]; n++; }
        if (n) phi[k] += 1.9 * (s / n - phi[k]);
      }
  }
  const u = new Float32Array(GW * GH), v = new Float32Array(GW * GH), wake = new Float32Array(GW * GH);
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++) {
      const k = j * GW + i;
      if (solid[k]) continue;
      const l = i > 0 && !solid[k - 1] ? phi[k - 1] : phi[k];
      const r = i < GW - 1 && !solid[k + 1] ? phi[k + 1] : phi[k];
      const d = j > 0 && !solid[k - GW] ? phi[k - GW] : phi[k];
      const up = j < GH - 1 && !solid[k + GW] ? phi[k + GW] : phi[k];
      u[k] = (r - l) / 2;
      v[k] = (up - d) / 2;
      // the lee: how close is a building upwind in this row
      let dist = 14;
      for (let s = 1; s < 14; s++) {
        const ii = Math.round(i - s * CX0), jj = Math.round(j - s * SY0);
        if (ii < 0 || jj < 0) break;
        if (solid[jj * GW + ii]) { dist = s; break; }
      }
      wake[k] = 0.3 + 0.7 * (dist / 14);
    }
  const STOPS: [number, RGB][] = [[0, hex("#c3d9c6")], [0.4, hex("#7fae88")], [0.75, hex("#3f6b4e")], [1, hex("#14301d")]];
  const r = rng(9);
  const N = 1000;
  const ps = Array.from({ length: N }, () => ({ x: r() * W, y: r() * H, age: r() * 4, life: 2 + r() * 3 }));
  const sample = (x: number, y: number) => {
    const i = clamp(Math.floor(x / CELL), 0, GW - 1), j = clamp(Math.floor(y / CELL), 0, GH - 1);
    const k = j * GW + i;
    return k;
  };
  return {
    still: 4,
    frame(f, tr) {
      const { g, t, dt } = f;
      g.fillStyle = PAPER;
      g.fillRect(0, 0, W, H);
      drawStreets(g, T);
      drawTrees(g, T.trees, "rgba(78,120,74,.16)", "rgba(46,80,44,.22)");
      const steps = f.still ? 40 : 1;
      if (f.still) tr.clear();
      else tr.fade(0.045);
      const tg = tr.g;
      tg.lineWidth = 1.7;
      tg.lineCap = "round";
      for (let s = 0; s < steps; s++) {
        const ddt = f.still ? 0.035 : Math.min(dt, 0.05);
        for (const p of ps) {
          const k = sample(p.x, p.y);
          const swirl = (1 - wake[k]) * 0.9;
          const ang = (fbm(p.x / 40, p.y / 40 + t * 0.4, 5) - 0.5) * 6;
          const vx = (u[k] + swirl * Math.cos(ang) * 0.6) * wake[k];
          const vy = (v[k] + swirl * Math.sin(ang) * 0.6) * wake[k];
          const sp = Math.hypot(vx, vy);
          const nx = p.x + vx * 130 * ddt, ny = p.y + vy * 130 * ddt;
          const c = ramp(STOPS, clamp((sp - 0.2) / 1.3));
          tg.strokeStyle = `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${f.still ? 0.35 : 0.9})`;
          tg.beginPath();
          tg.moveTo(p.x, p.y);
          tg.lineTo(nx, ny);
          tg.stroke();
          p.x = nx;
          p.y = ny;
          p.age += ddt;
          const k2 = sample(p.x, p.y);
          if (p.age > p.life || p.x > W || p.y < 0 || p.y > H - 2 || solid[k2]) {
            if (r() < 0.35) { p.x = r() * 30; p.y = r() * H; } else if (r() < 0.3) { p.x = r() * W; p.y = r() * 20; } else { p.x = r() * W; p.y = r() * H; }
            p.age = 0;
          }
        }
      }
      g.drawImage(tr.can, 0, 0, W, H);
      drawHouses(g, T.houses);
      // the wind's direction
      g.save();
      g.translate(20, 296);
      g.rotate(TH);
      g.strokeStyle = INK;
      g.fillStyle = INK;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(38, 0);
      g.stroke();
      g.beginPath();
      g.moveTo(46, 0);
      g.lineTo(36, -6);
      g.lineTo(36, 6);
      g.fill();
      g.restore();
      label(f, "wind", 66, 326, { minW: 420 });
      chip(f, "Wind through the block: fast in the gaps, calm behind walls", "#3f6b4e", false, "Wind through the block");
      label(f, "speeds up down the street", 380, 128, { minW: 560, to: { x: 400, y: 160 } });
      label(f, "sheltered yard", 610, 238, { minW: 560, to: { x: 590, y: 266 } });
      legend(f, "calm", "fast", STOPS);
    },
  };
}

/* ---- Ash: wildfire ---- */
function fireScene(): Scene {
  const T = town();
  const houses = T.houses.filter((h) => h.x > 560);
  const trees = T.trees.filter((p) => p.x > 560);
  const EDGE = 82; // forest ends at this cell column (~410 px); a grass strip, then the road and houses
  const fuel = new Float32Array(GW * GH);
  const kind = new Uint8Array(GW * GH); // 0 bare, 1 forest, 2 grass, 3 yard
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++) {
      const k = j * GW + i;
      const n = fbm(i / 10, j / 10, 23);
      const edge = EDGE + (fbm(0, j / 8, 3) - 0.5) * 16;
      if (i < edge) { kind[k] = 1; fuel[k] = 0.75 + 0.25 * n; }
      else if (i < 104) { kind[k] = 2; fuel[k] = 0.45 + 0.2 * n; }
      else if (i * CELL > 560 && !T.solid[k] && !T.street[k]) { kind[k] = 3; fuel[k] = 0.18 + 0.12 * n; }
      else { kind[k] = 0; fuel[k] = 0; }
      if (T.street[k] && i * CELL > 500) { kind[k] = 0; fuel[k] = 0; }
    }
  for (let j = 0; j < GH; j++) for (let i = 112; i < 115; i++) { kind[j * GW + i] = 0; fuel[j * GW + i] = 0; } // the road along the edge of town
  const r = rng(77);
  const trunk = Array.from({ length: 900 }, () => {
    const x = r() * 420, y = r() * H;
    return { x, y, s: 3 + r() * 4.5 };
  }).filter((p) => p.x / CELL < EDGE + (fbm(0, p.y / CELL / 8, 3) - 0.5) * 16 - 1);
  // state: 0 unburnt, (0,1) burning (time left), 2 burnt
  const state = new Float32Array(GW * GH);
  const burnAge = new Float32Array(GW * GH);
  type Ember = { x: number; y: number; vx: number; vy: number; life: number };
  let embers: Ember[] = [];
  let acc = 0, lastT = -1;
  const LOOP = 22;
  const reset = () => {
    state.fill(0);
    burnAge.fill(0);
    embers = [];
    for (let j = 0; j < GH; j++) if (r() < 0.5) state[j * GW + 1] = 1;
  };
  reset();
  const step = () => {
    const next = state.slice();
    for (let j = 0; j < GH; j++)
      for (let i = 0; i < GW; i++) {
        const k = j * GW + i;
        const s = state[k];
        if (s > 0 && s <= 1) {
          next[k] = s - 0.09 - (kind[k] === 2 ? 0.08 : 0);
          if (next[k] <= 0) next[k] = 2;
          burnAge[k] = 0;
          // spread, mostly downwind (east), a little up and down
          const tryIgnite = (ii: number, jj: number, p: number) => {
            if (ii < 0 || jj < 0 || ii >= GW || jj >= GH) return;
            const kk = jj * GW + ii;
            if (state[kk] === 0 && next[kk] === 0 && fuel[kk] > 0 && r() < p * fuel[kk]) next[kk] = 1;
          };
          tryIgnite(i + 1, j, 0.55);
          tryIgnite(i + 2, j, 0.12);
          tryIgnite(i, j - 1, 0.22);
          tryIgnite(i, j + 1, 0.22);
          tryIgnite(i - 1, j, 0.05);
          if (kind[k] === 1 && r() < 0.012 && embers.length < 140) {
            embers.push({ x: i * CELL, y: j * CELL, vx: 60 + r() * 90, vy: -20 + r() * 40, life: 1.6 + r() * 2.2 });
          }
        } else if (s === 2) burnAge[k] += 1;
      }
    state.set(next);
  };
  const layer = new FieldLayer();
  const FOREST = hex("#4f6f45"), GRASS = hex("#d8cf9a"), YARD = hex("#cfd8b4"), BARE = hex("#ecebe6"), CHAR = hex("#3b3633"), ASH = hex("#8a827a");
  return {
    still: 9,
    reset: () => { reset(); lastT = -1; acc = 0; },
    frame(f) {
      const { g, t } = f;
      const lt = t % LOOP;
      if (f.still) {
        reset();
        for (let n = 0; n < 62; n++) step();
        embers = embers.slice(-60);
      } else {
        if (lastT < 0 || lt < lastT) reset();
        acc += f.dt;
        while (acc > 1 / 9) { acc -= 1 / 9; if (lt < LOOP - 3) step(); }
      }
      lastT = lt;
      const fadeOut = 1 - smooth(LOOP - 1.5, LOOP, lt);
      layer.paint((i, j, k) => {
        const s = state[k];
        let c: RGB;
        const base = kind[k] === 1 ? FOREST : kind[k] === 2 ? GRASS : kind[k] === 3 ? YARD : BARE;
        if (s === 0) c = base;
        else if (s === 2) c = ramp([[0, CHAR], [1, ASH]], Math.min(1, burnAge[k] / 120));
        else {
          const flick = 0.75 + 0.25 * vnoise(i * 0.7, j * 0.7 + t * 6, 4);
          c = ramp([[0, hex("#7a1d06")], [0.45, hex("#e2531a")], [0.8, hex("#f7a531")], [1, hex("#ffe08a")]], s * flick);
        }
        return [c[0], c[1], c[2], 255];
      });
      layer.draw(g);
      // glow above the front
      g.save();
      g.globalCompositeOperation = "lighter";
      for (let j = 0; j < GH; j += 2)
        for (let i = 0; i < GW; i += 2) {
          const s = state[j * GW + i];
          if (s > 0.5 && s <= 1) {
            g.fillStyle = "rgba(255,120,30,.07)";
            g.fillRect(i * CELL - 10, j * CELL - 10, 20, 20);
          }
        }
      g.restore();
      // trees: green crowns, scorched where the cell has burnt
      for (const p of trunk) {
        const k = clamp(Math.floor(p.y / CELL), 0, GH - 1) * GW + clamp(Math.floor(p.x / CELL), 0, GW - 1);
        const s = state[k];
        g.fillStyle = s === 0 ? "rgba(38,66,36,.75)" : s === 2 ? "rgba(30,26,24,.85)" : "rgba(120,30,8,.85)";
        g.beginPath();
        g.moveTo(p.x, p.y - p.s);
        g.lineTo(p.x + p.s * 0.75, p.y + p.s * 0.6);
        g.lineTo(p.x - p.s * 0.75, p.y + p.s * 0.6);
        g.closePath();
        g.fill();
      }
      g.fillStyle = "#dcdad3";
      g.fillRect(112 * CELL, 0, 3 * CELL, H);
      drawStreets(g, { ...T, streets: T.streets.filter((s) => s.x + s.w > 560).map((s) => (s.x < 560 ? { ...s, x: 575, w: s.w - 575 } : s)) });
      drawTrees(g, trees, "rgba(78,120,74,.55)", "rgba(46,80,44,.55)");
      drawHouses(g, houses);
      // embers, carried east by the wind; a few land in yards and start spot fires
      if (!f.still) {
        for (const e of embers) {
          e.x += e.vx * f.dt;
          e.y += e.vy * f.dt;
          e.vy += (r() - 0.5) * 30 * f.dt;
          e.life -= f.dt;
          if (e.life <= 0) {
            const k = clamp(Math.floor(e.y / CELL), 0, GH - 1) * GW + clamp(Math.floor(e.x / CELL), 0, GW - 1);
            if (kind[k] >= 2 && state[k] === 0 && r() < 0.25) state[k] = 1;
          }
        }
        embers = embers.filter((e) => e.life > 0 && e.x < W);
      }
      g.save();
      g.globalCompositeOperation = "lighter";
      for (const e of embers) {
        g.fillStyle = `rgba(255,${150 + ((e.life * 40) | 0)},60,.9)`;
        g.fillRect(e.x - 1.3, e.y - 1.3, 2.6, 2.6);
        g.fillStyle = "rgba(255,140,40,.15)";
        g.fillRect(e.x - 4, e.y - 4, 8, 8);
      }
      g.restore();
      // smoke, drifting east
      g.save();
      for (let n = 0; n < 9; n++) {
        const x = ((n * 137 + t * 40) % (W + 200)) - 100, y = 40 + ((n * 61) % 120);
        const grd = g.createRadialGradient(x, y, 4, x, y, 70);
        grd.addColorStop(0, "rgba(90,86,84,.14)");
        grd.addColorStop(1, "rgba(90,86,84,0)");
        g.fillStyle = grd;
        g.fillRect(x - 70, y - 70, 140, 140);
      }
      g.restore();
      if (fadeOut < 1) {
        g.fillStyle = `rgba(245,245,244,${1 - fadeOut})`;
        g.fillRect(0, 0, W, H);
      }
      chip(f, "A fire front moves downwind; embers blow ahead of it", "#9a3f0c", false, "A fire front moves downwind");
      label(f, "forest", 40, 300, { minW: 420, dark: true });
      label(f, "embers land in yards", 930, 128, { align: "right", minW: 560, to: { x: 700, y: 140 } });
      legend(f, "burning", "burnt out", [[0, hex("#ffe08a")], [0.35, hex("#e2531a")], [0.65, CHAR], [1, ASH]]);
    },
  };
}

/* ---- Palm: hurricane ----
 * Drawn the way a coastal weather radar shows a landfalling hurricane: a
 * reflectivity field (rain intensity, binned in 5-dBZ steps on the familiar
 * green-yellow-red-magenta scale) over a plain ink-line chart of the coast.
 * The rain comes from a storm-relative structure that turns counter-clockwise
 * (northern hemisphere): a clear eye, a ring of the heaviest rain in the
 * eyewall (strongest in the front-right quadrant), a quieter moat, and
 * logarithmic spiral rain bands made of convective cells that grow and decay.
 * The radar on the coast repaints the picture only where its beam passes, so
 * the image refreshes in a sweep with a seam behind the beam, as real radar
 * does. Over land the storm weakens: the eyewall opens and the eye fills.
 * Illustration only: no real storm, place or numbers. */
function hurricaneScene(): Scene {
  // coastline: land to the east and north-east
  const coastX = (y: number) => 700 + 90 * Math.sin(y / 70) * 0.4 - (y - 200) * 0.45 + (fbm(0, y / 30, 2) - 0.5) * 50;
  const LOOP = 24;
  const track = (s: number): Pt => ({ x: lerp(200, 870, s), y: lerp(270, 138, s) + 22 * Math.sin(s * 3) });
  const SC = 0.82; // storm size on the chart
  const RADAR: Pt = { x: 770, y: 252 };
  // landfall: where the track first crosses the coast
  let sLand = 1;
  for (let k = 0; k <= 400; k++) {
    const p = track(k / 400);
    if (p.x > coastX(p.y)) { sLand = k / 400; break; }
  }

  /* --- the chart underneath: paper land, pale water, ink coast (drawn once) --- */
  let chart: HTMLCanvasElement | null = null;
  const coastPath = (g: Ctx, off = 0) => {
    g.beginPath();
    for (let y = -4; y <= H + 4; y += 3) {
      const x = coastX(y) - off;
      if (y === -4) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
  };
  const drawChart = () => {
    const c = document.createElement("canvas");
    c.width = W * 2;
    c.height = H * 2;
    const g = c.getContext("2d")!;
    g.scale(2, 2);
    g.fillStyle = "#e6ebee"; // water
    g.fillRect(0, 0, W, H);
    // land
    coastPath(g);
    g.lineTo(W + 4, H + 4);
    g.lineTo(W + 4, -4);
    g.closePath();
    g.fillStyle = PAPER;
    g.fill();
    // graticule
    g.strokeStyle = "rgba(20,20,20,.07)";
    g.lineWidth = 0.8;
    g.beginPath();
    for (let x = 60; x < W; x += 120) { g.moveTo(x, 0); g.lineTo(x, H); }
    for (let y = 48; y < H; y += 120) { g.moveTo(0, y); g.lineTo(W, y); }
    g.stroke();
    // water lines offset from the shore, the way a chart draws them
    for (const [off, a] of [[7, 0.22], [15, 0.14], [26, 0.08], [42, 0.05]] as const) {
      g.strokeStyle = `rgba(52,84,110,${a})`;
      g.lineWidth = 0.8;
      coastPath(g, off);
      g.stroke();
    }
    // inland: county lines and a river
    g.strokeStyle = "rgba(20,20,20,.16)";
    g.setLineDash([5, 4]);
    g.lineWidth = 0.8;
    g.beginPath();
    for (const y0 of [70, 190, 300]) {
      const x0 = coastX(y0);
      g.moveTo(x0, y0);
      g.lineTo(x0 + 70, y0 - 18);
      g.lineTo(W + 4, y0 - 34);
    }
    g.moveTo(coastX(0) + 120, -4);
    g.lineTo(coastX(H) + 160, H + 4);
    g.stroke();
    g.setLineDash([]);
    g.strokeStyle = "rgba(52,84,110,.45)";
    g.lineWidth = 1.1;
    g.beginPath();
    const ry = 128;
    g.moveTo(coastX(ry), ry);
    for (let x = coastX(ry); x < W + 4; x += 6) g.lineTo(x, ry - (x - coastX(ry)) * 0.32 + 7 * Math.sin(x / 22));
    g.stroke();
    // towns
    g.fillStyle = "rgba(20,20,20,.6)";
    for (const y of [36, 112, 200, 286]) g.fillRect(coastX(y) + 12, y - 2, 4, 4);
    // range rings around the radar
    g.strokeStyle = "rgba(20,20,20,.1)";
    g.lineWidth = 0.8;
    g.setLineDash([2, 5]);
    for (let rr = 150; rr < 900; rr += 150) {
      g.beginPath();
      g.arc(RADAR.x, RADAR.y, rr, 0, Math.PI * 2);
      g.stroke();
    }
    g.setLineDash([]);
    chart = c;
  };

  /* --- the reflectivity field --- */
  const RW = W / 2, RH = H / 2, RS = 2; // radar bins: 2 scene px each
  const AZ = new Float32Array(RW * RH);
  for (let j = 0; j < RH; j++)
    for (let i = 0; i < RW; i++) {
      const a = Math.atan2((j + 0.5) * RS - RADAR.y, (i + 0.5) * RS - RADAR.x);
      AZ[j * RW + i] = a < 0 ? a + Math.PI * 2 : a;
    }
  // the colour scale, one colour per 5-dBZ bin from 15 dBZ (light rain) to 65+ (hail)
  const BINS: RGB[] = ["#a6e3b5", "#5cc46a", "#2c9d3f", "#17762c", "#f3e03b", "#e8b417", "#f08a14", "#e0391c", "#b3141c", "#cf3ad6"].map(hex);
  const DBZ0 = 15, DBZ_STEP = 5;

  let center: Pt = track(0);
  let ang = 0; // storm rotation
  let inten = 1; // 1 over water, falls after landfall

  const dbz = (x: number, y: number, t: number) => {
    const dx = (x - center.x) / SC, dy = (y - center.y) / 0.94 / SC;
    const r = Math.hypot(dx, dy);
    if (r > 330) return 0;
    const th = Math.atan2(dy, dx); // canvas angle (clockwise positive)
    const thr = th + ang; // sample the rotating pattern: the storm turns counter-clockwise on the map
    // storm-relative coordinates for the convective texture
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const ux = dx * ca - dy * sa, uy = dx * sa + dy * ca;
    const cell = fbm(ux / 15 + 40, uy / 15 + t * 0.12, 11, 4);
    const fine = vnoise(ux / 5 + t * 0.3, uy / 5, 23);
    const Re = lerp(13, 22, 1 - inten), Rw = Re + 12;
    // eyewall: heaviest rain, strongest front-right (the track heads east-north-east)
    const fr = 0.72 + 0.28 * Math.cos(th + 0.35);
    const open = inten < 0.85 ? smooth(0.3, 0.9, 0.5 + 0.5 * Math.cos(th - 2.4)) * (0.85 - inten) * 2.2 : 0;
    let z = 62 * Math.exp(-(((r - Rw) / 10) ** 2)) * fr * inten * (1 - clamp(open)) * (0.75 + 0.5 * cell);
    if (r < Re) z *= smooth(Re * 0.55, Re, r) * 0.6;
    // inner rain shield beyond a quiet moat
    const moat = 1 - 0.75 * Math.exp(-(((r - Rw - 22) / 9) ** 2));
    z = Math.max(z, 44 * smooth(Rw, Rw + 6, r) * Math.exp(-(r - Rw) / 90) * moat * (0.55 + 0.7 * cell));
    // widespread light (stratiform) rain under the whole circulation
    z = Math.max(z, 25 * (1 - smooth(150, 260, r)) * smooth(Rw, Rw + 20, r) * (0.55 + 0.8 * fbm(ux / 40, uy / 40 + t * 0.05, 31, 3)));
    // spiral bands: psi is constant along a logarithmic spiral that trails clockwise outward
    const lr = Math.log(Math.max(r, 1) / Rw);
    const psi = thr - 2.3 * lr;
    const principal = smooth(0.62, 0.96, 0.5 + 0.5 * Math.cos(psi)); // the one long band
    const minor = smooth(0.66, 0.97, 0.5 + 0.5 * Math.cos(2 * psi + 1.9));
    const env = smooth(Rw + 25, Rw + 60, r) * (1 - smooth(200, 320, r));
    const bandZ = (50 * principal + 44 * minor * (1 - principal)) * env * (0.45 + 0.95 * cell) * lerp(0.75, 1, inten);
    z = Math.max(z, bandZ);
    // stray showers in the outer circulation
    const outer = smooth(0.66, 0.8, cell) * smooth(120, 200, r) * (1 - smooth(260, 330, r));
    z = Math.max(z, 32 * outer);
    return z + (fine - 0.5) * 6;
  };

  const img = new ImageData(RW, RH);
  const radar = document.createElement("canvas");
  radar.width = RW;
  radar.height = RH;
  const paintBin = (k: number, t: number) => {
    const i = k % RW, j = (k / RW) | 0;
    const z = dbz((i + 0.5) * RS, (j + 0.5) * RS, t);
    const d = img.data, o = k * 4;
    const b = Math.floor((z - DBZ0) / DBZ_STEP);
    if (b < 0) { d[o + 3] = 0; return; }
    const c = BINS[Math.min(BINS.length - 1, b)];
    d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2];
    d[o + 3] = 228;
  };
  const SWEEP = (Math.PI * 2) / 1.6; // one turn of the beam every 1.6 s
  let beam = 0, prevLt = -1, lastT = -1;
  let shown: Pt = track(0), shownS = 0; // where the radar last saw the eye

  const sOf = (lt: number) => clamp((lt - 0.4) / (LOOP - 1.4)) * 0.6 + smooth(0.4, LOOP - 1, lt) * 0.4;
  const setStorm = (lt: number) => {
    const s = sOf(lt);
    center = track(s);
    ang = lt * 0.42;
    inten = s < sLand ? 1 : clamp(1 - (s - sLand) * 2.6, 0.55, 1);
  };
  const paintAll = (lt: number) => {
    setStorm(lt);
    for (let k = 0; k < RW * RH; k++) paintBin(k, lt);
    shown = center;
    shownS = sOf(lt);
  };

  return {
    still: 17.6,
    frame(f) {
      const { g, t } = f;
      if (!chart) drawChart();
      const lt = t % LOOP;
      if (f.still) {
        paintAll(lt);
        beam = 5.2;
      } else if (lt < prevLt || lastT < 0 || Math.abs(t - lastT) > 0.5) {
        paintAll(lt); // a fresh loop, or the first frame of play
        beam = 0;
      } else {
        // repaint only the bins the beam swept since the last frame
        setStorm(lt);
        const a0 = beam;
        beam += SWEEP * Math.min(f.dt, 0.05);
        const a1 = beam;
        const twoPi = Math.PI * 2;
        const lo = a0 % twoPi;
        const span = a1 - a0;
        for (let k = 0; k < RW * RH; k++) {
          let da = AZ[k] - lo;
          if (da < 0) da += twoPi;
          if (da < span) paintBin(k, lt);
        }
        let ea = Math.atan2(center.y - RADAR.y, center.x - RADAR.x) - lo;
        while (ea < 0) ea += twoPi;
        if (ea < span) {
          shown = center;
          shownS = sOf(lt);
        }
      }
      prevLt = lt;
      lastT = t;
      radar.getContext("2d")!.putImageData(img, 0, 0);

      g.drawImage(chart!, 0, 0, W, H);
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = "high";
      g.drawImage(radar, 0, 0, W, H);
      // boundaries on top of the rain, as radar displays draw them
      g.strokeStyle = "rgba(20,20,20,.7)";
      g.lineWidth = 1.1;
      coastPath(g);
      g.stroke();

      // the beam: a thin line with a soft trailing wedge
      const a = beam % (Math.PI * 2);
      const reach = 1000;
      g.save();
      const wedge = 0.5;
      const conic = (g as Ctx & { createConicGradient?: (a: number, x: number, y: number) => CanvasGradient }).createConicGradient;
      if (conic) {
        const grad = conic.call(g, a - wedge, RADAR.x, RADAR.y);
        const k = wedge / (Math.PI * 2);
        grad.addColorStop(0, "rgba(20,20,20,0)");
        grad.addColorStop(k, "rgba(20,20,20,.07)");
        grad.addColorStop(k + 0.0001, "rgba(20,20,20,0)");
        grad.addColorStop(1, "rgba(20,20,20,0)");
        g.fillStyle = grad;
        g.beginPath();
        g.moveTo(RADAR.x, RADAR.y);
        g.arc(RADAR.x, RADAR.y, reach, a - wedge, a);
        g.closePath();
        g.fill();
      }
      g.strokeStyle = "rgba(20,20,20,.55)";
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(RADAR.x, RADAR.y);
      g.lineTo(RADAR.x + Math.cos(a) * reach, RADAR.y + Math.sin(a) * reach);
      g.stroke();
      g.restore();
      // the radar site
      g.fillStyle = PAPER;
      g.strokeStyle = INK;
      g.lineWidth = 1.2;
      g.beginPath();
      g.arc(RADAR.x, RADAR.y, 4.5, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = INK;
      g.beginPath();
      g.arc(RADAR.x, RADAR.y, 1.6, 0, Math.PI * 2);
      g.fill();

      // the track so far: six-hourly fixes joined by a line
      const sNow = shownS;
      g.strokeStyle = "rgba(20,20,20,.55)";
      g.lineWidth = 1.2;
      g.beginPath();
      for (let k = 0; k <= 40; k++) {
        const p = track((k / 40) * sNow);
        if (k === 0) g.moveTo(p.x, p.y);
        else g.lineTo(p.x, p.y);
      }
      g.lineTo(shown.x, shown.y);
      g.stroke();
      g.fillStyle = PAPER;
      g.strokeStyle = INK;
      g.lineWidth = 1;
      for (let sk = 0; sk < sNow - 0.04; sk += 0.075) {
        const p = track(sk);
        g.beginPath();
        g.arc(p.x, p.y, 2.4, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }

      const cover = f.still ? 0 : Math.max(1 - smooth(0, 0.8, lt), smooth(LOOP - 0.8, LOOP, lt));
      if (cover > 0) {
        g.fillStyle = `rgba(245,245,244,${cover})`;
        g.fillRect(0, 0, W, H);
      }
      const c = shown;
      chip(f, "A hurricane on radar: rain bands spiral into the eyewall as it comes ashore", "#e0391c", false, "A hurricane on radar");
      label(f, "the eye", c.x + 40, c.y - 70 < 70 ? c.y + 70 : c.y - 70, { minW: 560, to: { x: c.x, y: c.y } });
      if (c.x > 330) label(f, "spiral rain bands", c.x - 150, c.y + 120 > H - 30 ? c.y - 110 : c.y + 120, { align: "right", minW: 560 });
      label(f, "radar", RADAR.x + 12, RADAR.y + 16, { minW: 420 });
      const stops: [number, RGB][] = [];
      BINS.forEach((col, i) => {
        stops.push([i / BINS.length, col]);
        stops.push([(i + 1) / BINS.length - 0.0001, col]);
      });
      legend(f, "light rain", "hail", stops);
    },
  };
}

/* ---- Bristlecone: the checker ---- */
function bristleScene(): Scene {
  const r = rng(2000);
  const CX = 70, CY = H + 120; // the pith, below and left of the frame: we see a sweep of the rings
  const rings: { r: number; amp: number; ph: number }[] = [];
  let rad = 20;
  for (let n = 0; n < 190; n++) {
    const wide = n === 120 ? 3.2 : 0.45 + r() * 1.1 * (1 - n / 320) + (r() < 0.04 ? 1.4 : 0);
    rad += wide * 3.4;
    rings.push({ r: rad, amp: 0.015 + r() * 0.02, ph: r() * 6 });
  }
  const A0 = -1.75, A1 = 0.05;
  const SCAR = { a0: -0.76, a1: -0.7, from: 96, heal: 44 };
  const at = (ring: { r: number; amp: number; ph: number }, a: number): Pt => {
    const rr = ring.r * (1 + ring.amp * Math.sin(a * 6 + ring.ph) + 0.025 * Math.sin(a * 2 + 1));
    return { x: CX + Math.cos(a) * rr * 1.35, y: CY + Math.sin(a) * rr };
  };
  const arc = (g: Ctx, ring: { r: number; amp: number; ph: number }, from: number, to: number, move = true) => {
    for (let a = from; a <= to + 1e-6; a += 0.008) {
      const p = at(ring, a);
      if (move && a === from) g.moveTo(p.x, p.y);
      else g.lineTo(p.x, p.y);
    }
  };
  const LOOP = 14;
  return {
    still: 9,
    frame(f) {
      const { g, t } = f;
      const lt = t % LOOP;
      const grow = f.still ? 1 : smooth(0, 5.5, lt);
      g.fillStyle = "#17150f";
      g.fillRect(0, 0, W, H);
      const shown = Math.max(1, Math.floor(rings.length * grow));
      // the wood itself: pale early wood, dark late wood, ring by ring
      for (let n = 1; n < shown; n++) {
        const inner = rings[n - 1], outer = rings[n];
        const tone = 0.5 + 0.5 * Math.sin(n * 0.37) * 0.5 + (r() - 0.5) * 0;
        g.fillStyle = `rgba(${lerp(70, 104, tone) | 0},${lerp(54, 80, tone) | 0},${lerp(30, 44, tone) | 0},.55)`;
        g.beginPath();
        arc(g, outer, A0, A1);
        for (let a = A1; a >= A0 - 1e-6; a -= 0.008) {
          const p = at(inner, a);
          g.lineTo(p.x, p.y);
        }
        g.closePath();
        g.fill();
      }
      g.lineWidth = 1;
      for (let n = 0; n < shown; n++) {
        const ring = rings[n];
        const tenth = n % 10 === 9;
        g.strokeStyle = tenth ? "rgba(236,212,156,.9)" : "rgba(226,198,138,.42)";
        g.lineWidth = tenth ? 1.5 : 0.8;
        g.beginPath();
        if (n >= SCAR.from && n < SCAR.from + SCAR.heal) {
          const mid = (SCAR.a0 + SCAR.a1) / 2, w = ((SCAR.a1 - SCAR.a0) / 2) * (1 - (n - SCAR.from) / SCAR.heal);
          arc(g, ring, A0, mid - w);
          arc(g, ring, mid + w, A1);
        } else arc(g, ring, A0, A1);
        g.stroke();
      }
      // the fire scar: a slit where the cambium was killed, closed over by later rings
      if (shown > SCAR.from) {
        const top = Math.min(shown - 1, SCAR.from + SCAR.heal);
        const mid = (SCAR.a0 + SCAR.a1) / 2, half = (SCAR.a1 - SCAR.a0) / 2;
        g.fillStyle = "#0d0b07";
        g.strokeStyle = "rgba(170,80,34,.85)";
        g.lineWidth = 1.2;
        g.beginPath();
        for (let n = SCAR.from; n <= top; n++) {
          const w = half * (1 - (n - SCAR.from) / SCAR.heal);
          const p = at(rings[n], mid - w);
          if (n === SCAR.from) g.moveTo(p.x, p.y);
          else g.lineTo(p.x, p.y);
        }
        for (let n = top; n >= SCAR.from; n--) {
          const w = half * (1 - (n - SCAR.from) / SCAR.heal);
          const p = at(rings[n], mid + w);
          g.lineTo(p.x, p.y);
        }
        g.closePath();
        g.fill();
        g.stroke();
      }
      // the reading line: it sweeps across and marks every tenth ring it reads
      if (lt > 5.5 || f.still) {
        const sweep = f.still ? 0.55 : smooth(5.5, 12.5, lt);
        const a = lerp(A0 + 0.1, A1 - 0.1, sweep);
        const far = at({ r: 2000, amp: 0, ph: 0 }, a);
        g.strokeStyle = "rgba(255,240,200,.85)";
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(CX, CY);
        g.lineTo(far.x, far.y);
        g.stroke();
        for (let n = 9; n < shown; n += 10) {
          const p = at(rings[n], a);
          if (p.x < 0 || p.x > W || p.y < 0 || p.y > H) continue;
          g.fillStyle = "#17150f";
          g.fillRect(p.x - 4, p.y - 4, 8, 8);
          g.strokeStyle = "#f2dca6";
          g.lineWidth = 1.4;
          g.strokeRect(p.x - 4, p.y - 4, 8, 8);
        }
      }
      chip(f, "Every ring is a record. The checker reads them all.", "#e2c68a", true, "Every ring is a record");
      const sc = at(rings[SCAR.from + 8], (SCAR.a0 + SCAR.a1) / 2);
      if (shown > SCAR.from + 20) label(f, "a fire scar, healed over", sc.x + 150, sc.y - 60 < 40 ? sc.y + 60 : sc.y - 60, { minW: 560, dark: true, to: sc });
      const wy = at(rings[120], -1.2);
      if (shown > 125) label(f, "a wide year", wy.x - 30, wy.y + 50 > H - 20 ? wy.y - 50 : wy.y + 50, { minW: 560, dark: true, align: "right", to: wy });
    },
  };
}

/* ---- Storm Ahead: a storm on course for one house ---- */
export const STORM_AHEAD_STAGES = ["Quiet", "Watching", "Preparing", "Storm here", "After"] as const;
function stormAheadScene(): Scene {
  const r = rng(11);
  const HOUSE: Pt = { x: 650, y: 150 };
  const TH = -0.2; // the steering wind: toward the east-north-east
  const DIR: Pt = { x: Math.cos(TH), y: Math.sin(TH) };
  const NRM: Pt = { x: -DIR.y, y: DIR.x };
  const U0 = -980, U1 = 560, LOOP = 22;
  const at = (u: number): Pt => ({ x: HOUSE.x + DIR.x * u, y: HOUSE.y + DIR.y * u });
  // the land: gentle relief, a river, a few roads and towns
  const riverY = (x: number) => 262 + 34 * Math.sin(x / 150) + 14 * Math.sin(x / 47 + 1);
  const base = new FieldLayer();
  base.paint((i, j) => {
    const x = i * CELL, y = j * CELL;
    const n = fbm(i / 24, j / 24, 21);
    const dr = Math.abs(y - riverY(x));
    const c = lerp(230, 247, n) - 10 * Math.exp(-dr / 30);
    return [c - 4, c - 1, c - 9, 255];
  });
  const roads: Pt[][] = [
    Array.from({ length: 25 }, (_, k) => ({ x: k * 40, y: 120 + 18 * Math.sin(k / 3) + (k * 40 - 650) * 0.02 })),
    Array.from({ length: 12 }, (_, k) => ({ x: 610 + 30 * Math.sin(k / 2), y: k * 31 })),
    Array.from({ length: 12 }, (_, k) => ({ x: 260 + k * 8, y: k * 31 })),
  ];
  const towns: Pt[] = [{ x: 140, y: 96 }, { x: 300, y: 200 }, { x: 470, y: 70 }, { x: 830, y: 214 }, { x: 900, y: 92 }];
  // a squall line: rain cells set along a line across the track, each with its own life cycle
  const cells = Array.from({ length: 11 }, (_, k) => ({
    a: (k / 10 - 0.5) * 300 + (r() - 0.5) * 40, // across the track
    b: (r() - 0.5) * 60 - Math.abs(k / 10 - 0.5) * 70, // along it: the line bows forward in the middle
    sig: 30 + r() * 22,
    amp: 0.55 + r() * 0.45,
    life: 5 + r() * 4,
    ph: r() * 9,
  }));
  const STOPS: [number, RGB][] = [[0, hex("#cfe7ef")], [0.35, hex("#5aa3c0")], [0.62, hex("#0b6a88")], [0.8, hex("#e0a93b")], [1, hex("#c8442c")]];
  const STAGE_COL = ["#9a978d", "#b07a12", "#d0532a", "#0b6a88", "#4e7a4a"];
  const field = new FieldLayer();
  const Z = new Float32Array(GW * GH);
  const drops = Array.from({ length: 220 }, () => ({ x: r() * W, y: r() * H, v: 300 + r() * 200 }));
  const STAGE_LINE = [
    "Nothing on course. We keep reading the official forecasts.",
    "The forecast path now reaches your house.",
    "Your house's own models run on the forecast storm.",
    "What the models show, beside the official word.",
    "We run the rain that actually fell, and compare.",
  ];
  const stageOf = (u: number) => (u < -720 ? 0 : u < -400 ? 1 : u < -150 ? 2 : u < 170 ? 3 : 4);
  return {
    still: 10.6,
    frame(f) {
      const { g, t, dt } = f;
      const lt = t % LOOP;
      const u = lerp(U0, U1, lt / LOOP);
      const c = at(u);
      // the storm deepens as it comes and weakens once past
      const grow = smooth(U0, -520, u) * (1 - 0.55 * smooth(200, U1, u));
      base.draw(g);
      // the river, then roads and towns
      g.strokeStyle = "rgba(110,170,196,.85)";
      g.lineWidth = 6;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(-10, riverY(-10));
      for (let x = -2; x <= W + 10; x += 8) g.lineTo(x, riverY(x));
      g.stroke();
      g.strokeStyle = "rgba(120,114,100,.45)";
      g.lineWidth = 1.4;
      for (const rd of roads) {
        g.beginPath();
        rd.forEach((p, k) => (k ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
        g.stroke();
      }
      g.fillStyle = "rgba(90,84,72,.5)";
      for (const tw of towns) for (let k = 0; k < 9; k++) g.fillRect(tw.x + ((k * 11) % 23) - 11, tw.y + ((k * 7) % 15) - 7, 5, 4);
      // radar reflectivity: the cells, with texture carried along with the storm
      let x0 = 1e9, x1 = -1e9;
      const pos = cells.map((cl) => {
        const age = ((t + cl.ph) % cl.life) / cl.life; // each cell is born, matures and rains out
        const a = cl.amp * grow * Math.sin(Math.PI * age) ** 1.4;
        const x = c.x + NRM.x * cl.a + DIR.x * (cl.b + age * 30), y = c.y + NRM.y * cl.a + DIR.y * (cl.b + age * 30);
        x0 = Math.min(x0, x - 3 * cl.sig);
        x1 = Math.max(x1, x + 3 * cl.sig);
        return { x, y, a, s2: 2 * cl.sig * cl.sig };
      });
      const i0 = clamp(Math.floor(x0 / CELL), 0, GW), i1 = clamp(Math.ceil(x1 / CELL), 0, GW);
      field.paint((i, j, k) => {
        if (i < i0 || i > i1) {
          Z[k] = 0;
          return [0, 0, 0, 0];
        }
        const x = i * CELL, y = j * CELL;
        let z = 0;
        for (const p of pos) {
          const d2 = (x - p.x) ** 2 + (y - p.y) ** 2;
          if (d2 < 9 * p.s2) z += p.a * Math.exp(-d2 / p.s2);
        }
        if (z < 0.05) {
          Z[k] = 0;
          return [0, 0, 0, 0];
        }
        const lx = x - c.x, ly = y - c.y;
        z *= 0.35 + 1.0 * fbm(lx / 30 + t * 0.15, ly / 30, 31, 3);
        Z[k] = z;
        const col = ramp(STOPS, clamp(z / 1.15));
        return [col[0], col[1], col[2], 255 * smooth(0.08, 0.3, z) * 0.82];
      });
      field.draw(g);
      const stage = stageOf(u);
      // the official forecast cone, ahead of the storm
      if (stage >= 1 && stage <= 3) {
        const L = 560, w0 = 50, w1 = 150;
        const p0 = c, p1 = { x: c.x + DIR.x * L, y: c.y + DIR.y * L };
        g.save();
        g.fillStyle = "rgba(20,20,20,.05)";
        g.strokeStyle = "rgba(20,20,20,.5)";
        g.lineWidth = 1.2;
        g.setLineDash([6, 6]);
        g.beginPath();
        g.moveTo(p0.x + NRM.x * w0, p0.y + NRM.y * w0);
        g.lineTo(p1.x + NRM.x * w1, p1.y + NRM.y * w1);
        g.lineTo(p1.x - NRM.x * w1, p1.y - NRM.y * w1);
        g.lineTo(p0.x - NRM.x * w0, p0.y - NRM.y * w0);
        g.closePath();
        g.fill();
        g.stroke();
        g.setLineDash([]);
        g.restore();
        const ly = clamp(p1.y - w1 * 0.55, 64, H - 80);
        label(f, "the official forecast path", Math.min(p1.x, W - 20), ly, { align: "right", minW: 640 });
      }
      // rain falling where the radar is heavy
      if (!f.still) {
        g.strokeStyle = "rgba(11,79,104,.5)";
        g.lineWidth = 1;
        g.beginPath();
        for (const d of drops) {
          d.y += d.v * dt;
          d.x += d.v * dt * 0.25;
          if (d.y > H || d.x > W) {
            d.x = x0 + r() * Math.max(1, x1 - x0);
            d.y = -10 + r() * H * 0.6;
          }
          const k = clamp(Math.floor(d.y / CELL), 0, GH - 1) * GW + clamp(Math.floor(d.x / CELL), 0, GW - 1);
          if (Z[k] < 0.45) continue;
          g.moveTo(d.x, d.y);
          g.lineTo(d.x - 3, d.y - 11);
        }
        g.stroke();
      }
      // the house
      const hk = Math.floor(HOUSE.y / CELL) * GW + Math.floor(HOUSE.x / CELL);
      const wet = smooth(0.3, 0.8, Z[hk]);
      g.save();
      g.translate(HOUSE.x, HOUSE.y);
      g.fillStyle = stage === 3 ? `rgba(${lerp(255, 224, wet) | 0},${lerp(255, 169, wet) | 0},${lerp(255, 59, wet) | 0},1)` : "#fff";
      g.strokeStyle = INK;
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(-11, 2);
      g.lineTo(0, -10);
      g.lineTo(11, 2);
      g.lineTo(8, 2);
      g.lineTo(8, 12);
      g.lineTo(-8, 12);
      g.lineTo(-8, 2);
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
      label(f, "your house", HOUSE.x + 22, HOUSE.y - 22, { to: { x: HOUSE.x + 8, y: HOUSE.y - 6 } });
      // Preparing and Storm here: the house's own models run on the forecast storm, lighter, middle and heavier
      if (stage === 2 || stage === 3) {
        const prog = stage === 3 ? 1 : smooth(-400, -170, u);
        const bx = HOUSE.x + 24, by = HOUSE.y + 22;
        const names = ["lighter", "middle", "heavier"];
        const show = f.cssW >= 420;
        if (show) {
          g.save();
          g.fillStyle = "rgba(255,255,255,.9)";
          g.strokeStyle = "rgba(20,20,20,.3)";
          g.lineWidth = 1 / f.s;
          const bw = 168, bh = 64;
          roundRect(g, bx, by, bw, bh, 6);
          g.fill();
          g.stroke();
          for (let q = 0; q < 3; q++) {
            const p = clamp(prog * 1.25 - q * 0.12);
            g.fillStyle = "rgba(20,20,20,.1)";
            g.fillRect(bx + 62, by + 12 + q * 17, 94, 8);
            g.fillStyle = q === 2 ? "#c8442c" : q === 1 ? "#0b6a88" : "#5aa3c0";
            g.fillRect(bx + 62, by + 12 + q * 17, 94 * p, 8);
          }
          g.restore();
          names.forEach((nm, q) => label(f, nm, bx + 8, by + 16 + q * 17, { minW: 420 }));
        }
      }
      // the five stages, lit as the storm comes
      const sw = (W - 24) / 5, sy = H - 40, sh = 28;
      for (let q = 0; q < 5; q++) {
        const x = 12 + q * sw;
        const on = q === stage;
        g.save();
        g.fillStyle = on ? STAGE_COL[q] : q < stage ? "rgba(255,255,255,.75)" : "rgba(255,255,255,.92)";
        g.strokeStyle = on ? STAGE_COL[q] : "rgba(20,20,20,.25)";
        g.lineWidth = 1.2;
        roundRect(g, x + 3, sy, sw - 6, sh, 7);
        g.fill();
        g.stroke();
        const px = f.cssW < 520 ? 10.5 : 12.5;
        g.font = `${on ? 700 : 600} ${px / f.s}px ${f.font}`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillStyle = on ? "#fff" : q < stage ? "rgba(20,20,20,.45)" : INK;
        g.fillText(STORM_AHEAD_STAGES[q], x + sw / 2, sy + sh / 2 + 0.5);
        g.restore();
      }
      const cover = f.still ? 0 : Math.max(1 - smooth(0, 0.7, lt), smooth(LOOP - 0.7, LOOP, lt));
      if (cover > 0) {
        g.fillStyle = `rgba(245,245,244,${cover})`;
        g.fillRect(0, 0, W, H);
      }
      chip(f, "A storm on course for one house, and what Storm Ahead does at each stage", "#0b6a88", false, "A storm on course for one house");
      if (grow > 0.3 && u < 300 && c.x > 200 && c.x < W - 40) label(f, "heaviest rain", c.x - 34, c.y - 78 < 70 ? c.y + 78 : c.y - 78, { align: "right", minW: 560, to: { x: c.x, y: c.y } });
      label(f, STAGE_LINE[stage], 12 / f.s + 2, 58 / f.s + 4, { minW: 520 });
    },
  };
}

const MAKERS: Record<SceneSlug, () => Scene> = {
  flood: floodScene,
  heat: heatScene,
  ground: groundScene,
  wind: windScene,
  wildfire: fireScene,
  hurricane: hurricaneScene,
  bristlecone: bristleScene,
  stormahead: stormAheadScene,
};

/* ---------------- the runner ---------------- */
export class ModelScene {
  private g: Ctx;
  private scene: Scene;
  private trails = new Trails();
  private raf = 0;
  private t: number;
  private last = 0;
  private cssW = W;
  private s = 1;
  private font: string;
  playing = false;

  constructor(private canvas: HTMLCanvasElement, slug: SceneSlug) {
    const g = canvas.getContext("2d");
    if (!g) throw new Error("no 2d context");
    this.g = g;
    this.scene = MAKERS[slug]();
    this.t = this.scene.still;
    this.font = getComputedStyle(canvas).fontFamily || "system-ui, sans-serif";
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const cssW = Math.max(200, rect.width || W);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.round(cssW * dpr), ph = Math.round((cssW * H) / W * dpr);
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
    this.cssW = cssW;
    this.s = cssW / W;
    this.trails.size(pw, ph, pw / W);
    if (!this.playing) this.still();
  }

  private draw(dt: number, still: boolean) {
    const g = this.g;
    g.setTransform(this.canvas.width / W, 0, 0, this.canvas.height / H, 0, 0);
    g.clearRect(0, 0, W, H);
    this.scene.frame({ g, t: this.t, dt, s: this.s, cssW: this.cssW, font: this.font, still }, this.trails);
  }

  still() {
    this.t = this.scene.still;
    this.draw(0, true);
  }

  play() {
    if (this.playing) return;
    this.playing = true;
    this.trails.clear();
    this.last = performance.now();
    const tick = (now: number) => {
      if (!this.playing) return;
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.t += dt;
      this.draw(dt, false);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  pause() {
    this.playing = false;
    cancelAnimationFrame(this.raf);
  }

  destroy() {
    this.pause();
  }
}
