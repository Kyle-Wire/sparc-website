"use client";

import * as React from "react";
import { useSyncExternalStore } from "react";
import type * as THREEtypes from "three";

/**
 * The About page's picture (Kyle, 2 Dec 2026: the old two-panel storm/map
 * drawing "doesn't fit what we have everywhere else"). It is drawn in the
 * architect's-model look the rest of the site now uses (What If's Lot3D,
 * Field Station's StormAheadScene): warm white row houses with gable roofs on a
 * slab, soft sun and contact shadows, colour only where it means something.
 *
 * What it says is the company in one picture: an exploded axonometric, the
 * way architects show the layers of a building. One block, and above it the
 * five things nature can do to it, each on its own clear sheet registered to
 * the block below: ground, flood, heat, wind and fire. The sheets rise off the
 * block one at a time, a line drops through all five at one house, and they
 * settle back. Every model reads the same block; the report reads them at
 * your house.
 *
 * An illustration, not a result: a made-up block and made-up fields, no
 * numbers. Seeded, so every reader sees the same block. Plays while on
 * screen, with a Pause button (WCAG 2.2.2); reduced motion gets one still
 * with all five sheets up. Without WebGL it falls back to a plain list.
 */

/* ---------------- the made-up block, in metres (x east, z south) ---------------- */
const SX = 150, SZ = 96;
const BW = 56, BD = 34, ST = 10;
const NBX = 2, NBZ = 2;
const BX0 = -(NBX * BW + (NBX - 1) * ST) / 2, BZ0 = -(NBZ * BD + (NBZ - 1) * ST) / 2;
const PARK = { kx: 0, kz: 0 }; // a pocket park fills half of the north-west block
const MINE = { kx: 1, kz: 0, x: 30 }; // your house: south row of the north-east block

type House = { x: number; z: number; w: number; d: number; h: number; pitch: number };
type Tree = { x: number; z: number; r: number };

function seeded(seed: number) {
  let h = seed >>> 0;
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeBlock() {
  const r = seeded(2024);
  const houses: House[] = [];
  const trees: Tree[] = [];
  let mine = -1;
  for (let kx = 0; kx < NBX; kx++)
    for (let kz = 0; kz < NBZ; kz++) {
      const x0 = BX0 + kx * (BW + ST), z0 = BZ0 + kz * (BD + ST);
      const park = kx === PARK.kx && kz === PARK.kz;
      for (const side of [-1, 1]) {
        if (park && side < 0) {
          for (let q = 0; q < 9; q++) trees.push({ x: x0 + 5 + r() * (BW - 10), z: z0 + 4 + r() * (BD / 2 - 6), r: 2.4 + r() * 1.4 });
          continue;
        }
        let x = x0 + 1.5, runLeft = 0, h = 7, pitch = 0.62;
        while (x < x0 + BW - 6.5) {
          if (runLeft <= 0) {
            runLeft = 3 + Math.floor(r() * 4);
            h = 5.8 + r() * 2.6;
            pitch = 0.55 + r() * 0.22;
            if (r() < 0.2 && x > x0 + 8) x += 2.5;
          }
          const w = Math.min(5.0 + r() * 1.5, x0 + BW - 1.5 - x);
          const d = 10 + r() * 2;
          const z = side > 0 ? z0 + BD - 1.5 - d / 2 : z0 + 1.5 + d / 2;
          if (kx === MINE.kx && kz === MINE.kz && side > 0 && mine < 0 && x + w / 2 > x0 + MINE.x) mine = houses.length;
          houses.push({ x: x + w / 2, z, w, d, h, pitch });
          x += w;
          runLeft--;
        }
        for (let q = 0; q < 2; q++) if (r() < 0.6) trees.push({ x: x0 + 6 + r() * (BW - 12), z: z0 + BD / 2 + (r() - 0.5) * 3, r: 2 + r() * 1.2 });
      }
    }
  for (let kz = 0; kz <= NBZ; kz++) {
    const zs = BZ0 + kz * (BD + ST) - ST / 2;
    for (const off of [-3.6, 3.6])
      for (let x = -SX / 2 + 6; x < SX / 2 - 4; x += 11 + r() * 4) if (r() < 0.55 && Math.abs(zs + off) < SZ / 2 - 2) trees.push({ x, z: zs + off, r: 1.7 + r() * 0.9 });
  }
  return { houses, trees, mine: Math.max(0, mine) };
}

/* ---------------- the five sheets ---------------- */
export const ABOUT_LAYERS = [
  { id: "ground", name: "Ground", line: "how it moves, measured from space", col: "#7a4f12" },
  { id: "flood", name: "Flood", line: "where the water goes", col: "#0b6a88" },
  { id: "heat", name: "Heat", line: "how hot the street feels", col: "#cc331f" },
  { id: "wind", name: "Wind", line: "gusts between the houses", col: "#3f6b4e" },
  { id: "fire", name: "Fire", line: "embers and house-to-house spread", col: "#9a3f0c" },
] as const;

const LOOP = 18;
const GAP = 19; // metres between sheets
const H0 = 26; // height of the lowest sheet
const riseAt = (i: number) => 1.2 + i * 1.05;
const STILL_T = 10;

const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
function hash2(x: number, y: number) {
  const h = Math.sin(x * 127.1 + y * 311.7 + 7.31) * 43758.5453;
  return h - Math.floor(h);
}
function vnoise(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash2(i, j), hash2(i + 1, j), u), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), u), v);
}
const fbm = (x: number, y: number) => (vnoise(x, y) * 4 + vnoise(x * 2.03, y * 2.03) * 2 + vnoise(x * 4.1, y * 4.1)) / 7;
type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

/** Where a sheet sits, 0 (down on the block, unseen) to 1 (up in its place). */
function sheetUp(i: number, t: number) {
  const n = ABOUT_LAYERS.length;
  const up = smooth(riseAt(i), riseAt(i) + 1.4, t);
  const down = smooth(13.4 + (n - 1 - i) * 0.32, 15.2 + (n - 1 - i) * 0.32, t);
  return up * (1 - down);
}

const RM = "(prefers-reduced-motion: reduce)";
const subscribeRM = (cb: () => void) => {
  const mq = window.matchMedia(RM);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

/* ---------------- painting the sheets (2D canvas, 4 px a metre) ---------------- */
const PPM = 4;
function paintSheet(id: string, blk: ReturnType<typeof makeBlock>): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = SX * PPM;
  c.height = SZ * PPM;
  const g = c.getContext("2d")!;
  const W = c.width, H = c.height;
  const px = (x: number) => (x + SX / 2) * PPM, pz = (z: number) => (z + SZ / 2) * PPM;
  const mine = blk.houses[blk.mine];
  const col = hex(ABOUT_LAYERS.find((l) => l.id === id)!.col);
  const inHouse = (x: number, z: number) => blk.houses.some((b) => Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2);
  const isStreet = (x: number, z: number) => {
    for (let kx = 0; kx < NBX; kx++)
      for (let kz = 0; kz < NBZ; kz++) {
        const x0 = BX0 + kx * (BW + ST), z0 = BZ0 + kz * (BD + ST);
        if (x > x0 - 2 && x < x0 + BW + 2 && z > z0 - 2 && z < z0 + BD + 2) return false;
      }
    return true;
  };
  const isPark = (x: number, z: number) => {
    const x0 = BX0 + PARK.kx * (BW + ST), z0 = BZ0 + PARK.kz * (BD + ST);
    return x > x0 && x < x0 + BW && z > z0 && z < z0 + BD / 2;
  };

  // a faint wash so the sheet reads as a sheet, and the block's footprints ghosted on it
  g.fillStyle = "rgba(255,255,255,0.3)";
  g.fillRect(0, 0, W, H);

  const field = (f: (x: number, z: number) => [number, RGB] | null) => {
    const S = 2; // field resolution, px
    const img = g.createImageData(W, H);
    const d = img.data;
    for (let j = 0; j < H; j += S)
      for (let i = 0; i < W; i += S) {
        const x = i / PPM - SX / 2, z = j / PPM - SZ / 2;
        const v = f(x, z);
        if (!v) continue;
        const [a, rgb] = v;
        for (let dj = 0; dj < S; dj++)
          for (let di = 0; di < S; di++) {
            const o = ((j + dj) * W + i + di) * 4;
            d[o] = rgb[0];
            d[o + 1] = rgb[1];
            d[o + 2] = rgb[2];
            d[o + 3] = 255 * a;
          }
      }
    const tmp = document.createElement("canvas");
    tmp.width = W;
    tmp.height = H;
    tmp.getContext("2d")!.putImageData(img, 0, 0);
    g.drawImage(tmp, 0, 0);
  };
  const mix = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

  if (id === "ground") {
    // contours over a gentle slope with a shallow settling bowl to the south-west
    const elev = (x: number, z: number) => 0.06 * x - 0.03 * z - 7 * Math.exp(-((x + 40) ** 2 + (z - 22) ** 2) / 900) + 1.2 * fbm(x / 30, z / 30);
    field((x, z) => {
      const e = elev(x, z);
      const bowl = Math.exp(-((x + 40) ** 2 + (z - 22) ** 2) / 900);
      const f = Math.abs(((e / 1.1) % 1 + 1) % 1 - 0.5);
      const line = f > 0.44 ? 0.75 : 0;
      const tint = bowl * 0.45;
      const a = Math.max(line, tint);
      return a > 0.02 ? [a, line ? col : mix(col, [255, 255, 255], 0.35)] : null;
    });
  } else if (id === "flood") {
    // water in the low streets and the low corner, held off by the houses
    field((x, z) => {
      if (inHouse(x, z)) return null;
      const low = 0.55 * smooth(10, -70, x) + 0.5 * smooth(-10, 45, z);
      const st = isStreet(x, z) ? 0.38 : 0;
      const dpt = low + st - 0.42 + 0.18 * (fbm(x / 12, z / 12) - 0.5);
      if (dpt <= 0) return null;
      const k = clamp(dpt / 0.55);
      return [0.2 + 0.55 * k, mix([150, 200, 220], col, k)];
    });
  } else if (id === "heat") {
    // how hot it feels: hottest on open asphalt and roofs, cool in the park and under trees
    const hot = hex("#cc331f"), warm = hex("#f0b44a"), cool = hex("#f6e7b8");
    field((x, z) => {
      let v = 0.5 + 0.25 * (fbm(x / 18 + 3, z / 18) - 0.5);
      if (isStreet(x, z)) v += 0.3;
      if (inHouse(x, z)) v += 0.15;
      if (isPark(x, z)) v -= 0.45;
      for (const t of blk.trees) {
        const d2 = (x - t.x) ** 2 + (z - t.z) ** 2;
        if (d2 < t.r * t.r * 4) v -= 0.3 * (1 - d2 / (t.r * t.r * 4));
      }
      v = clamp(v);
      return [0.12 + 0.5 * v * v, v < 0.5 ? mix(cool, warm, v * 2) : mix(warm, hot, (v - 0.5) * 2)];
    });
  } else if (id === "wind") {
    // streamlines from the west: fast and straight down the open streets, slow and bent over the rows
    g.lineCap = "round";
    const rows = 11;
    for (let q = 0; q < rows; q++) {
      const z0 = -SZ / 2 + 4 + (q * (SZ - 8)) / (rows - 1);
      const street = isStreet(0, z0);
      g.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},${street ? 0.9 : 0.4})`;
      g.lineWidth = (street ? 2.2 : 1.1) * PPM * 0.5;
      g.beginPath();
      let lx = 0, lz = 0, px0 = 0, pz0 = 0;
      for (let x = -SX / 2; x <= SX / 2; x += 2) {
        const bend = street ? 0 : 2.2 * Math.sin(x / 9 + q) * smooth(-SX / 2, -SX / 2 + 20, x);
        const z = z0 + bend;
        if (x === -SX / 2) g.moveTo(px(x), pz(z));
        else g.lineTo(px(x), pz(z));
        px0 = lx; pz0 = lz;
        lx = x; lz = z;
      }
      g.stroke();
      // arrowheads along the line
      for (const ax of [-40, 20]) {
        const bend = street ? 0 : 2.2 * Math.sin(ax / 9 + q);
        const ay = z0 + bend;
        const s = (street ? 3.2 : 2.2) * PPM;
        g.fillStyle = g.strokeStyle;
        g.beginPath();
        g.moveTo(px(ax) + s, pz(ay));
        g.lineTo(px(ax) - s * 0.6, pz(ay) - s * 0.6);
        g.lineTo(px(ax) - s * 0.6, pz(ay) + s * 0.6);
        g.closePath();
        g.fill();
      }
      void px0; void pz0;
    }
    // the gust where the street funnels between two rows
    const gz = BZ0 + BD + ST / 2;
    const grad = g.createRadialGradient(px(8), pz(gz), 2, px(8), pz(gz), 22 * PPM);
    grad.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},0.45)`);
    grad.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},0)`);
    g.fillStyle = grad;
    g.fillRect(px(-30), pz(gz - 14), 76 * PPM, 28 * PPM);
  } else if (id === "fire") {
    // embers carried from a fire to the north-west, thinning to the east, and the houses they reach
    const r = seeded(5);
    for (let q = 0; q < 320; q++) {
      const x = -SX / 2 + (r() ** 1.7) * SX, z = -SZ / 2 + r() * SZ * (0.55 + 0.45 * r());
      const s = (0.4 + r() * 0.9) * PPM;
      g.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${0.35 + r() * 0.5})`;
      g.beginPath();
      g.arc(px(x), pz(z), s, 0, Math.PI * 2);
      g.fill();
    }
    const band = g.createLinearGradient(0, 0, W * 0.55, H * 0.4);
    band.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},0.35)`);
    band.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},0)`);
    g.fillStyle = band;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},0.95)`;
    g.lineWidth = 0.5 * PPM;
    for (const b of blk.houses) if (b.x < -20 && b.z < 0) g.strokeRect(px(b.x - b.w / 2), pz(b.z - b.d / 2), b.w * PPM, b.d * PPM);
  }

  // the block's footprints, ghosted, so each sheet is plainly a map of the same block
  g.strokeStyle = "rgba(20,20,20,0.22)";
  g.lineWidth = 1;
  for (const b of blk.houses) g.strokeRect(px(b.x - b.w / 2), pz(b.z - b.d / 2), b.w * PPM, b.d * PPM);
  // your house, ringed in ink on every sheet
  g.strokeStyle = "rgba(20,20,20,0.9)";
  g.lineWidth = 0.7 * PPM;
  g.beginPath();
  g.arc(px(mine.x), pz(mine.z), 7.5 * PPM, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = "#141414";
  g.beginPath();
  g.arc(px(mine.x), pz(mine.z), 1.2 * PPM, 0, Math.PI * 2);
  g.fill();
  return c;
}

interface Api {
  play: () => void;
  pause: () => void;
}

export function AboutScene({ label }: { label: string }) {
  const host = React.useRef<HTMLDivElement>(null);
  const svg = React.useRef<SVGSVGElement>(null);
  const api = React.useRef<Api | null>(null);
  const userPaused = React.useRef(false);
  const [ok, setOk] = React.useState<boolean | null>(null);
  const [playing, setPlaying] = React.useState(false);
  const reduced = useSyncExternalStore(subscribeRM, () => window.matchMedia(RM).matches, () => false);

  React.useEffect(() => {
    let gone = false;
    let teardown = () => {};
    (async () => {
      let THREE: typeof THREEtypes;
      let merge: (g: THREEtypes.BufferGeometry[]) => THREEtypes.BufferGeometry | null;
      try {
        THREE = await import("three");
        merge = (await import("three/examples/jsm/utils/BufferGeometryUtils.js")).mergeGeometries;
      } catch {
        setOk(false);
        return;
      }
      if (gone || !host.current) return;
      const el = host.current;
      let renderer: THREEtypes.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true });
      } catch {
        setOk(false);
        return;
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(el.clientWidth, el.clientHeight);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.domElement.className = "ab3d-gl";
      el.prepend(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color("#ebebea");
      const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 4000);
      scene.add(new THREE.HemisphereLight(0xffffff, 0xb8b0a2, 1.7));
      const sunL = new THREE.DirectionalLight(0xfff3e2, 2.6);
      sunL.position.set(-90, 160, 110);
      sunL.castShadow = true;
      sunL.shadow.mapSize.set(2048, 2048);
      Object.assign(sunL.shadow.camera, { left: -100, right: 100, top: 80, bottom: -80, near: 10, far: 500 });
      sunL.shadow.bias = -0.0006;
      sunL.shadow.normalBias = 0.3;
      scene.add(sunL, sunL.target);

      const blk = makeBlock();
      const mine = blk.houses[blk.mine];

      // the slab: streets, pavements, lots and yards, dark sides
      const gc = document.createElement("canvas");
      gc.width = SX * PPM;
      gc.height = SZ * PPM;
      const g = gc.getContext("2d")!;
      const gx = (x: number) => (x + SX / 2) * PPM, gz = (z: number) => (z + SZ / 2) * PPM;
      g.fillStyle = "#d9d3c7";
      g.fillRect(0, 0, gc.width, gc.height);
      for (let kx = 0; kx < NBX; kx++)
        for (let kz = 0; kz < NBZ; kz++) {
          const x0 = BX0 + kx * (BW + ST), z0 = BZ0 + kz * (BD + ST);
          g.fillStyle = "#ebe7de";
          g.fillRect(gx(x0 - 2.5), gz(z0 - 2.5), (BW + 5) * PPM, (BD + 5) * PPM);
          g.fillStyle = "#f4f2ec";
          g.fillRect(gx(x0), gz(z0), BW * PPM, BD * PPM);
          g.fillStyle = "#dfe7cc";
          g.fillRect(gx(x0 + 1), gz(z0 + 13.5), (BW - 2) * PPM, (BD - 27) * PPM);
          if (kx === PARK.kx && kz === PARK.kz) {
            g.fillStyle = "#d8e2c3";
            g.fillRect(gx(x0), gz(z0), BW * PPM, (BD / 2) * PPM);
          }
        }
      const groundTex = new THREE.CanvasTexture(gc);
      groundTex.colorSpace = THREE.SRGBColorSpace;
      groundTex.anisotropy = 8;
      const topM = new THREE.MeshLambertMaterial({ map: groundTex });
      const sideM = new THREE.MeshLambertMaterial({ color: 0x1a1416 });
      const slab = new THREE.Mesh(new THREE.BoxGeometry(SX, 4, SZ), [sideM, sideM, topM, sideM, sideM, sideM]);
      slab.position.y = -2;
      slab.receiveShadow = true;
      scene.add(slab);

      // the houses
      const wallM = new THREE.MeshStandardMaterial({ color: 0xf6f3ec, roughness: 0.92 });
      const roofM = new THREE.MeshStandardMaterial({ color: 0xd7d1c6, roughness: 0.85 });
      const edgeM = new THREE.LineBasicMaterial({ color: 0x8a8076, transparent: true, opacity: 0.32 });
      const walls: THREEtypes.BufferGeometry[] = [], roofs: THREEtypes.BufferGeometry[] = [], gables: THREEtypes.BufferGeometry[] = [];
      const addHouse = (b: House, W: THREEtypes.BufferGeometry[], R: THREEtypes.BufferGeometry[], G: THREEtypes.BufferGeometry[]) => {
        const wg = new THREE.BoxGeometry(b.w, b.h, b.d);
        wg.translate(b.x, b.h / 2, b.z);
        W.push(wg);
        const span = b.d, o = 0.3, rise = (span / 2) * b.pitch;
        const prof = new THREE.Shape();
        prof.moveTo(-span / 2 - o, -o * b.pitch);
        prof.lineTo(0, rise);
        prof.lineTo(span / 2 + o, -o * b.pitch);
        prof.lineTo(span / 2 + o, -o * b.pitch + 0.16);
        prof.lineTo(0, rise + 0.16);
        prof.lineTo(-span / 2 - o, -o * b.pitch + 0.16);
        prof.closePath();
        const eg = new THREE.ExtrudeGeometry(prof, { depth: b.w, bevelEnabled: false });
        eg.translate(0, 0, -b.w / 2);
        eg.rotateY(Math.PI / 2);
        eg.translate(b.x, b.h, b.z);
        R.push(eg);
        const tri = new THREE.Shape();
        tri.moveTo(-span / 2, 0);
        tri.lineTo(0, rise);
        tri.lineTo(span / 2, 0);
        tri.closePath();
        for (const sgn of [-1, 1]) {
          const tg = new THREE.ShapeGeometry(tri);
          tg.rotateY(sgn > 0 ? Math.PI / 2 : -Math.PI / 2);
          tg.translate(b.x + (sgn * b.w) / 2, b.h, b.z);
          G.push(tg.toNonIndexed());
        }
      };
      blk.houses.forEach((b, k) => k !== blk.mine && addHouse(b, walls, roofs, gables));
      const addMerged = (list: THREEtypes.BufferGeometry[], m: THREEtypes.Material, edges: boolean, edgeMat = edgeM) => {
        const geo = merge(list.map((x) => (x.index ? x.toNonIndexed() : x)));
        if (!geo) return;
        const mesh = new THREE.Mesh(geo, m);
        mesh.castShadow = mesh.receiveShadow = true;
        scene.add(mesh);
        if (edges) scene.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 20), edgeMat));
      };
      addMerged(walls, wallM, true);
      addMerged(roofs, roofM, true);
      addMerged(gables, wallM, false);
      const inkM = new THREE.LineBasicMaterial({ color: 0x141414, transparent: true, opacity: 0.85 });
      const mw: THREEtypes.BufferGeometry[] = [], mr: THREEtypes.BufferGeometry[] = [], mg: THREEtypes.BufferGeometry[] = [];
      addHouse(mine, mw, mr, mg);
      addMerged(mw, wallM, true, inkM);
      addMerged(mr, new THREE.MeshStandardMaterial({ color: 0xfbf9f4, roughness: 0.85 }), true, inkM);
      addMerged(mg, wallM, false);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(7.2, 7.8, 64).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0x141414, transparent: true, opacity: 0.55, depthWrite: false }),
      );
      ring.position.set(mine.x, 0.06, mine.z);
      scene.add(ring);

      const crowns: THREEtypes.BufferGeometry[] = [], trunks: THREEtypes.BufferGeometry[] = [];
      for (const t of blk.trees) {
        const c = new THREE.IcosahedronGeometry(t.r, 1);
        c.scale(1, 0.92, 1);
        c.translate(t.x, 2.4 + t.r, t.z);
        crowns.push(c);
        const k = new THREE.CylinderGeometry(0.18, 0.24, 2.6, 6);
        k.translate(t.x, 1.3, t.z);
        trunks.push(k);
      }
      addMerged(crowns, new THREE.MeshStandardMaterial({ color: 0x9db384, roughness: 0.95, flatShading: true }), false);
      addMerged(trunks, new THREE.MeshStandardMaterial({ color: 0x7a6a58, roughness: 0.9 }), false);

      // the five sheets: a painted plane, a thin clear edge, an ink outline
      const ridgeY = mine.h + (mine.d / 2) * mine.pitch;
      const sheets = ABOUT_LAYERS.map((L, i) => {
        const tex = new THREE.CanvasTexture(paintSheet(L.id, blk));
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        const grp = new THREE.Group();
        const faceM = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 1 });
        const face = new THREE.Mesh(new THREE.PlaneGeometry(SX, SZ).rotateX(-Math.PI / 2), faceM);
        face.renderOrder = 10 + i;
        const lineM = new THREE.LineBasicMaterial({ color: 0x141414, transparent: true, opacity: 0.6 });
        const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(SX, 0.7, SZ)), lineM);
        frame.renderOrder = 10 + i;
        const tintM = new THREE.LineBasicMaterial({ color: new THREE.Color(L.col), transparent: true, opacity: 0.9 });
        const tint = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(SX - 1.2, SZ - 1.2).rotateX(-Math.PI / 2)), tintM);
        tint.position.y = 0.36;
        grp.add(face, frame, tint);
        scene.add(grp);
        return { grp, faceM, lineM, tintM, tex, top: H0 + i * GAP };
      });

      // the drill line: from the house's ridge up through every sheet
      const coreTop = H0 + (ABOUT_LAYERS.length - 1) * GAP + 6;
      const coreM = new THREE.LineDashedMaterial({ color: 0x141414, dashSize: 1.6, gapSize: 1.1, transparent: true, opacity: 0 });
      const coreG = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(mine.x, ridgeY + 0.5, mine.z), new THREE.Vector3(mine.x, coreTop, mine.z)]);
      const core = new THREE.Line(coreG, coreM);
      core.computeLineDistances();
      core.renderOrder = 30;
      scene.add(core);
      const capM = new THREE.MeshBasicMaterial({ color: 0x141414, transparent: true, opacity: 0 });
      const cap = new THREE.Mesh(new THREE.SphereGeometry(1.3, 18, 12), capM);
      cap.position.set(mine.x, coreTop, mine.z);
      cap.renderOrder = 31;
      scene.add(cap);

      const v3 = new THREE.Vector3();
      const toScreen = (x: number, y: number, z: number) => {
        v3.set(x, y, z).project(camera);
        return { x: ((v3.x + 1) / 2) * el.clientWidth, y: ((1 - v3.y) / 2) * el.clientHeight };
      };

      // a true axonometric (orthographic) three-quarter view from the south-east, the way
      // architects draw an exploded model, fitted exactly to the slab and the stack
      const stackTop = H0 + (ABOUT_LAYERS.length - 1) * GAP;
      const pts: THREEtypes.Vector3[] = [];
      for (const x of [-SX / 2, SX / 2]) for (const z of [-SZ / 2, SZ / 2]) for (const y of [-4, stackTop + 8]) pts.push(new THREE.Vector3(x, y, z));
      const right = new THREE.Vector3(), up = new THREE.Vector3(), fwd = new THREE.Vector3();
      const place = (t: number) => {
        const w = el.clientWidth, h = el.clientHeight;
        if (!w || !h) return false;
        const narrow = w < 560;
        const az = 0.6 + 0.06 * Math.sin((2 * Math.PI * t) / LOOP);
        const el0 = narrow ? 0.5 : 0.44;
        fwd.set(-Math.sin(az) * Math.cos(el0), -Math.sin(el0), -Math.cos(az) * Math.cos(el0));
        camera.position.copy(fwd).multiplyScalar(-900);
        camera.up.set(0, 1, 0);
        camera.lookAt(0, 0, 0);
        camera.updateMatrixWorld();
        right.setFromMatrixColumn(camera.matrixWorld, 0);
        up.setFromMatrixColumn(camera.matrixWorld, 1);
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (const p of pts) {
          const a = p.dot(right), b = p.dot(up);
          x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b);
        }
        const m = 0.06;
        let bh = (y1 - y0) * (1 + 2 * m);
        if (narrow) {
          // phone: the stack alone, centred; the labels sit over its right edge
          let bw = (x1 - x0) * (1 + 2 * m);
          if (bw / bh > w / h) bh = bw / (w / h); else bw = bh * (w / h);
          const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
          camera.left = mx - bw / 2; camera.right = mx + bw / 2; camera.top = my + bh / 2; camera.bottom = my - bh / 2;
        } else {
          // wide: the stack and its label column, centred together
          const LAB = 330;
          let k = h / bh;
          if ((x1 - x0) * k + LAB > w * 0.92) k = (w * 0.92 - LAB) / (x1 - x0);
          bh = h / k;
          const L = (w - (x1 - x0) * k - LAB) / 2;
          const my = (y0 + y1) / 2;
          camera.left = x0 - L / k; camera.right = camera.left + w / k; camera.top = my + bh / 2; camera.bottom = my - bh / 2;
        }
        camera.updateProjectionMatrix();
        return true;
      };

      const frame = (t: number) => {
        if (!place(t)) return;
        const w = el.clientWidth;
        const narrow = w < 560;
        const ups = sheets.map((s, i) => {
          const u = sheetUp(i, t);
          s.grp.position.y = lerp(ridgeY * 0.4, s.top, u);
          s.grp.visible = u > 0.01;
          s.faceM.opacity = 0.82 * u;
          s.lineM.opacity = 0.6 * u;
          s.tintM.opacity = 0.9 * u;
          return u;
        });
        const all = Math.min(...ups);
        const coreOn = smooth(riseAt(ABOUT_LAYERS.length - 1) + 1.2, riseAt(ABOUT_LAYERS.length - 1) + 2.0, t) * (1 - smooth(13.0, 13.6, t));
        coreM.opacity = 0.85 * coreOn * all;
        capM.opacity = coreM.opacity;
        renderer.render(scene, camera);

        // labels: one per sheet, off its right-hand corner; the house, on the drill line
        const lab = svg.current;
        if (!lab) return;
        let colX = 0;
        const anchors = sheets.map((s) => {
          const y = s.grp.position.y;
          const cs = [toScreen(SX / 2, y, SZ / 2), toScreen(SX / 2, y, -SZ / 2), toScreen(-SX / 2, y, SZ / 2)];
          const a = cs.reduce((m, c) => (c.x > m.x ? c : m));
          colX = Math.max(colX, a.x);
          return a;
        });
        sheets.forEach((_, i) => {
          const gEl = lab.querySelector<SVGGElement>(`[data-l="${i}"]`);
          if (!gEl) return;
          const a = anchors[i];
          gEl.style.opacity = String(ups[i] ** 3);
          const line = gEl.querySelector("line")!, dot = gEl.querySelector("circle")!, text = gEl.querySelector("text")!;
          const tx = narrow ? Math.min(a.x + 10, w - 8) : colX + 26;
          dot.setAttribute("cx", String(a.x));
          dot.setAttribute("cy", String(a.y));
          line.setAttribute("x1", String(a.x));
          line.setAttribute("y1", String(a.y));
          line.setAttribute("x2", String(tx - 6));
          line.setAttribute("y2", String(a.y));
          line.style.display = narrow ? "none" : "";
          dot.style.display = narrow ? "none" : "";
          text.setAttribute("x", String(narrow ? w - 10 : tx));
          text.setAttribute("y", String(a.y + 5));
          text.setAttribute("text-anchor", narrow ? "end" : "start");
        });
        const hEl = lab.querySelector<SVGGElement>(`[data-l="house"]`);
        if (hEl) {
          const p = toScreen(mine.x, coreTop, mine.z);
          hEl.style.opacity = String(coreM.opacity / 0.85);
          const text = hEl.querySelector("text")!;
          text.setAttribute("x", String(p.x));
          text.setAttribute("y", String(p.y - 12));
        }
      };

      let t = STILL_T, last = 0, raf = 0, running = false;
      const loop = (now: number) => {
        if (!running) return;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        t = (t + dt) % LOOP;
        frame(t);
        raf = requestAnimationFrame(loop);
      };
      const still = () => {
        t = STILL_T;
        frame(STILL_T);
      };
      api.current = {
        play: () => {
          if (running) return;
          running = true;
          last = performance.now();
          raf = requestAnimationFrame(loop);
        },
        pause: () => {
          running = false;
          cancelAnimationFrame(raf);
        },
      };
      // the dev-only hook used to record stills at a given moment
      if (process.env.NODE_ENV !== "production") (window as unknown as { __ab?: unknown }).__ab = { at: (s: number) => { api.current?.pause(); t = s; frame(s); } };
      const fit = () => {
        renderer.setSize(el.clientWidth, el.clientHeight);
        if (!running) frame(t);
      };
      const ro = new ResizeObserver(fit);
      ro.observe(el);
      still();
      setOk(true);

      const mq = window.matchMedia(RM);
      let onScreen = false;
      const go = () => {
        if (mq.matches || userPaused.current || !onScreen || document.hidden) return;
        api.current?.play();
        setPlaying(true);
      };
      const stop = () => {
        api.current?.pause();
        setPlaying(false);
      };
      const io = new IntersectionObserver(([en]) => {
        onScreen = en.isIntersecting;
        if (onScreen) go();
        else stop();
      });
      io.observe(el);
      const vis = () => (document.hidden ? stop() : go());
      document.addEventListener("visibilitychange", vis);
      const rmc = () => (mq.matches ? (stop(), still()) : go());
      mq.addEventListener("change", rmc);

      teardown = () => {
        stop();
        io.disconnect();
        ro.disconnect();
        document.removeEventListener("visibilitychange", vis);
        mq.removeEventListener("change", rmc);
        scene.traverse((o) => {
          const m = o as THREEtypes.Mesh;
          m.geometry?.dispose?.();
          const mm = m.material as THREEtypes.Material | THREEtypes.Material[] | undefined;
          for (const x of Array.isArray(mm) ? mm : mm ? [mm] : []) x.dispose();
        });
        sheets.forEach((s) => s.tex.dispose());
        groundTex.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();
    return () => {
      gone = true;
      teardown();
      api.current = null;
    };
  }, []);

  const toggle = () => {
    const a = api.current;
    if (!a) return;
    if (playing) {
      userPaused.current = true;
      a.pause();
      setPlaying(false);
    } else {
      userPaused.current = false;
      a.play();
      setPlaying(true);
    }
  };

  if (ok === false)
    return (
      <div className="ab3d ab3d-flat" role="img" aria-label={label}>
        <ol>
          {[...ABOUT_LAYERS].reverse().map((L) => (
            <li key={L.id} style={{ ["--lc" as string]: L.col } as React.CSSProperties}>
              <b>{L.name}</b> {L.line}
            </li>
          ))}
        </ol>
      </div>
    );

  return (
    <div className="ab3d">
      <div ref={host} className="ab3d-stage" role="img" aria-label={label}>
        <svg ref={svg} className="ab3d-labels" aria-hidden>
          {ABOUT_LAYERS.map((L, i) => (
            <g key={L.id} data-l={i} style={{ opacity: 0 }}>
              <line className="ma-leader" />
              <circle r={2.6} style={{ fill: L.col }} />
              <text className="ab3d-label">
                <tspan className="ab3d-name" style={{ fill: L.col }}>{L.name}</tspan>
                <tspan className="ab3d-line" dx={8}>{L.line}</tspan>
              </text>
            </g>
          ))}
          <g data-l="house" style={{ opacity: 0 }}>
            <text className="ab3d-house" textAnchor="middle">your house</text>
          </g>
        </svg>
        {!reduced && ok && (
          <button type="button" className="model-scene-btn" onClick={toggle} aria-pressed={!playing}>
            {playing ? "Pause" : "Play"}
          </button>
        )}
      </div>
    </div>
  );
}
