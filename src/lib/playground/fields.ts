/**
 * Maps for the sample lot on /what-if (Kyle, 1 Dec 2026, 11:01 PM ET: "we
 * should see the flood map under a specific rainfall event ... then we would
 * place the pieces and it would emulate the change"). Each hazard gets a field
 * over the lot, drawn in the report's own colours, and every project placed on
 * the lot changes the field it feeds:
 *
 *  - Flood: a small 2D flood model of the made-up lot, run in the browser.
 *    Rain from NOAA Atlas 14 for Philadelphia falls on the lot, runs over the
 *    ground and soaks in; buildings block it, roofs drain to downspouts. It is
 *    the local inertial form of the shallow-water equations on 1 m cells, with
 *    Manning friction. It is written fresh here (the site repo is public and
 *    never carries FloodSim's code); the land-cover numbers are FloodSim's
 *    published defaults (FloodSim docs/METHODS.md §3.4, §3.5). Its tests
 *    (fields.test.ts) check mass balance, a lake at rest, and the depth of
 *    sheet flow on a plane against the closed-form kinematic-wave answer.
 *  - Heat: feels-like temperature (PET), from HeatSim's run on Sample A's
 *    Philadelphia block on the hottest day of July 2025 (public/example/
 *    sample-a/pet-*.png): the median PET of the ground in sun and of the
 *    ground in shade at 11 am, 3 pm and 7 pm. This lot's shade is traced from
 *    the sun at each hour past its buildings, trees and fences, and each cell
 *    takes the sun or the shade value. PET is not the air temperature.
 *  - Wind: the share of the open wind left at each spot, behind buildings,
 *    fences, hedges and trees, with the windbreak guides' shape: slowed most
 *    close behind, back to the open wind by 15 heights behind a solid barrier
 *    and 30 behind one about half open. Drawn with the report's wind classes.
 *
 * The lot, its ground and its house are made up. Nothing here is a reading of
 * a real place; a buyer's own house runs the full models.
 */

import { defaults, ready, type Item, type Plan, type Pt, type Sketch } from "./sketch";
import { buildingHeight, sun } from "./effects";

const v = (it: Item) => ({ ...defaults(it.kind), ...it.vals }) as Record<string, number & string>;
const items = (s: Sketch, kind: string) => s.items.filter((i) => ready(i) && i.kind === kind && i.pts.length > 0);
const G = 9.81;

// ---------------------------------------------------------------- geometry

export function inside(pts: Pt[], x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i],
      [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

export function toLine(pts: Pt[], x: number, y: number): number {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1],
      [bx, by] = pts[i];
    const L2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / L2));
    best = Math.min(best, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)));
  }
  return best;
}

const centre = (plan: Plan, k: number): Pt => [((k % plan.w) + 0.5) * plan.cell, (Math.floor(k / plan.w) + 0.5) * plan.cell];

const wallDist = new WeakMap<Plan, Float32Array>();
/** On a real patch: each cell's distance to the nearest building cell, out to 4 m (further: Infinity), worked out once. */
function wallField(plan: Plan): Float32Array {
  let f = wallDist.get(plan);
  if (f) return f;
  f = new Float32Array(plan.w * plan.h).fill(Infinity);
  const R = Math.ceil(4 / plan.cell);
  for (const k of plan.house) {
    const i = k % plan.w,
      j = Math.floor(k / plan.w);
    for (let dj = -R; dj <= R; dj++)
      for (let di = -R; di <= R; di++) {
        const ii = i + di,
          jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= plan.w || jj >= plan.h) continue;
        const d = Math.max(0, Math.hypot(di, dj) * plan.cell - plan.cell / 2);
        if (d < f[jj * plan.w + ii]) f[jj * plan.w + ii] = d;
      }
  }
  wallDist.set(plan, f);
  return f;
}

function distToHouse(plan: Plan, x: number, y: number): number {
  if (plan.z) {
    const i = Math.floor(x / plan.cell),
      j = Math.floor(y / plan.cell);
    return i < 0 || j < 0 || i >= plan.w || j >= plan.h ? Infinity : wallField(plan)[j * plan.w + i];
  }
  let best = Infinity;
  for (const k of plan.house) {
    const [cx, cy] = centre(plan, k);
    best = Math.min(best, Math.hypot(cx - x, cy - y) - plan.cell / 2);
  }
  return Math.max(0, best);
}

/**
 * Height of the ground (m) at a plan point after the sketch's earthwork:
 * the ground falling away from the walls over 10 ft (regrading), a swale's
 * channel (flat bottom, 3:1 sides, FloodSim's default), a rain garden's bowl.
 */
export function ground(plan: Plan, sk: Sketch): (x: number, y: number) => number {
  const ready3 = sk.items.filter((i) => ready(i));
  const grade = ready3.find((i) => i.kind === "regrade");
  const fall = grade ? (v(grade).fall as number) : 0;
  const swales = ready3.filter((i) => i.kind === "swale" && i.pts.length > 1);
  const gardens = ready3.filter((i) => i.kind === "rain_garden" && i.pts.length > 2);
  const berms = ready3.filter((i) => i.kind === "berm" && i.pts.length > 1);
  const lot = new Set(plan.lot);
  const R = 10 * 0.3048;
  return (x, y) => {
    let z = 0;
    const i = Math.floor(x / plan.cell),
      j = Math.floor(y / plan.cell);
    if (fall && lot.has(j * plan.w + i)) {
      const d = distToHouse(plan, x, y);
      if (d < R) z += fall * (1 - d / R);
    }
    for (const s of swales) {
      const q = v(s),
        dl = toLine(s.pts, x, y);
      const dip = dl <= q.bottomW / 2 ? q.depth : q.depth - (dl - q.bottomW / 2) / 3;
      if (dip > 0) z -= dip;
    }
    for (const g of gardens) if (inside(g.pts, x, y)) z -= v(g).ponding as number;
    // a low wall or berm: a ridge about a metre across, so it closes a 1 m grid whichever way it runs
    for (const b of berms) if (toLine(b.pts, x, y) <= 0.75 * plan.cell) z += v(b).height as number;
    return z;
  };
}

/** Cells whose centres fall inside a closed outline. */
function cellsIn(plan: Plan, pts: Pt[]): number[] {
  const out: number[] = [];
  for (let k = 0; k < plan.w * plan.h; k++) {
    const [x, y] = centre(plan, k);
    if (inside(pts, x, y)) out.push(k);
  }
  return out;
}

/** Cells a line passes within `half` metres of. */
function cellsAlong(plan: Plan, pts: Pt[], half = 0.5): number[] {
  const out: number[] = [];
  for (let k = 0; k < plan.w * plan.h; k++) {
    const [x, y] = centre(plan, k);
    if (toLine(pts, x, y) <= half) out.push(k);
  }
  return out;
}

// ---------------------------------------------------------------- the sample lot's ground

/**
 * The made-up ground of the sample lot (samplePlan: lot x 6-30 m, y 4-36 m,
 * house x 12-24, y 20-29, street from y 36). It has a common problem on
 * purpose: the back yard falls toward the house and to the west, the west side
 * yard carries that water to the front, and a dip by the front corner of the
 * house holds it against the wall until it spills toward the street. The east
 * side sits higher. The front yard falls 2% to the sidewalk, the curb drops
 * 4 in to the gutter, and the street runs downhill to the east.
 */
export function sampleBase(x: number, y: number): number {
  if (y >= 36) {
    if (y < 37) return 0.03 - 0.004 * x; // sidewalk
    const crown = Math.min(1, (y - 37) / 2.5);
    return -0.08 + 0.08 * crown - 0.006 * x; // gutter at the curb, crown mid-street, falling east
  }
  let z: number;
  if (y < 20) z = 0.3 + 0.01 * (20 - y) + 0.004 * (x - 12); // back yard: toward the house and west
  else if (y < 29) z = x >= 24 ? 0.36 - 0.008 * (y - 20) : 0.3 - 0.012 * (y - 20); // side yards: the east one higher
  else z = 0.192 - 0.02 * (y - 29); // front yard to the sidewalk
  // the dip by the front corner of the house
  const d = Math.hypot(x - 11.5, y - 30);
  if (d < 3.6) z -= 0.26 * (1 - (d / 3.6) ** 2);
  return z;
}

/**
 * Water coming down the sample's street from the rest of the block: the rain
 * on half an acre of street and roofs uphill, arriving in the gutter
 * at the west edge as it falls (made up, like the lot).
 */
export const SAMPLE_UPSTREAM = { cell: (plan: Plan) => 37 * plan.w, area: 2000 };

/** The sample's street and sidewalk cells: paved, nothing soaks in. */
export const sampleStreet = (plan: Plan, k: number) => Math.floor(k / plan.w) * plan.cell >= 36;

// ---------------------------------------------------------------- storms

/**
 * NOAA Atlas 14 Volume 2 (version 3), precipitation frequency estimates,
 * partial-duration series, median depths in mm for 5, 10, 15, 30 and 60 min,
 * at 39.910 N, 75.2415 W in Philadelphia (the PFDS table kept as FloodSim's
 * test fixture tests/fixtures/atlas14-eastwick-pds-metric.txt).
 */
export const STORMS = [
  { id: 10, name: "10-year storm", mm: [14, 22, 28, 40, 52] },
  { id: 100, name: "100-year storm", mm: [17, 27, 35, 53, 73] },
  { id: 500, name: "500-year storm", mm: [19, 30, 38, 61, 87] },
] as const;
export type StormId = (typeof STORMS)[number]["id"];
const DUR = [5, 10, 15, 30, 60];

export const stormInches = (id: StormId) => STORMS.find((s) => s.id === id)!.mm[4] / 25.4;

/**
 * The storm's rain in 5-minute blocks (mm each), by the alternating-block
 * method: depth for each duration read off the frequency table, the heaviest
 * block in the middle of the hour and the rest alternating either side.
 */
export function hyetograph(id: StormId): number[] {
  const mm = STORMS.find((s) => s.id === id)!.mm;
  const D = (t: number) => {
    if (t <= DUR[0]) return (mm[0] * t) / DUR[0];
    for (let i = 1; i < DUR.length; i++) if (t <= DUR[i]) return mm[i - 1] + ((mm[i] - mm[i - 1]) * (t - DUR[i - 1])) / (DUR[i] - DUR[i - 1]);
    return mm[mm.length - 1];
  };
  const inc: number[] = [];
  for (let b = 1; b <= 12; b++) inc.push(D(b * 5) - D((b - 1) * 5));
  inc.sort((a, b) => b - a);
  const out = new Array<number>(12).fill(0);
  let left = 5,
    right = 6;
  inc.forEach((d, i) => {
    if (i % 2 === 0) out[left--] = d;
    else out[right++] = d;
  });
  return out;
}

// ---------------------------------------------------------------- flood

/** Manning's n and infiltration, FloodSim's defaults (docs/METHODS.md §3.4, §3.5). */
export const FLOOD_LAND = {
  /** NLCD 21, developed open space: lawns and yards. */
  nLawn: 0.04,
  /** Streets, and here paving too. */
  nPaved: 0.016,
  /** "Urban land" with no soil group: 2 mm an hour. */
  soakLawn: 2 / 1000 / 3600,
  /** NLCD 24, developed high intensity: the real sample block. */
  nCity: 0.05,
  /** The same 2 mm an hour on the tenth of that class that is not sealed (FloodSim's impervious share, 0.90). */
  soakCity: (2 / 1000 / 3600) * 0.1,
};

/** Full-flow capacity of a 4 in perforated pipe at a 1% fall, Manning with n = 0.013 (FloodSim's pipe n). */
const PIPE_4IN = (() => {
  const D = 0.1016,
    A = (Math.PI * D * D) / 4;
  return (1 / 0.013) * A * (D / 4) ** (2 / 3) * Math.sqrt(0.01);
})();

export interface FloodGrid {
  w: number;
  h: number;
  dx: number;
  z: Float64Array;
  n: Float64Array;
  soak: Float64Array;
  blocked: Uint8Array;
}

export interface FloodResult {
  /** Highest water depth in each cell during the storm, m (0 where blocked). */
  peak: Float32Array;
  /** Seconds each cell had at least 5 cm of water. */
  wetSec: Float32Array;
  /** Deepest water against the house walls, m. */
  wall: number;
  /** Length of wall with at least 5 cm of water against it, m. */
  wallLen: number;
  /** Deepest water still against the walls when the run ends (half an hour after the rain), m. */
  wallEnd: number;
  /** Lot cells that had at least 5 cm of water, m². */
  wetArea: number;
  /** Water that ran off the lot, m³. */
  offLot: number;
  /** Water that fell (with roofs), soaked in, was held by projects, piped away, and left on the ground, m³. */
  books: { rain: number; soaked: number; held: number; piped: number; out: number; left: number };
}

interface Store {
  cells: number[];
  /** Volume left to fill, m³. */
  room: number;
  /** Most it can take each second, per m² of its cells (m/s), while it has room. */
  rate: number;
  /** Once full, what a pipe carries away, m³/s (0: none). */
  pipe: number;
}

/** One time step of the projects that hold water: each takes what it can from the water on its cells. Kept apart from the solver's loop on purpose, so the solver runs at full speed with or without projects. */
function fillStores(stores: Store[], h: Float64Array, dt: number, A: number, books: { held: number; piped: number }) {
  for (const st of stores) {
    let pipe = st.room <= 0 ? st.pipe * dt : 0;
    for (const k of st.cells) {
      if (h[k] <= 0) continue;
      if (st.room > 0) {
        const take = Math.min(h[k] * A, st.rate * dt * A, st.room);
        h[k] -= take / A;
        st.room -= take;
        books.held += take;
      } else if (pipe > 0) {
        const take = Math.min(h[k] * A, pipe);
        h[k] -= take / A;
        pipe -= take;
        books.piped += take;
      }
    }
  }
}

/** Run a storm over a plan with a sketch on it. Plain loops: about 20,000 steps on the sample's 1,440 cells. */
export function floodRun(
  plan: Plan,
  sk: Sketch,
  storm: StormId,
  base0?: (x: number, y: number) => number,
  paved0?: (plan: Plan, k: number) => boolean,
  opts: { drainMin?: number; upstream?: { cell: number; area: number } | null; roofToGround?: number } = {},
): FloodResult {
  // a real patch brings its own ground and streets; the made-up lot uses the made-up ground
  const real = plan.z;
  const streets = real ? new Set(plan.street ?? []) : null;
  const base = base0 ?? (real ? (x: number, y: number) => real[Math.min(plan.h - 1, Math.max(0, Math.floor(y / plan.cell))) * plan.w + Math.min(plan.w - 1, Math.max(0, Math.floor(x / plan.cell)))] : sampleBase);
  const paved = paved0 ?? (streets ? (_: Plan, k: number) => streets.has(k) : sampleStreet);
  const W = plan.w,
    H = plan.h,
    N = W * H,
    dx = plan.cell,
    A = dx * dx;
  const z = new Float64Array(N),
    n = new Float64Array(N),
    soak = new Float64Array(N),
    blocked = new Uint8Array(N),
    dug = new Float64Array(N);
  const g0 = ground(plan, sk);
  const pave = new Set([...(plan.paving ?? []), ...items(sk, "paving").flatMap((it) => cellsIn(plan, it.pts))]);
  const newBuildings = items(sk, "building").map((it) => cellsIn(plan, it.pts));
  for (const k of [...plan.house, ...(plan.context ?? []), ...newBuildings.flat()]) blocked[k] = 1;
  for (let k = 0; k < N; k++) {
    const [x, y] = centre(plan, k);
    z[k] = base(x, y) + g0(x, y);
    dug[k] = Math.max(0, -g0(x, y));
    const hard = pave.has(k) || paved(plan, k);
    n[k] = hard ? FLOOD_LAND.nPaved : real ? FLOOD_LAND.nCity : FLOOD_LAND.nLawn;
    soak[k] = hard ? 0 : real ? FLOOD_LAND.soakCity : FLOOD_LAND.soakLawn;
  }
  if (real && plan.tall) for (let k = 0; k < N; k++) if (plan.tall[k] > 0) blocked[k] = 1;

  // roofs: the house drains to four downspouts at its corners; a barrel under one catches what it holds
  const hi0 = Math.min(...plan.house.map((k) => k % W)),
    hi1 = Math.max(...plan.house.map((k) => k % W)),
    hj0 = Math.min(...plan.house.map((k) => Math.floor(k / W))),
    hj1 = Math.max(...plan.house.map((k) => Math.floor(k / W)));
  const spouts = plan.house.length && !real
    ? [
        [hi0 - 1, hj0],
        [hi1 + 1, hj0],
        [hi0 - 1, hj1],
        [hi1 + 1, hj1],
      ].map(([i, j]) => j * W + i)
    : [];
  const barrelRoom = spouts.map(() => 0);
  for (const b of spouts.length ? items(sk, "rain_barrel") : []) {
    const [x, y] = b.pts[0];
    let best = 0;
    spouts.forEach((s, q) => {
      const [sx, sy] = centre(plan, s);
      const [bx, by] = centre(plan, spouts[best]);
      if (Math.hypot(sx - x, sy - y) < Math.hypot(bx - x, by - y)) best = q;
    });
    barrelRoom[best] += v(b).gallons; // stored in m³
  }
  // a new building's roof spills onto the ground around it; on a real patch so does every mapped roof,
  // each connected group of building cells onto the open cells along its walls (FloodSim's roof routing)
  const mapped: number[][] = [];
  if (real) {
    const fresh = new Set(newBuildings.flat());
    const seen = new Uint8Array(N);
    for (let k0 = 0; k0 < N; k0++) {
      if (!blocked[k0] || seen[k0] || fresh.has(k0)) continue;
      const blob = [k0];
      seen[k0] = 1;
      for (let q = 0; q < blob.length; q++) {
        const k = blob[q];
        for (const d of [-1, 1, -W, W]) {
          const m = k + d;
          if (m < 0 || m >= N || seen[m] || !blocked[m] || fresh.has(m) || Math.abs((m % W) - (k % W)) > 1) continue;
          seen[m] = 1;
          blob.push(m);
        }
      }
      mapped.push(blob);
    }
  }
  const roofShare = opts.roofToGround ?? plan.roofToGround ?? 1;
  const drips = [...mapped.map((c) => ({ c, f: roofShare })), ...newBuildings.map((c) => ({ c, f: 1 }))].map(({ c: cells, f }) => {
    const set = new Set(cells);
    const ring = new Set<number>();
    for (const k of cells)
      for (const d of [-1, 1, -W, W]) {
        const q = k + d;
        if (q >= 0 && q < N && !set.has(q) && !blocked[q] && Math.abs((q % W) - (k % W)) <= 1) ring.add(q);
      }
    return { roof: cells.length * A * f, lost: cells.length * A * (1 - f), ring: [...ring] };
  });

  // projects that hold water: rain gardens (soil mix), French drains (stone, and a pipe if it has one)
  const stores: Store[] = [];
  for (const it of items(sk, "rain_garden")) {
    if (it.pts.length < 3) continue;
    const q = v(it),
      cells = cellsIn(plan, it.pts).filter((k) => !blocked[k]);
    if (!cells.length) continue;
    stores.push({ cells, room: cells.length * A * q.media * q.porosity, rate: q.mediaRate / 1000 / 3600, pipe: 0 });
  }
  for (const it of items(sk, "french_drain")) {
    if (it.pts.length < 2) continue;
    const q = v(it),
      cells = cellsAlong(plan, it.pts).filter((k) => !blocked[k]);
    if (!cells.length) continue;
    let L = 0;
    for (let i = 1; i < it.pts.length; i++) L += Math.hypot(it.pts[i][0] - it.pts[i - 1][0], it.pts[i][1] - it.pts[i - 1][1]);
    // clean stone takes water as fast as it arrives: limited here only by the water on the cell
    stores.push({ cells, room: L * q.width * q.depth * q.porosity, rate: Infinity, pipe: q.outlet === "none" ? 0 : PIPE_4IN });
  }

  const h = new Float64Array(N),
    peak = new Float32Array(N),
    wetSec = new Float32Array(N),
    qx = new Float64Array((W + 1) * H),
    qy = new Float64Array(W * (H + 1)),
    outF = new Float64Array(N),
    lim = new Float64Array(N);
  const lot = new Uint8Array(N);
  for (const k of plan.lot) lot[k] = 1;
  const rainBlocks = hyetograph(storm);
  const up = opts.upstream === undefined ? (base === sampleBase ? { cell: SAMPLE_UPSTREAM.cell(plan), area: SAMPLE_UPSTREAM.area } : null) : opts.upstream;
  const T = 3600 + 60 * (opts.drainMin ?? 30);
  const books = { rain: 0, soaked: 0, held: 0, piped: 0, out: 0, left: 0 };
  let offLot = 0;
  const open = [];
  for (let k = 0; k < N; k++) if (!blocked[k]) open.push(k);
  const houseArea = real ? 0 : plan.house.length * A;

  // the time step, shared with the two functions below (made once, not once a step, so they stay fast)
  let dt = 0;
  // momentum on each face, then a limiter so no cell gives more than it has
  const face = (a: number, b: number, q: number) => {
    if (blocked[a] || blocked[b]) return 0;
    const ea = z[a] + h[a],
      eb = z[b] + h[b];
    const hf = Math.max(ea, eb) - Math.max(z[a], z[b]);
    if (hf <= 1e-5) return 0;
    const S = (eb - ea) / dx;
    const nf = 0.5 * (n[a] + n[b]);
    let qn = (q - G * hf * dt * S) / (1 + (G * dt * nf * nf * Math.abs(q)) / (hf * hf * Math.cbrt(hf)));
    const cap = hf * Math.sqrt(G * hf);
    if (qn > cap) qn = cap;
    if (qn < -cap) qn = -cap;
    // still water: a flow this small is none (and keeps the arithmetic out of denormal numbers)
    if (qn < 1e-12 && qn > -1e-12) return 0;
    return qn;
  };
  const edge = (c: number, inner: number) => {
    // free outfall at the model's edge: Manning flow down the slope there, if it slopes outward
    if (blocked[c] || h[c] <= 1e-5) return 0;
    let S = inner >= 0 && !blocked[inner] ? (z[inner] - z[c]) / dx : 0;
    // a real patch is cut out of a bigger place: water at its edge keeps going at the slope of its own surface
    if (real) S = Math.max(S, inner >= 0 && !blocked[inner] ? (z[inner] + h[inner] - z[c] - h[c]) / dx : 0, 0.002);
    if (S <= 0) return 0;
    return (h[c] * Math.cbrt(h[c] * h[c]) * Math.sqrt(S)) / n[c];
  };

  let t = 0;
  while (t < T - 1e-9) {
    let hmax = 0;
    for (const k of open) if (h[k] > hmax) hmax = h[k];
    dt = Math.min(2, (0.7 * dx) / Math.sqrt(G * Math.max(hmax, 0.005)), T - t);
    const blk = Math.floor(t / 300);
    // never step across a rain block's edge
    if (blk < 12) dt = Math.min(dt, (blk + 1) * 300 - t);
    const r = blk < 12 ? rainBlocks[blk] / 1000 / 300 : 0; // m/s

    for (let j = 0; j < H; j++) {
      const row = j * (W + 1);
      qx[row] = -edge(j * W, j * W + 1);
      qx[row + W] = edge(j * W + W - 1, j * W + W - 2);
      for (let i = 1; i < W; i++) qx[row + i] = face(j * W + i - 1, j * W + i, qx[row + i]);
    }
    for (let i = 0; i < W; i++) {
      qy[i] = -edge(i, W + i);
      qy[H * W + i] = edge((H - 1) * W + i, (H - 2) * W + i);
      for (let j = 1; j < H; j++) qy[j * W + i] = face((j - 1) * W + i, j * W + i, qy[j * W + i]);
    }
    outF.fill(0);
    for (let j = 0; j < H; j++)
      for (let i = 0; i <= W; i++) {
        const q = qx[j * (W + 1) + i];
        if (q > 0 && i > 0) outF[j * W + i - 1] += q;
        else if (q < 0 && i < W) outF[j * W + i] -= q;
      }
    for (let j = 0; j <= H; j++)
      for (let i = 0; i < W; i++) {
        const q = qy[j * W + i];
        if (q > 0 && j > 0) outF[(j - 1) * W + i] += q;
        else if (q < 0 && j < H) outF[j * W + i] -= q;
      }
    for (let k = 0; k < N; k++) {
      const o = (outF[k] * dt) / dx;
      lim[k] = o > h[k] && o > 0 ? h[k] / o : 1;
    }
    for (let j = 0; j < H; j++)
      for (let i = 0; i <= W; i++) {
        const f = j * (W + 1) + i,
          q = qx[f];
        if (q > 0 && i > 0) qx[f] *= lim[j * W + i - 1];
        else if (q < 0 && i < W) qx[f] *= lim[j * W + i];
      }
    for (let j = 0; j <= H; j++)
      for (let i = 0; i < W; i++) {
        const f = j * W + i,
          q = qy[f];
        if (q > 0 && j > 0) qy[f] *= lim[(j - 1) * W + i];
        else if (q < 0 && j < H) qy[f] *= lim[j * W + i];
      }
    // water in and out of each cell, and what crosses the lot line and the model's edge
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const k = j * W + i;
        if (blocked[k]) continue;
        const net = qx[j * (W + 1) + i] - qx[j * (W + 1) + i + 1] + qy[j * W + i] - qy[(j + 1) * W + i];
        h[k] += (net * dt) / dx;
        if (h[k] < 0) h[k] = 0;
      }
    for (let j = 0; j < H; j++) {
      books.out += (qx[j * (W + 1) + W] - qx[j * (W + 1)]) * dt * dx;
      for (let i = 1; i < W; i++) {
        const a = j * W + i - 1,
          b = j * W + i;
        if (lot[a] !== lot[b]) offLot += (lot[a] ? 1 : -1) * qx[j * (W + 1) + i] * dt * dx;
      }
    }
    for (let i = 0; i < W; i++) {
      books.out += (qy[H * W + i] - qy[i]) * dt * dx;
      for (let j = 1; j < H; j++) {
        const a = (j - 1) * W + i,
          b = j * W + i;
        if (lot[a] !== lot[b]) offLot += (lot[a] ? 1 : -1) * qy[j * W + i] * dt * dx;
      }
    }
    // rain on the ground, and the roofs' rain at the downspouts and around new buildings
    if (r > 0) {
      for (const k of open) h[k] += r * dt;
      books.rain += r * dt * open.length * A;
      const perSpout = (r * dt * houseArea) / Math.max(1, spouts.length);
      books.rain += perSpout * spouts.length;
      spouts.forEach((s, q) => {
        const caught = Math.min(perSpout, barrelRoom[q]);
        barrelRoom[q] -= caught;
        books.held += caught;
        if (s >= 0 && s < N && !blocked[s]) h[s] += (perSpout - caught) / A;
        else books.out += perSpout - caught;
      });
      if (up && !blocked[up.cell]) {
        const vol = r * dt * up.area;
        books.rain += vol;
        h[up.cell] += vol / A;
      }
      for (const d of drips) {
        const vol = r * dt * d.roof;
        books.rain += vol + r * dt * d.lost;
        books.out += r * dt * d.lost; // roof rain that goes to the sewer by downspout
        if (d.ring.length) for (const k of d.ring) h[k] += vol / d.ring.length / A;
        else books.out += vol;
      }
    }
    // soaking in, and the projects' stores
    for (const k of open) {
      const s = Math.min(h[k], soak[k] * dt);
      h[k] -= s;
      books.soaked += s * A;
    }
    if (stores.length) fillStores(stores, h, dt, A, books);
    for (const k of open) {
      // a film thinner than a millionth of a millimetre is dry (and keeps the arithmetic out of denormal numbers)
      if (h[k] < 1e-9) h[k] = 0;
      if (h[k] > peak[k]) peak[k] = h[k];
      if (h[k] >= 0.05) wetSec[k] += dt;
    }
    t += dt;
  }
  for (const k of open) books.left += h[k] * A;

  // the deepest water against the house's walls
  const house = new Set(plan.house);
  let wall = 0,
    wallEnd = 0;
  const against = new Set<number>();
  for (const k of plan.house)
    for (const d of [-1, 1, -W, W]) {
      const q = k + d;
      if (q >= 0 && q < N && !house.has(q) && !blocked[q] && (!real || lot[q])) {
        // where a project dug the ground down, count the water above the ground as it was: that is what reaches the wall
        const p = Math.max(0, peak[q] - dug[q]),
          e = Math.max(0, h[q] - dug[q]);
        wall = Math.max(wall, p);
        wallEnd = Math.max(wallEnd, e);
        if (p >= 0.05) against.add(q);
      }
    }
  let wet = 0;
  for (const k of plan.lot) if (!blocked[k] && peak[k] >= 0.05) wet += A;
  return { peak, wetSec, wall, wallLen: against.size * dx, wallEnd, wetArea: wet, offLot: Math.max(0, offLot), books };
}

/** The report's flood classes: under 5 cm is not drawn. */
export const FLOOD_CLASSES = {
  edges: [0.05, 0.1, 0.15, 0.3, 0.5],
  colours: ["#d3e8ef", "#9ccbdc", "#55a3bf", "#16779a", "#0a4a61"],
  labels: ["2–4 in", "4–6 in", "6–12 in", "12–20 in", "over 20 in"],
};

export function floodColour(d: number): string | null {
  const e = FLOOD_CLASSES.edges;
  if (d < e[0]) return null;
  let c = 0;
  while (c + 1 < e.length && d >= e[c + 1]) c++;
  return FLOOD_CLASSES.colours[c];
}

/** Wetter or drier than the yard as it is, by at least 1 cm. */
export const CHANGE = { wetter: "#c4462b", drier: "#2f8a5a" };

// ---------------------------------------------------------------- heat

/**
 * Median PET (°C) of open ground in sun and in shade on Sample A's block, from
 * HeatSim's run for the hottest day of July 2025 (public/example/sample-a,
 * pet-0..2 for 11:00, 15:00 and 19:00). Shade there was mostly building shade.
 */
export const PET = {
  11: { sun: 48, shade: 38 },
  15: { sun: 52, shade: 41 },
  19: { sun: 44, shade: 37 },
} as const;
export type PetHour = keyof typeof PET;
export const PET_HOURS: PetHour[] = [11, 15, 19];

/** The report's PET classes (°C). */
export const HEAT_CLASSES = {
  edges: [35, 41, 47, 53],
  colours: ["#f8e7ad", "#f0b632", "#e76c25", "#d4402f", "#8c1c2e"],
  labels: ["under 95 °F", "95–106 °F", "106–117 °F", "117–127 °F", "over 127 °F"],
};

export function heatColour(p: number): string {
  const e = HEAT_CLASSES.edges;
  let c = 0;
  while (c < e.length && p >= e[c]) c++;
  return HEAT_CLASSES.colours[c];
}

interface Solid {
  /** Top of the solid over each cell (m), 0 where open. */
  top: Float64Array;
  /** How much of the wind it stops, 0..1, over each cell. */
  dense: Float64Array;
  crowns: { c: Pt; z: number; r: number; dense: number; H: number }[];
  /** Flat covers (shade sails, pergolas): an outline at a height. */
  covers: { pts: Pt[]; z: number }[];
}

function solids(plan: Plan, sk: Sketch, opts: { projectsOnly?: boolean } = {}): Solid {
  const N = plan.w * plan.h;
  const top = new Float64Array(N),
    dense = new Float64Array(N);
  const put = (k: number, H: number, d: number) => {
    if (H > top[k]) top[k] = H;
    if (d > dense[k]) dense[k] = d;
  };
  if (!opts.projectsOnly) {
    if (plan.tall) plan.tall.forEach((t, k) => t > 0 && put(k, t, 1));
    else for (const k of plan.house) put(k, plan.roofH ?? 7, 1);
    for (const k of plan.context ?? []) put(k, 7, 1);
  }
  for (const it of items(sk, "building")) for (const k of cellsIn(plan, it.pts)) put(k, buildingHeight(it), 1);
  for (const it of items(sk, "windbreak")) {
    if (it.pts.length < 2) continue;
    const q = v(it);
    for (const k of cellsAlong(plan, it.pts, 0.5)) put(k, q.height, q.type === "hedge" ? 0.5 : 0.95);
  }
  const crowns = items(sk, "shade_tree").map((it) => {
    const q = v(it),
      r = q.spread / 2;
    return { c: it.pts[0], z: Math.max(r, q.height - r), r, dense: q.leaves === "evergreen" ? 0.6 : 0.5, H: q.height };
  });
  const covers = items(sk, "shade_sail")
    .filter((it) => it.pts.length > 2)
    .map((it) => ({ pts: it.pts, z: v(it).height as number }));
  return { top, dense, crowns, covers };
}

/** Which cells are in shade at a solar hour in mid-July, seen 1.1 m above the ground (where PET is reckoned). */
export function shadeAt(plan: Plan, sk: Sketch, hour: number): Uint8Array {
  const N = plan.w * plan.h;
  const out = new Uint8Array(N);
  const s = sun(plan.lat ?? 40, hour);
  if (s.el <= 0) return out.fill(1);
  const { top, crowns, covers } = solids(plan, sk);
  const a = (s.az * Math.PI) / 180,
    rise = Math.tan((s.el * Math.PI) / 180);
  const ux = Math.sin(a),
    uy = -Math.cos(a);
  for (let k = 0; k < N; k++) {
    if (top[k] > 0 && top[k] >= 3) continue; // under a roof
    const [x0, y0] = centre(plan, k);
    // a flat cover shades a spot when the sun's ray crosses it at its height
    if (covers.some((c) => inside(c.pts, x0 + (ux * (c.z - 1.1)) / rise, y0 + (uy * (c.z - 1.1)) / rise))) {
      out[k] = 1;
      continue;
    }
    for (let d = 0.5; d < 80; d += 0.5) {
      const x = x0 + ux * d,
        y = y0 + uy * d,
        zr = 1.1 + rise * d;
      const i = Math.floor(x / plan.cell),
        j = Math.floor(y / plan.cell);
      if (i < 0 || j < 0 || i >= plan.w || j >= plan.h) break;
      if (top[j * plan.w + i] > zr) {
        out[k] = 1;
        break;
      }
      if (crowns.some((c) => (x - c.c[0]) ** 2 + (y - c.c[1]) ** 2 + (zr - c.z) ** 2 <= c.r * c.r)) {
        out[k] = 1;
        break;
      }
      if (zr > 30) break;
    }
  }
  return out;
}

/** PET over the lot at an hour: shade or sun value per cell, NaN under a roof. */
export function petField(plan: Plan, sk: Sketch, hour: PetHour): Float32Array {
  const shade = shadeAt(plan, sk, hour);
  const { top } = solids(plan, sk);
  const out = new Float32Array(plan.w * plan.h);
  const full = plan.full?.pet[PET_HOURS.indexOf(hour)];
  if (full) {
    // a real patch: HeatSim's own map, and where a project puts new shade the spot takes the shade value
    // (or keeps HeatSim's, if that is already cooler)
    const before = sk.items.length ? shadeAt(plan, { ...sk, items: [] }, hour) : shade;
    for (let k = 0; k < out.length; k++)
      out[k] = top[k] >= 3 || full[k] === 255 ? NaN : shade[k] && !before[k] ? Math.min(full[k], PET[hour].shade) : full[k];
    return out;
  }
  for (let k = 0; k < out.length; k++) out[k] = top[k] >= 3 ? NaN : shade[k] ? PET[hour].shade : PET[hour].sun;
  return out;
}

// ---------------------------------------------------------------- wind

/** The middle of each wind class, for a cell known only by its class. */
const WIND_MID = [0.15, 0.4, 0.6, 0.8, 0.95];

/** The report's wind classes: share of the open wind. */
export const WIND_CLASSES = {
  edges: [0.3, 0.5, 0.7, 0.9],
  colours: ["#e9eef2", "#b9cfe0", "#7fa8cc", "#4c7bb0", "#24467f"],
  labels: ["under 30%", "30–50%", "50–70%", "70–90%", "over 90%"],
};

export function windColour(r: number): string {
  const e = WIND_CLASSES.edges;
  let c = 0;
  while (c < e.length && r >= e[c]) c++;
  return WIND_CLASSES.colours[c];
}

/**
 * Wind left behind a barrier, as a share of the open wind, at d heights
 * downwind. Solid (dense > 0.8): calmest close behind, eddies, back by 15
 * heights. About half open: a longer, gentler shelter, back by 30 heights.
 */
export function shelterCurve(dH: number, dense: number): number {
  if (dH < 0) return 1;
  const pts: [number, number][] =
    dense > 0.8
      ? [
          [0, 0.15],
          [2, 0.15],
          [8, 0.6],
          [15, 1],
        ]
      : [
          [0, 1 - 0.75 * dense],
          [5, 1 - 0.75 * dense],
          [10, 1 - 0.5 * dense],
          [20, 1 - 0.2 * dense],
          [30, 1],
        ];
  for (let i = 1; i < pts.length; i++)
    if (dH <= pts[i][0]) return pts[i - 1][1] + ((pts[i][1] - pts[i - 1][1]) * (dH - pts[i - 1][0])) / (pts[i][0] - pts[i - 1][0]);
  return 1;
}

/** Share of the open wind at each cell, for a wind from `from` degrees; NaN inside buildings. */
export function windField(plan: Plan, sk: Sketch, from: number): Float32Array {
  const N = plan.w * plan.h;
  const full = plan.full?.wind;
  // a real patch: WindSim's own map (the middle of each cell's class), times the shelter of the projects alone
  const { top, dense, crowns } = solids(plan, sk, { projectsOnly: !!full });
  const mapped = full && plan.tall ? plan.tall : null;
  if (full) from = plan.full!.windFrom;
  const a = (from * Math.PI) / 180;
  // toward where the wind comes from, on the plan (y is south)
  const ux = Math.sin(a),
    uy = -Math.cos(a);
  const raw = new Float32Array(N);
  for (let k = 0; k < N; k++) {
    if ((top[k] >= 3 && dense[k] >= 1) || (mapped && mapped[k] > 0) || (full && full[k] === 255)) {
      raw[k] = NaN;
      continue;
    }
    const [x0, y0] = centre(plan, k);
    let r = 1;
    for (let d = 0.5; d < 120; d += 0.5) {
      const x = x0 + ux * d,
        y = y0 + uy * d;
      const i = Math.floor(x / plan.cell),
        j = Math.floor(y / plan.cell);
      if (i >= 0 && j >= 0 && i < plan.w && j < plan.h) {
        const q = j * plan.w + i;
        if (top[q] > 0) r = Math.min(r, shelterCurve(d / top[q], dense[q]));
        // a mapped building upwind: what lies beyond it is already in WindSim's map
        if (mapped && mapped[q] > 0) break;
      }
      for (const c of crowns) if (Math.hypot(x - c.c[0], y - c.c[1]) <= c.r) r = Math.min(r, shelterCurve(d / c.H, c.dense));
      if (x < -60 || y < -60 || x > plan.w * plan.cell + 60 || y > plan.h * plan.cell + 60) break;
    }
    raw[k] = full ? r * WIND_MID[full[k]] : r;
  }
  if (full) return raw;
  // soften the wake's edges: wind mixes in from the sides
  const out = new Float32Array(N);
  for (let k = 0; k < N; k++) {
    if (Number.isNaN(raw[k])) {
      out[k] = NaN;
      continue;
    }
    const i = k % plan.w,
      j = Math.floor(k / plan.w);
    let s = 0,
      m = 0;
    for (let dj = -1; dj <= 1; dj++)
      for (let di = -1; di <= 1; di++) {
        const ii = i + di,
          jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= plan.w || jj >= plan.h) continue;
        const q = raw[jj * plan.w + ii];
        if (Number.isNaN(q)) continue;
        s += q;
        m++;
      }
    out[k] = s / m;
  }
  return out;
}

/** Mean of a field over the cells next to the house's walls. */
export function atWalls(plan: Plan, f: Float32Array): number {
  const house = new Set(plan.house);
  let s = 0,
    m = 0;
  for (const k of plan.house)
    for (const d of [-1, 1, -plan.w, plan.w]) {
      const q = k + d;
      if (q < 0 || q >= f.length || house.has(q) || Number.isNaN(f[q])) continue;
      s += f[q];
      m++;
    }
  return m ? s / m : NaN;
}
