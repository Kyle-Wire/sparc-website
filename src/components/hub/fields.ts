import { SX, SZ, WILD_X, ST, type House, type Tree, clamp, fbm, hash2, lerp, smooth } from "@/components/stormahead/town3d";

/**
 * What each Field Station sample paints on the block, drawn the way our engines' outputs look (Kyle, 9 Dec 2026,
 * round 5: "what our model outputs will actually look like"). Illustrations on a made-up block, not model runs:
 *
 * - fire: an ignition on the hillside and a spread map like FireSim's (arrival time, hours after ignition, in
 *   FireSim's inferno colors, scripts/run_fire.py), the front running with the wind, embers spotting into the yards,
 *   reaching the house's 30 ft zone. The spread is a shortest-time march over the drape cells with fuel and wind
 *   factors: a picture of the output, not FireSim.
 * - wind: gust speed at head height in the Field Kit report's wind blues (public/example/sample-a/scene.json), with
 *   the wake behind houses and streamlines bending around them, ramping to hurricane force.
 * - heat: PET in the report's five classes and colors (scene.json legends.heat), with sun and building/tree shade.
 * - cold: the NWS wind chill from the stage's air temperature and the local wind, with snow settling in the lee.
 * - ground: radar-pixel ground movement in the Field Kit's five classes (BlockViewer GROUND_KEY), updated pass by pass.
 */

export type Mode = "wind" | "fire" | "heat" | "cold" | "ground";
export type Cells = { kind: Uint8Array; tree: Float32Array; house: Uint8Array; leeS: Float32Array };

/** Legend colors, in legend order, low to high (fire: hours after ignition). */
export const SCALES: Record<Mode, string[]> = {
  wind: ["#e9eef2", "#b9cfe0", "#7fa8cc", "#4c7bb0", "#24467f"],
  heat: ["#f8e7ad", "#f0b632", "#e76c25", "#d4402f", "#8c1c2e"],
  cold: ["#2166ac", "#4393c3", "#92c5de", "#d1e5f0", "#f7f7f7"],
  ground: ["#a8322a", "#e0926b", "#7fb39a", "#7fa8cc", "#24467f"],
  fire: ["#420a68", "#932667", "#dd513a", "#f37819", "#fca50a", "#f6d746"],
};

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const PAL: Record<Mode, RGB[]> = {
  wind: SCALES.wind.map(hex),
  heat: SCALES.heat.map(hex),
  cold: SCALES.cold.map(hex),
  ground: SCALES.ground.map(hex),
  fire: SCALES.fire.map(hex),
};
const cls = (v: number, edges: number[]) => {
  let c = 0;
  while (c < edges.length && v >= edges[c]) c++;
  return c;
};

/** How far into the move toward the next stage (round 6, Kyle: "gradual change", not cuts): it starts a third of the
 *  way into each stage and eases all the way to the next. The last stage holds; the loop fades out and back in. */
export const blend = (f: number) => {
  const x = f * 5, s = Math.min(4, Math.floor(x)), g = x - s;
  return { s, w: s < 4 ? smooth(0.3, 1, g) : 0 };
};
export const stageVal = (vals: number[], f: number) => {
  const { s, w } = blend(f);
  return lerp(vals[s], vals[Math.min(4, s + 1)], w);
};

// the wind and the fire's wind: from the west-southwest toward the east-north-east; the cold wind from the north-west
export const WD = { x: Math.cos(-0.32), z: Math.sin(-0.32) };
export const CD = { x: Math.cos(0.6), z: Math.sin(0.6) };

/** Binary-heap shortest-time march (Dijkstra) over the grid, 16 directions. */
function march(RW: number, RH: number, dx: number, dz: number, rate: Float32Array, seeds: [number, number][], wind: { x: number; z: number }) {
  const T = new Float32Array(RW * RH).fill(Infinity);
  const heap: number[] = [], key: number[] = [];
  const push = (k: number, t: number) => {
    heap.push(k);
    key.push(t);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (key[p] <= key[i]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      [key[p], key[i]] = [key[i], key[p]];
      i = p;
    }
  };
  const pop = () => {
    const k = heap[0], t = key[0];
    const lk = heap.pop()!, lt = key.pop()!;
    if (heap.length) {
      heap[0] = lk;
      key[0] = lt;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < heap.length && key[l] < key[m]) m = l;
        if (r < heap.length && key[r] < key[m]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        [key[m], key[i]] = [key[i], key[m]];
        i = m;
      }
    }
    return [k, t];
  };
  for (const [k, t] of seeds)
    if (t < T[k]) {
      T[k] = t;
      push(k, t);
    }
  const nb: [number, number, number, number][] = [];
  for (let a = -2; a <= 2; a++)
    for (let b = -2; b <= 2; b++) {
      const g = (p: number, q: number): number => (q ? g(q, p % q) : p);
      if ((!a && !b) || g(Math.abs(a), Math.abs(b)) !== 1) continue;
      const len = Math.hypot(a * dx, b * dz), ux = (a * dx) / len, uz = (b * dz) / len;
      const al = ux * wind.x + uz * wind.z;
      nb.push([a, b, len, 1 + 2.4 * Math.max(0, al) ** 1.5 - 0.55 * Math.max(0, -al)]);
    }
  while (heap.length) {
    const [k, t] = pop();
    if (t > T[k]) continue;
    const i = k % RW, j = (k / RW) | 0;
    for (const [a, b, len, w] of nb) {
      const ii = i + a, jj = j + b;
      if (ii < 0 || jj < 0 || ii >= RW || jj >= RH) continue;
      const kk = jj * RW + ii;
      const r = 0.5 * (rate[k] + rate[kk]) * w;
      if (r <= 1e-4) continue;
      const nt = t + len / r;
      if (nt < T[kk]) {
        T[kk] = nt;
        push(kk, nt);
      }
    }
  }
  return T;
}

export type Field = {
  /** Paint the drape for loop phase f (0-1 over the five stages), loop time t, step dt. */
  paint: (d: Uint8ClampedArray, f: number, t: number, dt: number) => void;
  /** Wind and fire: the flow at a point (unit-ish vector times share of the open wind). */
  flow?: (x: number, z: number) => { x: number; z: number; s: number };
  /** Fire: cells on the burning front right now (for embers), and the ignition point. */
  front?: number[];
  ignition?: { x: number; z: number };
  /** Heat: the sun for each stage, for the light. */
  sun?: { az: number; el: number }[];
  /** Wind: gust in mph at loop phase f. */
  gust?: (f: number) => number;
};

export function makeField(mode: Mode, C: Cells, houses: House[], trees: Tree[], mine: House, RW: number, RH: number): Field {
  const dx = SX / RW, dz = SZ / RH;
  const X = (i: number) => -SX / 2 + (i + 0.5) * dx, Z = (j: number) => -SZ / 2 + (j + 0.5) * dz;
  const cellOf = (x: number, z: number) => clamp(Math.floor((z + SZ / 2) / dz), 0, RH - 1) * RW + clamp(Math.floor((x + SX / 2) / dx), 0, RW - 1);
  const N = RW * RH;
  const set = (d: Uint8ClampedArray, k: number, c: RGB, a: number) => {
    const o = k * 4;
    d[o] = c[0];
    d[o + 1] = c[1];
    d[o + 2] = c[2];
    d[o + 3] = 255 * a;
  };
  const mix = (a: RGB, b: RGB, w: number): RGB => [lerp(a[0], b[0], w), lerp(a[1], b[1], w), lerp(a[2], b[2], w)];

  // the wake behind houses for a wind direction: march downwind from every house cell, fading over ~20 m
  const wakeFor = (dir: { x: number; z: number }) => {
    const w = new Float32Array(N);
    for (let k = 0; k < N; k++) {
      if (!C.house[k]) continue;
      const x0 = X(k % RW), z0 = Z((k / RW) | 0);
      for (let s = 1; s <= 20; s++) {
        const kk = cellOf(x0 + dir.x * s * 1.2, z0 + dir.z * s * 1.2);
        if (C.house[kk]) continue;
        w[kk] = Math.max(w[kk], 1 - s / 21);
      }
    }
    return w;
  };
  // distance (m) to the nearest house cell, and its gradient, for streamlines bending round the houses
  const houseDist = () => {
    const D = new Float32Array(N).fill(1e9);
    const q: number[] = [];
    for (let k = 0; k < N; k++)
      if (C.house[k]) {
        D[k] = 0;
        q.push(k);
      }
    for (let h = 0; h < q.length; h++) {
      const k = q[h], i = k % RW, j = (k / RW) | 0;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ii = i + a, jj = j + b;
        if (ii < 0 || jj < 0 || ii >= RW || jj >= RH) continue;
        const kk = jj * RW + ii;
        if (D[kk] > D[k] + dx) {
          D[kk] = D[k] + dx;
          q.push(kk);
        }
      }
    }
    return D;
  };

  if (mode === "wind") {
    const wake = wakeFor(WD), D = houseDist();
    const share = new Float32Array(N);
    for (let k = 0; k < N; k++) {
      const kd = C.kind[k];
      const base = kd === 5 ? 0.97 : kd === 0 ? 0.9 : kd === 1 ? 0.78 : kd === 4 ? 0.72 : kd === 3 ? 0.55 : 0.36;
      const jet = D[k] > 0 && D[k] < 5 && wake[k] < 0.2 ? 0.12 * (1 - D[k] / 5) : 0;
      share[k] = C.house[k] ? 0.72 : clamp(base * (1 - 0.7 * wake[k]) * (1 - 0.3 * C.tree[k]) + jet, 0.05, 1);
    }
    const G = [16, 36, 56, 84, 30];
    const gust = (f: number) => stageVal(G, f);
    const flow = (x: number, z: number) => {
      const k = cellOf(x, z), i = k % RW, j = (k / RW) | 0;
      let vx = WD.x, vz = WD.z;
      const dd = D[k];
      if (dd < 8) {
        const gx = (D[j * RW + Math.min(RW - 1, i + 1)] - D[j * RW + Math.max(0, i - 1)]) / (2 * dx);
        const gz = (D[Math.min(RH - 1, j + 1) * RW + i] - D[Math.max(0, j - 1) * RW + i]) / (2 * dz);
        const n = Math.hypot(gx, gz) || 1, nx = gx / n, nz = gz / n;
        const into = vx * nx + vz * nz;
        if (into < 0) {
          const w = 1 - dd / 8;
          vx -= into * nx * w * 1.15;
          vz -= into * nz * w * 1.15;
        }
      }
      return { x: vx, z: vz, s: share[k] };
    };
    const edges = [20, 40, 58, 74];
    return {
      gust,
      flow,
      paint: (d, f, t) => {
        const g = gust(f);
        for (let k = 0; k < N; k++) {
          const x = X(k % RW), z = Z((k / RW) | 0);
          const n = 0.84 + 0.32 * fbm((x - t * 30) / 40, (z - t * 9) / 26);
          const mph = g * share[k] * n;
          set(d, k, PAL.wind[cls(mph, edges)], C.house[k] ? 0.5 : 0.94);
        }
      },
    };
  }

  if (mode === "heat") {
    // the sun at 1, 2, 3 and 4 PM and about 7 PM in early summer (azimuth from north, elevation)
    const sun = [
      { az: 200, el: 66 },
      { az: 222, el: 58 },
      { az: 240, el: 48 },
      { az: 252, el: 37 },
      { az: 290, el: 12 },
    ];
    const shade = sun.map(({ az, el }) => {
      const m = new Float32Array(N);
      const a = (az * Math.PI) / 180, sx = -Math.sin(a), sz = Math.cos(a), tn = Math.tan((el * Math.PI) / 180);
      for (const b of houses) {
        const L = (b.h + (b.d / 2) * b.pitch * 0.6) / tn;
        for (let s = 0; s <= L; s += 1)
          for (let u = -b.w / 2; u <= b.w / 2; u += 1)
            for (let v = -b.d / 2; v <= b.d / 2; v += 1) m[cellOf(b.x + u + sx * s, b.z + v + sz * s)] = 1;
      }
      for (const tr of trees) {
        const L = (2.4 + tr.r * (tr.wild ? 0.7 : 1)) / tn;
        for (let u = -tr.r; u <= tr.r; u += 1)
          for (let v = -tr.r; v <= tr.r; v += 1) if (u * u + v * v <= tr.r * tr.r) m[cellOf(tr.x + u + sx * L, tr.z + v + sz * L)] = Math.max(m[cellOf(tr.x + u + sx * L, tr.z + v + sz * L)], 0.85);
      }
      return m;
    });
    const AIR = [29, 32, 35, 38, 31]; // °C at the station, a hot spell
    const RAD = [0.72, 0.85, 1, 1, 0.35]; // how strong the sun is
    const edges = [35, 41, 47, 53];
    return {
      sun,
      paint: (d, f, t) => {
        const { s, w } = blend(f);
        const air = stageVal(AIR, f), rad = stageVal(RAD, f), sh = shade[s], sh2 = shade[Math.min(4, s + 1)];
        for (let k = 0; k < N; k++) {
          const kd = C.kind[k];
          const sunGain = kd === 0 ? 21 : kd === 1 ? 19 : kd === 5 ? 18 : kd === 4 ? 12 : kd === 3 ? 13 : 12;
          const shaded = Math.max(lerp(sh[k], sh2[k], w), C.tree[k] > 0.4 ? 0.9 : 0);
          const x = X(k % RW), z = Z((k / RW) | 0);
          const pet = air + rad * sunGain * (1 - 0.92 * shaded) + 1.2 * (fbm(x / 9 + t * 0.2, z / 9) - 0.5);
          set(d, k, PAL.heat[cls(pet, edges)], C.house[k] ? 0 : 0.84);
        }
      },
    };
  }

  if (mode === "cold") {
    const wake = wakeFor(CD);
    const ACC = new Float32Array(N);
    const AIR = [30, 24, 16, 9, 20]; // °F
    const WIND = [8, 14, 22, 32, 10]; // mph, open ground
    const SNOWFALL = [0, 0, 0.2, 1, 0];
    const SNOW: RGB = [252, 253, 255];
    const edges = [0, 10, 20, 30];
    return {
      paint: (d, f, t, dt) => {
        if (f < 0.02) ACC.fill(0);
        const fall = stageVal(SNOWFALL, f);
        const T = stageVal(AIR, f), W = stageVal(WIND, f);
        for (let k = 0; k < N; k++) {
          const kd = C.kind[k];
          const open = kd === 5 ? 1 : kd === 0 ? 0.9 : kd === 1 ? 0.8 : kd === 4 ? 0.8 : kd === 3 ? 0.6 : 0.4;
          const x = X(k % RW), z = Z((k / RW) | 0);
          const v = Math.max(3.1, W * open * (1 - 0.7 * wake[k]) * (1 - 0.3 * C.tree[k]) * (0.85 + 0.3 * fbm((x - t * 20 * CD.x) / 40, (z - t * 20 * CD.z) / 40)));
          const p = v ** 0.16;
          const wc = 35.74 + 0.6215 * T - 35.75 * p + 0.4275 * T * p;
          if (fall > 0.05 && !C.house[k]) ACC[k] = Math.min(1, ACC[k] + dt * fall * (0.04 + 0.16 * Math.max(C.leeS[k], wake[k])));
          const c = PAL.cold[cls(wc, edges)];
          set(d, k, mix(c, SNOW, ACC[k] * 0.9), C.house[k] ? 0.35 + 0.6 * ACC[k] : 0.8);
        }
      },
    };
  }

  if (mode === "ground") {
    // radar pixels (about 6 m): dense on hard surfaces, sparse on lawns and the hillside, few under trees
    const PX = 3;
    const bowl = { x: mine.x + 38, z: mine.z - 16, r: 58 };
    // mm a year at the bowl's centre: the estimate firms up pass by pass and the settling speeds up. Ground does not
    // spring back, so the last stage keeps the faster rate and simply goes on being watched.
    const RATE = [-4, -7, -10, -14, -15];
    const edges = [-10, -2, 2, 10];
    const keep = new Uint8Array(N), noise = new Float32Array(N);
    for (let j = 0; j < RH; j += PX)
      for (let i = 0; i < RW; i += PX) {
        const k = j * RW + i, kd = C.kind[k];
        const coh = C.house[k] || kd === 0 || kd === 1 ? 0.95 : kd === 5 ? 0.38 : 0.55;
        const on = hash2(i * 0.37, j * 0.71) < coh * (1 - 0.7 * C.tree[k]);
        for (let b = 0; b < PX && j + b < RH; b++)
          for (let a = 0; a < PX && i + a < RW; a++) {
            keep[(j + b) * RW + i + a] = on ? 1 : 0;
            noise[(j + b) * RW + i + a] = (hash2(i * 1.3, j * 2.1) - 0.5) * 2.6;
          }
      }
    return {
      paint: (d, f) => {
        const p = Math.floor(f * 10), sweep = (f * 10) % 1;
        const sweepX = -SX / 2 - 20 + sweep * (SX + 40);
        const fNew = p / 10 + 0.0001, fOld = Math.max(0, (p - 1) / 10);
        for (let k = 0; k < N; k++) {
          const x = X(k % RW), z = Z((k / RW) | 0);
          const band = Math.abs(x - sweepX - (z / SZ) * 30);
          if (!keep[k]) {
            set(d, k, [255, 252, 240], band < 3 ? 0.55 : 0);
            continue;
          }
          const ff = x < sweepX ? fNew : fOld;
          const r = Math.exp(-(((x - bowl.x) ** 2 + ((z - bowl.z) * 1.3) ** 2) / bowl.r ** 2)) * stageVal(RATE, ff) + noise[k];
          const c = PAL.ground[cls(r, edges)];
          set(d, k, band < 3 ? mix(c, [255, 252, 240], 0.6) : c, 0.88);
        }
      },
    };
  }

  // fire
  const rate = new Float32Array(N);
  for (let k = 0; k < N; k++) {
    const kd = C.kind[k], x = X(k % RW), z = Z((k / RW) | 0);
    const fuel = kd === 5 ? 0.75 + 0.55 * fbm(x / 22, z / 22) : kd === 2 ? 0.75 : kd === 3 ? 0.6 : kd === 4 ? 0.5 : kd === 1 ? 0.025 : 0.02;
    rate[k] = C.house[k] ? 0.05 : fuel + 0.35 * C.tree[k] * (kd >= 2 ? 1 : 0);
  }
  const ig = { x: clamp(mine.x - 150, -SX / 2 + 8, WILD_X - 30), z: clamp(mine.z + 42, -SZ / 2 + 10, SZ / 2 - 10) };
  let T = march(RW, RH, dx, dz, rate, [[cellOf(ig.x, ig.z), 0]], WD);
  // embers carried over the edge road: spots in the yards downwind, lit a little after the front reaches the road
  const roadX = WILD_X - ST / 2;
  // the nearest yard cell (back yard or front lawn, not a house) to each chosen point
  const yardNear = (x: number, z: number) => {
    let best = cellOf(x, z), bd = Infinity;
    for (let k = 0; k < N; k++) {
      if (C.house[k] || (C.kind[k] !== 2 && C.kind[k] !== 3)) continue;
      const d = (X(k % RW) - x) ** 2 + (Z((k / RW) | 0) - z) ** 2;
      if (d < bd) {
        bd = d;
        best = k;
      }
    }
    return best;
  };
  const spots = [yardNear(mine.x - 14, mine.z - 18), yardNear(mine.x - 6, mine.z + 26), yardNear(mine.x + 16, mine.z - 20), yardNear(mine.x + 30, mine.z + 24), yardNear(mine.x + 44, mine.z - 22)];
  let tRoad = Infinity;
  for (let j = 0; j < RH; j++) tRoad = Math.min(tRoad, T[j * RW + Math.floor((roadX - 4 + SX / 2) / dx)]);
  T = march(
    RW,
    RH,
    dx,
    dz,
    rate,
    [[cellOf(ig.x, ig.z), 0], ...spots.map((k, n) => [k, tRoad * (0.96 + 0.04 * n)] as [number, number])],
    WD,
  );
  // hours after ignition: the front reaches the edge road at about 3 h
  let tHouse = Infinity;
  for (let k = 0; k < N; k++) {
    const x = X(k % RW), z = Z((k / RW) | 0);
    const dm = Math.max(Math.abs(x - mine.x) - mine.w / 2, Math.abs(z - mine.z) - mine.d / 2, 0);
    if (dm > 0 && dm < 9.1) tHouse = Math.min(tHouse, T[k]);
  }
  const H = new Float32Array(N);
  const hk = 3 / tRoad;
  for (let k = 0; k < N; k++) H[k] = T[k] * hk;
  const hRoad = tRoad * hk, hEnd = Math.max(tHouse * hk + 0.3, hRoad + 1.6);
  // contour lines between hour bands
  const cont = new Uint8Array(N);
  for (let j = 1; j < RH - 1; j++)
    for (let i = 1; i < RW - 1; i++) {
      const k = j * RW + i, h = Math.floor(H[k]);
      if (Math.floor(H[k + 1]) !== h || Math.floor(H[k + RW]) !== h) cont[k] = 1;
    }
  const front: number[] = [];
  const now = (f: number) => {
    const s = Math.min(4, Math.floor(f * 5)), g = f * 5 - s;
    if (s === 0) return -1;
    if (s === 1) return lerp(0, 0.35, smooth(0.1, 0.9, g));
    if (s === 2) return lerp(0.35, hRoad * 0.92, smooth(0, 1, g));
    if (s === 3) return lerp(hRoad * 0.92, hEnd, smooth(0, 0.9, g));
    return hEnd;
  };
  const SMOKE: RGB = [104, 96, 90], HOT: RGB = [252, 255, 164], HOT2: RGB = [252, 165, 10];
  // the defensible-space zones stay drawn faintly around the house
  const zone = new Float32Array(N);
  for (let k = 0; k < N; k++) {
    const x = X(k % RW), z = Z((k / RW) | 0);
    // the 5, 30 and 100 ft zones as rounded, dashed rings (round 6: square outlines read as a glitch)
    const ex = Math.max(Math.abs(x - mine.x) - mine.w / 2, 0), ez = Math.max(Math.abs(z - mine.z) - mine.d / 2, 0);
    const dm = Math.hypot(ex, ez), ang = Math.atan2(z - mine.z, x - mine.x);
    const ring = Math.abs(dm - 1.5) < 0.6 || Math.abs(dm - 9.1) < 0.6 || Math.abs(dm - 30.5) < 0.7;
    zone[k] = !C.house[k] && ring && Math.sin(ang * (dm < 3 ? 8 : dm < 12 ? 16 : 36)) > -0.2 ? 1 : 0;
  }
  return {
    front,
    ignition: ig,
    flow: () => ({ x: WD.x, z: WD.z, s: 0.8 }),
    paint: (d, f, t) => {
      const s = Math.min(4, Math.floor(f * 5));
      const nw = now(f);
      const smoke = stageVal([0, 0.25, 0.55, 0.85, 0.08], f);
      const glow = s < 3 ? 1 : s === 3 ? 1 - smooth(0.75, 1, f * 5 - 3) : 0;
      front.length = 0;
      for (let k = 0; k < N; k++) {
        const h = H[k];
        if (C.house[k]) {
          set(d, k, [0, 0, 0], 0);
          continue;
        }
        if (h <= nw) {
          const age = nw - h;
          if (glow > 0.02 && age < 0.28) {
            const x = X(k % RW), z = Z((k / RW) | 0);
            const c = PAL.fire[Math.min(5, Math.floor(h))];
            set(d, k, mix(c, mix(HOT2, HOT, fbm(x / 3 + t * 3, z / 3)), glow), 0.84 + 0.13 * glow);
            if (front.length < 600 && (k & 3) === 0) front.push(k);
          } else {
            const c = PAL.fire[Math.min(5, Math.floor(h))];
            set(d, k, cont[k] ? mix(c, [20, 8, 30], 0.55) : c, 0.84);
          }
          continue;
        }
        const x = X(k % RW), z = Z((k / RW) | 0);
        const sm = smoke * smooth(0.32, 0.72, fbm((x - t * 14) / 50, (z + t * 4) / 40));
        if (zone[k]) set(d, k, mix([40, 32, 30], SMOKE, sm * 0.6), 0.55);
        else set(d, k, SMOKE, 0.7 * sm);
      }
    },
  };
}
