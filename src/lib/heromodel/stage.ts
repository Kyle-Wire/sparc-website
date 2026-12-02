// The "architect's model" hero: an alternative to the time-lapse
// (src/lib/timelapse/engine.ts), built for Kyle to compare side by side
// (2 Dec 2026: "I LOVE everything about it but would love to see another
// version. Impress me ... Break rules").
//
// The rule it breaks: the time-lapse is an illustration, and the page says so.
// This one is not. Every building, tree, street, contour, drop of water, colour
// of heat and streak of wind comes from the worked example's sample block
// (public/example/sample-a/, built by scripts/example/build-sample-a.py from
// Climate Home Inspection's evidence for PHL-POC-001):
//   buildings   Overture Maps footprints and heights (ODbL)
//   trees       Meta and WRI canopy height, read off base-light.png's canopy
//   ground      USGS 3DEP 1 m bare earth (dem.png)
//   flood       FloodSim peak depth for six design storms (flood-0..5.png)
//   heat        HeatSim feels-like (PET) at 11:00, 15:00, 19:00 (pet-0..2.png)
//   wind        WindSim street wind share for Sandy, 30 Oct 2012 (wind.png, arrows)
// Fire has no run for this block (a city block is a low wildfire area), so the
// fire beat draws no result: it traces the base of every wall, the zone where
// embers catch, and says why.
//
// The look is the What If playground's (src/components/playground/Lot3D.tsx):
// warm white massing on a dark-sided plinth, soft sun with real shadows, colour
// only where it carries a result. The camera makes one slow orbit per loop and
// tilts with the page's scroll and the pointer.
//
// Performance: three.js is imported only when the hero mounts. Buildings are one
// merged mesh, trees one instanced mesh, particles one line buffer; the rise,
// relief and night windows run in the shaders. Phones get a coarser ground, fewer
// trees and particles, a smaller shadow map and pixel ratio 1.5; slow frames drop
// the pixel ratio further. The caller stops the clock off screen.

import type * as THREEtypes from "three";

type T3 = typeof THREEtypes;

export type BeatId = "rise" | "ground" | "flood" | "heat" | "wind" | "fire" | "night";

export interface Beat {
  id: BeatId;
  label: string;
  t0: number;
  t1: number;
  /** the moment shown when motion is reduced */
  still: number;
}

const BEATS_RAW: [BeatId, string, number, number, number][] = [
  ["rise", "The block", 0, 4.5, 4.2],
  ["ground", "Ground", 4.5, 10, 8.6],
  ["flood", "Flood", 10, 19, 17.6],
  ["heat", "Heat", 19, 27.5, 23.2],
  ["wind", "Wind", 27.5, 34, 32.5],
  ["fire", "Fire", 34, 39, 37.6],
  ["night", "Night", 39, 43, 40.6],
];
export const LOOP = 43;
export const BEATS: Beat[] = BEATS_RAW.map(([id, label, t0, t1, still]) => ({ id, label, t0, t1, still }));

export function beatAt(t: number): number {
  const u = ((t % LOOP) + LOOP) % LOOP;
  for (let i = 0; i < BEATS.length; i++) if (u < BEATS[i].t1) return i;
  return BEATS.length - 1;
}

/** What the overlay says right now. Every figure is from scene.json. */
export interface Reading {
  beat: BeatId;
  line: string;
  sub: string;
  legend: { colours: string[]; labels: string[] } | null;
}

interface SceneJson {
  nx: number;
  ny: number;
  hx: number;
  hy: number;
  zbase: number;
  dem: { lo: number; hi: number };
  buildings: { r: [number, number][]; h: [number, number][][]; z0: number; ht: number }[];
  flood: { storm: string; max_cm: number; wet_share: number }[];
  heat: { hour: string; air: number }[];
  wind: { storm: string; date: string; dir: number; gust10: number; mean10: number; edges: number[]; colours: string[]; arrows: [number, number, number, number][] };
  legends: { flood: { colours: string[]; labels: string[] }; heat: { colours: string[]; labels: string[] } };
}

const DATA = "/example/sample-a";

/* ---------------------------------------------------------------- helpers */

const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const env = (t: number, a: number, b: number, up: number, down: number) => Math.min(smooth(a, a + up, t), 1 - smooth(b - down, b, t));
const hex = (h: string) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const cmToIn = (cm: number) => Math.round(cm / 2.54);
const cToF = (c: number) => Math.round((c * 9) / 5 + 32);
const mToFt = (m: number) => Math.round(m * 3.281);

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = s;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

async function pixels(url: string, grey: boolean): Promise<Uint8ClampedArray> {
  const blob = await (await fetch(url)).blob();
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(blob, { colorSpaceConversion: "none", premultiplyAlpha: "none" });
  } catch {
    bmp = await createImageBitmap(blob);
  }
  const c = document.createElement("canvas");
  c.width = bmp.width;
  c.height = bmp.height;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(bmp, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  if (!grey) return d;
  const out = new Uint8ClampedArray(c.width * c.height);
  for (let q = 0; q < out.length; q++) out[q] = d[q * 4];
  return out;
}

/**
 * Sun position (NOAA's simple formulas), for the heat beat's three hours.
 * Philadelphia, 39.94 N 75.16 W, late July (day 210), clock in EDT.
 * Returns azimuth from north (deg, clockwise) and elevation (deg).
 */
function sunAt(hourEDT: number): [number, number] {
  const lat = (39.94 * Math.PI) / 180;
  const N = 210;
  const g = ((2 * Math.PI) / 365) * (N - 1 + (hourEDT + 4 - 12) / 24);
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g);
  const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const tst = (hourEDT - 1) * 60 + eqt + 4 * -75.16 + 300; // true solar time, minutes
  const ha = ((tst / 4 - 180) * Math.PI) / 180;
  const cosZ = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(ha);
  const zen = Math.acos(clamp(cosZ, -1, 1));
  let az = Math.acos(clamp((Math.sin(lat) * Math.cos(zen) - Math.sin(decl)) / (Math.cos(lat) * Math.sin(zen)), -1, 1));
  az = ha > 0 ? Math.PI + az : Math.PI - az;
  return [(az * 180) / Math.PI, 90 - (zen * 180) / Math.PI];
}

/* ------------------------------------------------------------ the stage */

export interface StageOptions {
  onBeat?: (i: number) => void;
  onReading?: (r: Reading) => void;
  onReady?: () => void;
  /** 0 at rest, 1 when the hero has scrolled away; tilts the camera. */
  scroll?: () => number;
}

export class HeroStage {
  private host: HTMLElement;
  private opts: StageOptions;
  private disposed = false;
  private running = false;
  private raf = 0;
  private last = 0;
  private t = 0;
  private beat = -1;
  private readingKey = "";
  private pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  private slow = 0;
  private pr = 1;
  private phone = false;
  private frameFn: ((t: number, dt: number) => void) | null = null;
  private resizeFn: (() => void) | null = null;
  private destroyFn: (() => void) | null = null;
  private onMove = (e: PointerEvent) => {
    const r = this.host.getBoundingClientRect();
    this.pointer.x = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1.5, 1.5);
    this.pointer.y = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1.5, 1.5);
  };
  ready: Promise<void>;

  constructor(host: HTMLElement, opts: StageOptions = {}) {
    this.host = host;
    this.opts = opts;
    this.phone = Math.min(window.innerWidth, window.innerHeight) < 600 || (navigator.hardwareConcurrency ?? 8) <= 4;
    this.ready = this.build();
  }

  /* -------- clock */

  start() {
    if (this.running || this.disposed) return;
    this.running = true;
    this.last = performance.now();
    const tick = (now: number) => {
      if (!this.running) return;
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      this.t = (this.t + dt) % LOOP;
      this.adapt(dt);
      this.frame(dt);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  /** Jump to a moment. Particles are warmed up so a still shows streaks, not dots. */
  setTime(t: number, warm = 0) {
    this.t = ((t % LOOP) + LOOP) % LOOP;
    for (let k = 0; k < warm; k++) this.frame(1 / 30, true);
    this.frame(0);
  }

  /** Step the clock by a fixed amount and draw: for recordings. */
  advance(dt: number) {
    this.t = (this.t + dt) % LOOP;
    this.frame(dt);
  }

  get time() {
    return this.t;
  }

  resize() {
    this.resizeFn?.();
  }

  destroy() {
    this.disposed = true;
    this.stop();
    this.host.removeEventListener("pointermove", this.onMove);
    this.destroyFn?.();
  }

  private adapt(dt: number) {
    // a quarter second of slow frames drops the pixel ratio a step
    this.slow = dt > 1 / 32 ? this.slow + dt : Math.max(0, this.slow - dt * 0.5);
    if (this.slow > 0.25 && this.pr > 1) {
      this.pr = Math.max(1, this.pr - 0.25);
      this.slow = 0;
      this.resizeFn?.();
    }
  }

  private frame(dt: number, quiet = false) {
    if (!this.frameFn) return;
    this.frameFn(this.t, dt);
    if (quiet) return;
    const b = beatAt(this.t);
    if (b !== this.beat) {
      this.beat = b;
      this.opts.onBeat?.(b);
    }
  }

  private emit(r: Reading) {
    const key = r.line + "|" + r.sub;
    if (key === this.readingKey) return;
    this.readingKey = key;
    this.opts.onReading?.(r);
  }

  /* -------- build */

  private async build() {
    const THREE: T3 = await import("three");
    const S: SceneJson = await (await fetch(`${DATA}/scene.json`)).json();
    const [demG, base, wind, ...rest] = await Promise.all([
      pixels(`${DATA}/dem.png`, true),
      pixels(`${DATA}/base-light.png`, false),
      pixels(`${DATA}/wind.png`, false),
      ...S.flood.map((_, q) => pixels(`${DATA}/flood-${q}.png`, true)),
      ...S.heat.map((_, q) => pixels(`${DATA}/pet-${q}.png`, true)),
    ]);
    if (this.disposed) return;
    const flood = rest.slice(0, 6);
    const pet = rest.slice(6, 9);
    const { nx: NX, ny: NY, hx: HX, hy: HY, zbase: Z0 } = S;
    const NN = NX * NY;
    const phone = this.phone;

    const dem = new Float32Array(NN);
    for (let q = 0; q < NN; q++) dem[q] = S.dem.lo + (demG[q] / 255) * (S.dem.hi - S.dem.lo);
    // world: x east, z south (north is -z), y up; row 0 of every raster is the north edge
    const cell = (x: number, z: number) => {
      const j = clamp(Math.round(x + HX), 0, NX - 1), i = clamp(Math.round(z + HY), 0, NY - 1);
      return i * NX + j;
    };
    const ground = (x: number, z: number) => dem[cell(x, z)] - Z0;
    const roof = (x: number, z: number) => pet[0][cell(x, z)] === 255;

    /* renderer */
    const renderer = new THREE.WebGLRenderer({ antialias: !phone, powerPreference: "high-performance" });
    this.pr = Math.min(window.devicePixelRatio || 1, phone ? 1.5 : 2);
    renderer.setPixelRatio(this.pr);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.domElement.className = "hm-gl";
    this.host.prepend(renderer.domElement);

    const scene = new THREE.Scene();
    const sky = new THREE.Color("#ebebea");
    scene.background = sky;
    const camera = new THREE.PerspectiveCamera(30, 1, 5, 6000);

    const hemi = new THREE.HemisphereLight(0xffffff, 0xb8b0a2, 1.7);
    const sun = new THREE.DirectionalLight(0xfff3e2, 2.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -HX * 1.15, right: HX * 1.15, top: HY * 1.15, bottom: -HY * 1.15, near: 10, far: 2600 });
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.6;
    scene.add(hemi, sun, sun.target);

    /* data textures, packed four rasters to a texture */
    const pack = (chs: ((q: number) => number)[]) => {
      const d = new Uint8Array(NN * 4);
      for (let q = 0; q < NN; q++) for (let c = 0; c < 4; c++) d[q * 4 + c] = chs[c] ? chs[c](q) : 0;
      const tx = new THREE.DataTexture(d, NX, NY, THREE.RGBAFormat);
      tx.magFilter = THREE.LinearFilter;
      tx.minFilter = THREE.LinearFilter;
      tx.needsUpdate = true;
      return tx;
    };
    const windCols = S.wind.colours.map((h) => hex(h).map((v) => v * 255));
    const windCls = (q: number) => {
      if (wind[q * 4 + 3] < 40) return 0;
      let best = 0, bd = 1e9;
      windCols.forEach(([r, g, b], c) => {
        const dd = (wind[q * 4] - r) ** 2 + (wind[q * 4 + 1] - g) ** 2 + (wind[q * 4 + 2] - b) ** 2;
        if (dd < bd) {
          bd = dd;
          best = c;
        }
      });
      return Math.round(((best + 1) / 5) * 255);
    };
    const tA = pack([(q) => flood[0][q], (q) => flood[1][q], (q) => flood[2][q], (q) => flood[3][q]]);
    const tB = pack([(q) => flood[4][q], (q) => flood[5][q], (q) => pet[0][q], (q) => pet[1][q]]);
    // a smoothed copy of the ground for contours: 1 m lidar draws every kerb as a ring
    const demS = (() => {
      const a = Float32Array.from(demG), b = new Float32Array(NN);
      const R = 6;
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < NY; i++) {
          let acc = 0;
          for (let j = -R; j <= R; j++) acc += a[i * NX + clamp(j, 0, NX - 1)];
          for (let j = 0; j < NX; j++) {
            b[i * NX + j] = acc / (2 * R + 1);
            acc += a[i * NX + clamp(j + R + 1, 0, NX - 1)] - a[i * NX + clamp(j - R, 0, NX - 1)];
          }
        }
        for (let j = 0; j < NX; j++) {
          let acc = 0;
          for (let i = -R; i <= R; i++) acc += b[clamp(i, 0, NY - 1) * NX + j];
          for (let i = 0; i < NY; i++) {
            a[i * NX + j] = acc / (2 * R + 1);
            acc += b[clamp(i + R + 1, 0, NY - 1) * NX + j] - b[clamp(i - R, 0, NY - 1) * NX + j];
          }
        }
      }
      return a;
    })();
    const tD = (() => {
      const d = new Uint16Array(NN);
      for (let q = 0; q < NN; q++) d[q] = THREE.DataUtils.toHalfFloat(S.dem.lo + (demS[q] / 255) * (S.dem.hi - S.dem.lo));
      const tx = new THREE.DataTexture(d, NX, NY, THREE.RedFormat, THREE.HalfFloatType);
      tx.magFilter = THREE.LinearFilter;
      tx.minFilter = THREE.LinearFilter;
      tx.needsUpdate = true;
      return tx;
    })();
    const tC = pack([(q) => pet[2][q], (q) => demS[q], (q) => (pet[0][q] === 255 ? 255 : 0), windCls]);
    // the base map: hillshade and canopy, pulled toward the model's warm white
    const baseTx = (() => {
      const d = new Uint8Array(NN * 4);
      for (let q = 0; q < NN; q++) {
        const r = base[q * 4], g = base[q * 4 + 1], b = base[q * 4 + 2];
        const leaf = g > r + 12 ? 1 : 0;
        const l = (r + g + b) / 3;
        d[q * 4] = leaf ? 196 : lerp(244, l + 18, 0.55);
        d[q * 4 + 1] = leaf ? 208 : lerp(240, l + 16, 0.55);
        d[q * 4 + 2] = leaf ? 182 : lerp(232, l + 10, 0.55);
        d[q * 4 + 3] = 255;
      }
      const tx = new THREE.DataTexture(d, NX, NY, THREE.RGBAFormat);
      tx.colorSpace = THREE.SRGBColorSpace;
      tx.magFilter = THREE.LinearFilter;
      tx.minFilter = THREE.LinearFilter;
      tx.needsUpdate = true;
      return tx;
    })();

    const U = {
      uTime: { value: 0 },
      uExag: { value: 1 },
      uRise: { value: 1 },
      uSquash: { value: 1 },
      uFloodK: { value: 0 },
      uFloodA: { value: 0 },
      uPetK: { value: 0 },
      uPetA: { value: 0 },
      uWindA: { value: 0 },
      uContourA: { value: 0 },
      uScan: { value: 0 },
      uNight: { value: 0 },
      uHX: { value: HX },
      uHY: { value: HY },
      uDemLo: { value: S.dem.lo },
      uDemHi: { value: S.dem.hi },
      tA: { value: tA },
      tB: { value: tB },
      tC: { value: tC },
      tD: { value: tD },
    };
    const fc = S.legends.flood.colours.map(hex), hc = S.legends.heat.colours.map(hex), wc = S.wind.colours.map(hex);
    const v3 = (c: number[]) => `vec3(${c.map((x) => x.toFixed(4)).join(",")})`;

    /* ground: a relief mesh over the 1 m rasters */
    const step = phone ? 4 : 2;
    const gx = Math.floor((NX - 1) / step) + 1, gy = Math.floor((NY - 1) / step) + 1;
    const tg = new THREE.PlaneGeometry(2 * HX, 2 * HY, gx - 1, gy - 1);
    tg.rotateX(-Math.PI / 2);
    const tp = tg.attributes.position;
    for (let i = 0; i < gy; i++) for (let j = 0; j < gx; j++) tp.setY(i * gx + j, dem[Math.min(i * step, NY - 1) * NX + Math.min(j * step, NX - 1)] - Z0);
    tg.computeVertexNormals();
    const groundMat = new THREE.MeshLambertMaterial({ map: baseTx });
    groundMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uExag;\nvarying vec3 vW;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvW = transformed;\ntransformed.y *= uExag;");
      sh.fragmentShader = sh.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
uniform sampler2D tA, tB, tC, tD;
uniform float uFloodK, uFloodA, uPetK, uPetA, uWindA, uContourA, uScan, uHX, uHY, uDemLo, uDemHi, uTime, uNight;
varying vec3 vW;
float pick4(vec4 v, float k) { return k < 0.5 ? v.r : k < 1.5 ? v.g : k < 2.5 ? v.b : v.a; }
vec3 ramp5(vec3 c0, vec3 c1, vec3 c2, vec3 c3, vec3 c4, float t0, float t1, float t2, float t3, float x) {
  vec3 c = mix(c0, c1, smoothstep(t0 - 1.5, t0 + 1.5, x));
  c = mix(c, c2, smoothstep(t1 - 1.5, t1 + 1.5, x));
  c = mix(c, c3, smoothstep(t2 - 1.5, t2 + 1.5, x));
  return mix(c, c4, smoothstep(t3 - 1.5, t3 + 1.5, x));
}
float floodAt(vec4 a, vec4 b, float k) { return (k < 3.5 ? pick4(a, k) : (k < 4.5 ? b.r : b.g)) * 255.0; }
float petAt(vec4 b, vec4 c, float k) { return (k < 0.5 ? b.b : k < 1.5 ? b.a : c.r) * 255.0; }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`,
        )
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
vec2 tuv = vec2((vW.x + uHX) / (2.0 * uHX), (vW.z + uHY) / (2.0 * uHY));
vec4 A = texture2D(tA, tuv), B = texture2D(tB, tuv), C = texture2D(tC, tuv);
float isRoof = step(0.5, C.b);
// ground: relief tint and contours every metre (on a smoothed copy), revealed by a scan line
float h = texture2D(tD, tuv).r;
float hn = (h - uDemLo) / (uDemHi - uDemLo);
float scan = smoothstep(uScan - 0.04, uScan, 1.0 - tuv.y);
vec3 hyps = mix(vec3(0.95, 0.93, 0.86), vec3(0.74, 0.52, 0.32), hn);
diffuseColor.rgb = mix(diffuseColor.rgb, hyps, uContourA * 0.9 * (1.0 - scan));
float ch = h;
float fw = max(fwidth(ch), 0.004);
float cl = 1.0 - smoothstep(0.0, fw * 1.6, abs(fract(ch - 0.5) - 0.5));
float major = 1.0 - smoothstep(0.0, fw * 2.0, abs(fract(ch / 5.0 - 0.5) - 0.5) * 5.0);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.26, 0.13), uContourA * (1.0 - scan) * max(cl * 0.8, major));
float front = exp(-pow((1.0 - tuv.y - uScan) / 0.012, 2.0)) * uContourA;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.79, 0.57, 0.35), front * 0.8);
// flood: peak depth, blended between neighbouring storms
float k0 = floor(uFloodK), k1 = min(k0 + 1.0, 5.0), kf = uFloodK - k0;
float dep = mix(floodAt(A, B, k0), floodAt(A, B, k1), kf);
float wet = smoothstep(4.0, 7.0, dep) * uFloodA * (1.0 - isRoof);
vec3 fcol = ramp5(${v3(fc[0])}, ${v3(fc[1])}, ${v3(fc[2])}, ${v3(fc[3])}, ${v3(fc[4])}, 10.0, 15.0, 30.0, 50.0, dep);
float rip = hash(floor(vW.xz * 0.9 + vec2(uTime * 1.7, uTime * 0.6)));
fcol += vec3(0.10) * step(0.985, rip) * wet;
diffuseColor.rgb *= mix(1.0, 0.86, uFloodA);
diffuseColor.rgb = mix(diffuseColor.rgb, fcol, wet * 0.96);
// heat: feels-like (PET), blended between the three hours; roofs are not drawn
float p0 = floor(uPetK), p1 = min(p0 + 1.0, 2.0), pf = uPetK - p0;
float pv = mix(petAt(B, C, p0), petAt(B, C, p1), pf);
vec3 hcol = ramp5(${v3(hc[0])}, ${v3(hc[1])}, ${v3(hc[2])}, ${v3(hc[3])}, ${v3(hc[4])}, 35.0, 41.0, 47.0, 53.0, pv);
diffuseColor.rgb = mix(diffuseColor.rgb, hcol, uPetA * 0.88 * (1.0 - isRoof) * step(pv, 200.0));
// wind: share of the open wind at head height, faint under the streaks
float ws = C.a * 5.0;
vec3 wcol = ramp5(${v3(wc[0])}, ${v3(wc[1])}, ${v3(wc[2])}, ${v3(wc[3])}, ${v3(wc[4])}, 1.5, 2.5, 3.5, 4.5, ws);
diffuseColor.rgb = mix(diffuseColor.rgb, wcol, uWindA * 0.7 * step(0.5, ws));
diffuseColor.rgb *= mix(1.0, 0.55, uNight);`,
        );
    };
    const groundMesh = new THREE.Mesh(tg, groundMat);
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    /* the plinth's sides: a dark cut through the ground, as on the playground */
    {
      const pos: number[] = [];
      const edge = (pts: [number, number][]) => {
        for (let k = 0; k < pts.length - 1; k++) {
          const [x0, z0] = pts[k], [x1, z1] = pts[k + 1];
          const y0 = ground(x0, z0), y1 = ground(x1, z1), b = -14;
          pos.push(x0, y0, z0, x0, b, z0, x1, y1, z1, x1, y1, z1, x0, b, z0, x1, b, z1);
        }
      };
      const n = 120, line = (a: [number, number], b: [number, number]) => Array.from({ length: n + 1 }, (_, k) => [lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)] as [number, number]);
      edge(line([-HX, HY], [HX, HY]));
      edge(line([HX, HY], [HX, -HY]));
      edge(line([HX, -HY], [-HX, -HY]));
      edge(line([-HX, -HY], [-HX, HY]));
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      const m = new THREE.MeshLambertMaterial({ color: 0x2a2320, side: THREE.DoubleSide });
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uExag = U.uExag;
        sh.vertexShader = sh.vertexShader
          .replace("#include <common>", "#include <common>\nuniform float uExag;")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\nif (transformed.y > -13.0) transformed.y *= uExag;");
      };
      scene.add(new THREE.Mesh(g, m));
    }

    /* a soft shadow under the floating model */
    {
      const c = document.createElement("canvas");
      c.width = c.height = 128;
      const g = c.getContext("2d")!;
      const gr = g.createRadialGradient(64, 64, 8, 64, 64, 64);
      gr.addColorStop(0, "rgba(40,30,20,0.42)");
      gr.addColorStop(1, "rgba(40,30,20,0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, 128, 128);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(HX * 3.0, HY * 3.0), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
      m.rotateX(-Math.PI / 2);
      m.position.y = -60;
      scene.add(m);
    }

    /* buildings: one merged mesh; each knows its base height and when it rises */
    const SWEEP = (x: number, z: number) => clamp(((x + HX) / (2 * HX)) * 0.7 + ((z + HY) / (2 * HY)) * 0.3);
    const bpos: number[] = [], bbase: number[] = [], bdel: number[] = [];
    const lpos: number[] = [], lbase: number[] = [], ldel: number[] = [];
    const ring: number[] = [], ringBase: number[] = [], ringD: number[] = [];
    const wdir = ((S.wind.dir + 180) * Math.PI) / 180; // the way the wind blows toward
    const wx = Math.sin(wdir), wz = Math.cos(wdir); // east, south components
    const projs: number[] = [];
    for (const b of S.buildings) {
      const sh = new THREE.Shape(b.r.map(([e, n]) => new THREE.Vector2(e, n)));
      for (const h of b.h) sh.holes.push(new THREE.Path(h.map(([e, n]) => new THREE.Vector2(e, n))));
      const ht = b.ht + 0.4;
      const g = new THREE.ExtrudeGeometry(sh, { depth: ht, bevelEnabled: false });
      g.rotateX(-Math.PI / 2);
      const base0 = b.z0 - Z0;
      g.translate(0, base0 - 0.4, 0);
      let cx = 0, cz = 0;
      for (const [e, n] of b.r) {
        cx += e;
        cz -= n;
      }
      cx /= b.r.length;
      cz /= b.r.length;
      const del = SWEEP(cx, cz) * 0.75 + (b.ht > 14 ? 0.08 : 0);
      const p = g.attributes.position.array as Float32Array;
      for (let k = 0; k < p.length; k++) bpos.push(p[k]);
      for (let k = 0; k < p.length / 3; k++) {
        bbase.push(base0);
        bdel.push(del);
      }
      g.dispose();
      // outline: vertical corners and the roof edge
      const r = b.r;
      for (let k = 0; k < r.length; k++) {
        const [e0, n0] = r[k], [e1, n1] = r[(k + 1) % r.length];
        lpos.push(e0, base0 + ht - 0.4, -n0, e1, base0 + ht - 0.4, -n1);
        lpos.push(e0, base0 - 0.4, -n0, e0, base0 + ht - 0.4, -n0);
        for (let q = 0; q < 4; q++) {
          lbase.push(base0);
          ldel.push(del);
        }
        // the base of the wall, for the fire beat
        // a band 1.5 m (5 ft) either side of the wall's base, flat on the ground
        const L = Math.hypot(e1 - e0, n1 - n0) || 1, ox = (-(-n1 + n0) / L) * 1.5, oz = ((e1 - e0) / L) * 1.5;
        const x0 = e0, z0 = -n0, x1 = e1, z1 = -n1;
        ring.push(x0 - ox, 0, z0 - oz, x1 - ox, 0, z1 - oz, x1 + ox, 0, z1 + oz, x0 - ox, 0, z0 - oz, x1 + ox, 0, z1 + oz, x0 + ox, 0, z0 + oz);
        const d0 = x0 * wx + z0 * wz, d1 = x1 * wx + z1 * wz;
        for (const d of [d0, d1, d1, d0, d1, d0]) {
          ringBase.push(base0);
          ringD.push(d);
        }
        projs.push(d0);
      }
    }
    // the ember front's coordinate: 0 upwind to 1 downwind
    const dmin = Math.min(...projs), dmax = Math.max(...projs);
    for (let k = 0; k < ringD.length; k++) ringD[k] = (ringD[k] - dmin) / (dmax - dmin);

    const riseVS = `
float rr = clamp((uRise - aDelay) / 0.25, 0.0, 1.0);
rr = rr * rr * (3.0 - 2.0 * rr);
transformed.y = aBase * uExag + (transformed.y - aBase) * max(rr * uSquash, 0.001);`;
    const injectRise = (sh: { uniforms: Record<string, unknown>; vertexShader: string }, extra = "") => {
      sh.uniforms.uRise = U.uRise;
      sh.uniforms.uExag = U.uExag;
      sh.uniforms.uSquash = U.uSquash;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float aBase;\nattribute float aDelay;\nuniform float uRise, uExag, uSquash;" + (extra ? "\nvarying vec3 vWP;\nvarying vec3 vWN;" : ""))
        .replace("#include <begin_vertex>", "#include <begin_vertex>" + riseVS + (extra ? "\nvWP = transformed; vWN = normal;" : ""));
    };
    const bg = new THREE.BufferGeometry();
    bg.setAttribute("position", new THREE.Float32BufferAttribute(bpos, 3));
    bg.setAttribute("aBase", new THREE.Float32BufferAttribute(bbase, 1));
    bg.setAttribute("aDelay", new THREE.Float32BufferAttribute(bdel, 1));
    bg.computeVertexNormals();
    const bmat = new THREE.MeshLambertMaterial({ color: 0xf6f3ec });
    bmat.onBeforeCompile = (sh) => {
      injectRise(sh, "world");
      sh.uniforms.uNight = U.uNight;
      // night: lit windows on the walls, a few to a floor, never on roofs
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uNight;\nvarying vec3 vWP;\nvarying vec3 vWN;\nfloat hh(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }")
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
if (uNight > 0.01 && abs(vWN.y) < 0.3) {
  float along = abs(vWN.x) > 0.5 ? vWP.z : vWP.x;
  vec2 win = vec2(floor(along / 2.2), floor(vWP.y / 3.1));
  vec2 f = vec2(fract(along / 2.2), fract(vWP.y / 3.1));
  float pane = step(0.25, f.x) * step(f.x, 0.75) * step(0.3, f.y) * step(f.y, 0.75);
  float lit = step(0.72, hh(win + floor(vWP.xz / 40.0)));
  totalEmissiveRadiance += vec3(1.0, 0.6, 0.25) * pane * lit * uNight * 0.9;
}`,
        );
    };
    const bmesh = new THREE.Mesh(bg, bmat);
    bmesh.castShadow = true;
    bmesh.receiveShadow = true;
    const depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    depthMat.onBeforeCompile = (sh) => injectRise(sh);
    bmesh.customDepthMaterial = depthMat;
    scene.add(bmesh);

    let lines: THREEtypes.LineSegments | null = null;
    if (!phone) {
      const lg = new THREE.BufferGeometry();
      lg.setAttribute("position", new THREE.Float32BufferAttribute(lpos, 3));
      lg.setAttribute("aBase", new THREE.Float32BufferAttribute(lbase, 1));
      lg.setAttribute("aDelay", new THREE.Float32BufferAttribute(ldel, 1));
      const lm = new THREE.LineBasicMaterial({ color: 0x8a8076, transparent: true, opacity: 0.4 });
      lm.onBeforeCompile = (sh) => injectRise(sh);
      lines = new THREE.LineSegments(lg, lm);
      scene.add(lines);
    }

    /* the base of every wall, lit by the ember front in the fire beat */
    const ringMat = new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uExag: U.uExag, uSweep: { value: 0 }, uA: { value: 0 } },
      vertexShader: `attribute float aBase; attribute float aD; uniform float uExag; varying float vD;
void main() { vec3 p = position; p.y = aBase * uExag + 0.5; vD = aD; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `uniform float uSweep, uA; varying float vD;
void main() {
  float behind = 1.0 - smoothstep(uSweep - 0.02, uSweep, vD);
  float front = exp(-pow((uSweep - vD) / 0.035, 2.0));
  vec3 c = mix(vec3(1.0, 0.36, 0.08), vec3(1.0, 0.85, 0.45), front);
  gl_FragColor = vec4(c, uA * (behind * 0.55 + front * 1.2));
}`,
    });
    const rg = new THREE.BufferGeometry();
    rg.setAttribute("position", new THREE.Float32BufferAttribute(ring, 3));
    rg.setAttribute("aBase", new THREE.Float32BufferAttribute(ringBase, 1));
    rg.setAttribute("aD", new THREE.Float32BufferAttribute(ringD, 1));
    const ringLines = new THREE.Mesh(rg, ringMat);
    ringLines.visible = false;
    scene.add(ringLines);

    /* trees: soft foam balls where the canopy map says there are trees */
    const trees: { x: number; z: number; y: number; r: number; d: number }[] = [];
    {
      const R = rng(7);
      const sp = phone ? 10 : 7;
      for (let z = -HY + 3; z < HY - 3; z += sp)
        for (let x = -HX + 3; x < HX - 3; x += sp) {
          const jx = x + (R() - 0.5) * sp * 0.8, jz = z + (R() - 0.5) * sp * 0.8;
          const q = cell(jx, jz);
          const r = base[q * 4], g = base[q * 4 + 1];
          if (g > r + 12 && !roof(jx, jz)) trees.push({ x: jx, z: jz, y: ground(jx, jz), r: 2.6 + R() * 1.8, d: SWEEP(jx, jz) * 0.75 + 0.12 });
        }
    }
    const treeMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, phone ? 0 : 1), new THREE.MeshLambertMaterial({ color: 0x93ab78, flatShading: true }), Math.max(1, trees.length));
    treeMesh.castShadow = true;
    treeMesh.receiveShadow = true;
    scene.add(treeMesh);
    const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3();
    let treeKey = "";
    const placeTrees = (rise: number, exag: number, squash: number) => {
      const key = rise.toFixed(3) + exag.toFixed(3) + squash.toFixed(3);
      if (key === treeKey) return;
      treeKey = key;
      trees.forEach((t, i) => {
        const g = smooth(t.d, t.d + 0.25, rise) * squash;
        const s = t.r * Math.max(g, 0.001);
        m4.compose(p3.set(t.x, t.y * exag + t.r * 1.5 * g, t.z), q4, s3.set(s, s * 0.9, s));
        treeMesh.setMatrixAt(i, m4);
      });
      treeMesh.instanceMatrix.needsUpdate = true;
    };

    /* the wind field: arrows binned on their 12 m grid, gaps filled from neighbours */
    const G = 12, WX = Math.ceil((2 * HX) / G) + 1, WZ = Math.ceil((2 * HY) / G) + 1;
    const fu = new Float32Array(WX * WZ), fv = new Float32Array(WX * WZ), fn = new Uint8Array(WX * WZ);
    for (const [e, n, de, dn] of S.wind.arrows) {
      const i = Math.round((e + HX) / G), k = Math.round((-n + HY) / G);
      if (i < 0 || k < 0 || i >= WX || k >= WZ) continue;
      fu[k * WX + i] = de;
      fv[k * WX + i] = -dn; // south-positive
      fn[k * WX + i] = 1;
    }
    for (let pass = 0; pass < 3; pass++) {
      const nu = fu.slice(), nv = fv.slice(), nn = fn.slice();
      for (let k = 0; k < WZ; k++)
        for (let i = 0; i < WX; i++) {
          if (fn[k * WX + i]) continue;
          let su = 0, sv = 0, c = 0;
          for (let dk = -1; dk <= 1; dk++)
            for (let di = -1; di <= 1; di++) {
              const ii = i + di, kk = k + dk;
              if (ii < 0 || kk < 0 || ii >= WX || kk >= WZ || !fn[kk * WX + ii]) continue;
              su += fu[kk * WX + ii];
              sv += fv[kk * WX + ii];
              c++;
            }
          if (c) {
            nu[k * WX + i] = (su / c) * 0.6;
            nv[k * WX + i] = (sv / c) * 0.6;
            nn[k * WX + i] = 1;
          }
        }
      fu.set(nu);
      fv.set(nv);
      fn.set(nn);
    }
    const field = (x: number, z: number): [number, number] => {
      const gi = clamp((x + HX) / G, 0, WX - 1.001), gk = clamp((z + HY) / G, 0, WZ - 1.001);
      const i = Math.floor(gi), k = Math.floor(gk), a = gi - i, b = gk - k;
      const id = (ii: number, kk: number) => kk * WX + ii;
      const u = lerp(lerp(fu[id(i, k)], fu[id(i + 1, k)], a), lerp(fu[id(i, k + 1)], fu[id(i + 1, k + 1)], a), b);
      const v = lerp(lerp(fv[id(i, k)], fv[id(i + 1, k)], a), lerp(fv[id(i, k + 1)], fv[id(i + 1, k + 1)], a), b);
      return [u, v];
    };

    /* particles: rain, wind streaks and embers share one line buffer */
    const NP = phone ? 700 : 2200;
    const px = new Float32Array(NP), py = new Float32Array(NP), pz = new Float32Array(NP), age = new Float32Array(NP), life = new Float32Array(NP);
    const pPos = new Float32Array(NP * 6), pCol = new Float32Array(NP * 8);
    const pg = new THREE.BufferGeometry();
    pg.setAttribute("position", new THREE.BufferAttribute(pPos, 3).setUsage(THREE.DynamicDrawUsage));
    pg.setAttribute("color", new THREE.BufferAttribute(pCol, 4).setUsage(THREE.DynamicDrawUsage));
    const pMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
    const parts = new THREE.LineSegments(pg, pMat);
    parts.frustumCulled = false;
    scene.add(parts);
    const PR = rng(11);
    const upwind = (): [number, number] => {
      // a point along the upwind edges, or anywhere, so the field fills quickly
      if (PR() < 0.5) return [(PR() * 2 - 1) * HX, (PR() * 2 - 1) * HY];
      return PR() < Math.abs(wx) / (Math.abs(wx) + Math.abs(wz)) ? [-Math.sign(wx) * HX * 0.98, (PR() * 2 - 1) * HY] : [(PR() * 2 - 1) * HX, -Math.sign(wz) * HY * 0.98];
    };
    const spawn = (k: number, mode: number) => {
      let x = 0, z = 0;
      for (let tries = 0; tries < 6; tries++) {
        [x, z] = mode === 0 ? [(PR() * 2 - 1) * HX, (PR() * 2 - 1) * HY] : upwind();
        if (!roof(x, z)) break;
      }
      px[k] = x;
      pz[k] = z;
      py[k] = mode === 0 ? 30 + PR() * 160 : ground(x, z) + 1.5 + PR() * (mode === 2 ? 3 : 1.5);
      age[k] = 0;
      life[k] = mode === 0 ? 9 : mode === 1 ? 2.5 + PR() * 2.5 : 1.8 + PR() * 2;
    };
    for (let k = 0; k < NP; k++) {
      spawn(k, 1);
      age[k] = PR() * life[k];
    }
    let pMode = -1;
    const stepParts = (dt: number, mode: number, alpha: number, exag: number) => {
      if (mode !== pMode) {
        for (let k = 0; k < NP; k++) {
          spawn(k, mode);
          age[k] = PR() * life[k];
        }
        pMode = mode;
      }
      const show = Math.round(NP * (mode === 0 ? 0.8 : mode === 1 ? 1 : 0.45));
      const speed = mode === 1 ? 110 : 40;
      for (let k = 0; k < NP; k++) {
        const o6 = k * 6, o8 = k * 8;
        if (k >= show || alpha <= 0.001) {
          pCol[o8 + 3] = pCol[o8 + 7] = 0;
          continue;
        }
        let tx = 0, ty = 0, tz = 0;
        if (mode === 0) {
          // rain: falls fast, leans with the storm's wind
          px[k] += wx * 8 * dt;
          pz[k] += wz * 8 * dt;
          py[k] -= 140 * dt;
          tx = -wx * 0.6;
          tz = -wz * 0.6;
          ty = 16;
          age[k] += dt;
          const gy = ground(px[k], pz[k]);
          if (py[k] < gy) {
            spawn(k, 0);
            py[k] = 180 + PR() * 20;
          }
        } else {
          const [u, v] = field(px[k], pz[k]);
          const s = Math.hypot(u, v);
          const vx = u * speed, vz = v * speed;
          px[k] += vx * dt;
          pz[k] += vz * dt;
          age[k] += dt;
          const gy = ground(px[k], pz[k]);
          if (mode === 2) py[k] = Math.max(py[k] + (6 + Math.sin(age[k] * 7 + k) * 5) * dt, gy + 1);
          else py[k] = gy + 3.5;
          const tl = mode === 1 ? 0.5 : 0.22;
          tx = -vx * tl;
          tz = -vz * tl;
          ty = mode === 2 ? -1.2 : 0;
          if (age[k] > life[k] || s < 0.02 || Math.abs(px[k]) > HX || Math.abs(pz[k]) > HY || roof(px[k], pz[k])) spawn(k, mode);
        }
        const yy = mode === 0 ? py[k] : py[k] * exag;
        pPos[o6] = px[k];
        pPos[o6 + 1] = yy;
        pPos[o6 + 2] = pz[k];
        pPos[o6 + 3] = px[k] + tx;
        pPos[o6 + 4] = yy + ty;
        pPos[o6 + 5] = pz[k] + tz;
        const fade = Math.min(1, age[k] * 3) * Math.min(1, (life[k] - age[k]) * 2);
        let r = 0.1, g = 0.2, b = 0.38, a = 0.9;
        if (mode === 0) [r, g, b, a] = [0.3, 0.38, 0.46, 0.7];
        if (mode === 2) {
          const c = age[k] / life[k];
          [r, g, b, a] = [1, lerp(0.75, 0.3, c), lerp(0.35, 0.05, c), 1];
        }
        pCol[o8] = r;
        pCol[o8 + 1] = g;
        pCol[o8 + 2] = b;
        pCol[o8 + 3] = a * alpha * (mode === 0 ? 1 : fade);
        pCol[o8 + 4] = r;
        pCol[o8 + 5] = g;
        pCol[o8 + 6] = b;
        pCol[o8 + 7] = 0;
      }
      pg.attributes.position.needsUpdate = true;
      pg.attributes.color.needsUpdate = true;
      pMat.blending = mode === 2 ? THREE.AdditiveBlending : THREE.NormalBlending;
    };

    /* where the camera leans in for the flood: the 80 m square holding the most water */
    let fxC = 0, fzC = 0;
    {
      const C10 = 10, cw = Math.floor(NX / C10), chh = Math.floor(NY / C10), sums = new Float32Array(cw * chh);
      for (let i = 0; i < NY; i += 2)
        for (let j = 0; j < NX; j += 2) {
          const d = flood[5][i * NX + j];
          if (d >= 5 && d < 255) sums[Math.min(chh - 1, Math.floor(i / C10)) * cw + Math.min(cw - 1, Math.floor(j / C10))] += d;
        }
      let best = -1;
      for (let a = 0; a + 8 <= chh; a++)
        for (let b = 0; b + 8 <= cw; b++) {
          let sum = 0;
          for (let da = 0; da < 8; da++) for (let db = 0; db < 8; db++) sum += sums[(a + da) * cw + b + db];
          if (sum > best) {
            best = sum;
            fzC = (a + 4) * C10 - HY;
            fxC = (b + 4) * C10 - HX;
          }
        }
    }

    /* camera keyframes: azimuth (deg, 0 = from the south), elevation, distance, target */
    type Key = [number, number, number, number, number, number]; // t, az, el, dist, tx, tz
    const KEYS: Key[] = [
      [0, -40, 26, 1.0, 0, 0],
      [4.5, -10, 24, 0.8, 0, 0],
      [9.5, 30, 30, 0.78, 0, 0],
      [14.5, 30, 38, 0.4, fxC, fzC],
      [18.5, 60, 42, 0.44, fxC * 0.8, fzC * 0.8],
      [21, 100, 46, 0.78, 0, 0],
      [27.5, 165, 56, 0.8, 0, 0],
      [33, 210, 66, 0.82, 0, 0],
      [38.5, 255, 38, 0.72, 0, 0],
      [43, 320, 26, 0.9, 0, 0],
    ];
    const camAt = (t: number): [number, number, number, number, number] => {
      let k = 0;
      while (k < KEYS.length - 2 && t >= KEYS[k + 1][0]) k++;
      const a = KEYS[k], b = KEYS[k + 1];
      const u = smooth(0, 1, (t - a[0]) / (b[0] - a[0]));
      return [lerp(a[1], b[1], u), lerp(a[2], b[2], u), lerp(a[3], b[3], u), lerp(a[4], b[4], u), lerp(a[5], b[5], u)];
    };

    const heatSun = S.heat.map((h) => sunAt(parseInt(h.hour, 10)));
    const setSun = (az: number, el: number) => {
      const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180, r = 1200;
      sun.position.set(Math.sin(a) * Math.cos(e) * r, Math.sin(e) * r, -Math.cos(a) * Math.cos(e) * r);
    };
    const C = (h: string) => new THREE.Color(h);
    const BG = { day: C("#ebebea"), storm: C("#d5d9dc"), hot: C("#f1ebe1"), dusk: C("#e9ddd2"), night: C("#151a26"), fire: C("#1d181b") };
    const tmp = new THREE.Color();

    /* the frame */
    const W = () => this.host.clientWidth || 1, H = () => this.host.clientHeight || 1;
    this.resizeFn = () => {
      renderer.setPixelRatio(this.pr);
      renderer.setSize(W(), H(), false);
      camera.aspect = W() / H();
      camera.updateProjectionMatrix();
    };
    this.resizeFn();
    this.host.addEventListener("pointermove", this.onMove, { passive: true });

    const fovT = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    this.frameFn = (t, dt) => {
      // envelopes for each beat
      const rise = Math.min(smooth(0.2, 3.6, t), 1 - smooth(41.2, 42.9, t));
      const contour = env(t, 4.7, 10.2, 0.8, 0.9);
      // the ground beat lowers every building to its footprint, so the bare earth shows
      const squash = 1 - 0.96 * env(t, 4.6, 10.3, 1.2, 1.3);
      const exag = 1 + 3 * env(t, 4.9, 10.4, 1.4, 1.2);
      const floodA = env(t, 10.3, 19.2, 1.0, 1.0);
      const floodK = 5 * smooth(11.2, 17.6, t);
      const rainA = env(t, 9.8, 15.5, 0.8, 2.0);
      const petA = env(t, 19.4, 27.6, 0.9, 0.9);
      const petK = 2 * smooth(20.2, 26.2, t);
      const windA = env(t, 27.6, 34.2, 0.8, 0.8);
      const fireA = env(t, 34.2, 39.6, 0.6, 1.0);
      const night = Math.max(env(t, 37.2, 43.5, 2.2, 1.6), 1 - smooth(0, 1.6, t));
      const storm = env(t, 9.6, 18.6, 1.0, 1.6);

      U.uTime.value = t;
      U.uRise.value = rise;
      U.uExag.value = exag;
      U.uContourA.value = contour;
      U.uScan.value = smooth(4.8, 7.6, t) * 1.05;
      U.uFloodA.value = floodA;
      U.uFloodK.value = floodK;
      U.uPetA.value = petA;
      U.uPetK.value = petK;
      U.uWindA.value = windA;
      U.uNight.value = Math.max(night, fireA * 0.75);
      ringLines.visible = fireA > 0.01;
      ringMat.uniforms.uA.value = fireA;
      ringMat.uniforms.uSweep.value = smooth(34.4, 38.2, t) * 1.1;
      placeTrees(rise, exag, squash);
      U.uSquash.value = squash;

      // sky and sun
      tmp.copy(BG.day);
      tmp.lerp(BG.storm, storm);
      tmp.lerp(BG.hot, petA * 0.8);
      tmp.lerp(BG.fire, fireA);
      tmp.lerp(BG.night, night);
      sky.copy(tmp);
      let az = lerp(110, 150, smooth(0, 9, t)), el = lerp(8, 40, smooth(0, 6, t));
      if (t > 19) {
        const hk = petK, h0 = Math.floor(hk), h1 = Math.min(h0 + 1, 2), hf = hk - h0;
        az = lerp(heatSun[h0][0], heatSun[h1][0], hf);
        el = lerp(heatSun[h0][1], heatSun[h1][1], hf);
        if (t > 27.5) {
          az = lerp(az, 230, smooth(27.5, 30, t));
          el = lerp(el, 30, smooth(27.5, 30, t));
        }
        if (t > 34) {
          az = lerp(230, 290, smooth(34, 39, t));
          el = lerp(30, 6, smooth(34, 39, t));
        }
      }
      setSun(az, el);
      sun.intensity = lerp(2.6, 0.9, storm) * (1 - night * 0.85) * lerp(1, 0.35, fireA);
      sun.color.setRGB(1, lerp(0.95, 0.72, fireA + smooth(36, 39, t) * 0.3), lerp(0.89, 0.6, fireA));
      hemi.intensity = lerp(1.7, 1.9, storm) * (1 - night * 0.75) * lerp(1, 0.4, fireA);

      // particles
      const mode = t < 19 ? 0 : t < 34 ? 1 : 2;
      stepParts(dt, mode, mode === 0 ? rainA : mode === 1 ? windA : fireA, exag);

      // camera, with the page's scroll and the pointer
      const [caz, cel, cd, ctx, ctz] = camAt(t);
      const p = this.pointer;
      p.sx += (p.x - p.sx) * Math.min(1, dt * 3 || 1);
      p.sy += (p.y - p.sy) * Math.min(1, dt * 3 || 1);
      const sc = this.opts.scroll ? clamp(this.opts.scroll()) : 0;
      const A = ((caz + p.sx * 9) * Math.PI) / 180;
      const E = (clamp(cel + p.sy * 5 + sc * 34, 8, 88) * Math.PI) / 180;
      const fit = Math.max(HY / fovT, HX / (fovT * camera.aspect)) * 1.35;
      const D = fit * cd * (1 - sc * 0.25);
      camera.position.set(ctx + Math.sin(A) * Math.cos(E) * D, Math.sin(E) * D + 4, ctz + Math.cos(A) * Math.cos(E) * D);
      // look a little past the centre, so the model sits low in the frame under the words
      camera.lookAt(ctx - Math.sin(A) * D * 0.07, 6 * exag - 4, ctz - Math.cos(A) * D * 0.07);

      renderer.render(scene, camera);
      this.emit(reading(t, floodK, petK));
    };

    /* the words beside the picture; every figure from scene.json */
    const lo = S.dem.lo, hi = S.dem.hi;
    const FL = S.legends.flood, HL = S.legends.heat;
    const hourWord = (h: string) => {
      const n = parseInt(h, 10);
      return n === 12 ? "noon" : n > 12 ? `${n - 12} PM` : `${n} AM`;
    };
    const reading = (t: number, fk: number, hk: number): Reading => {
      const b = BEATS[beatAt(t)].id;
      if (b === "rise") return { beat: b, line: `${S.buildings.length.toLocaleString("en-US")} buildings at their measured heights`, sub: "One real block in South Philadelphia, as an architect's model", legend: null };
      if (b === "ground")
        return { beat: b, line: `Bare earth, ${mToFt(lo)} to ${mToFt(hi)} ft above the sea`, sub: "1 m lidar, contours every meter, relief drawn ×4", legend: null };
      if (b === "flood") {
        const f = S.flood[Math.min(5, Math.round(fk))];
        return { beat: b, line: `${f.storm} storm: deepest water ${cmToIn(f.max_cm)} in`, sub: "Peak depth from our flood model, six design storms", legend: { colours: FL.colours, labels: ["2 in", "4", "6", "12", "20+"] } };
      }
      if (b === "heat") {
        const h = S.heat[Math.min(2, Math.round(hk))];
        return { beat: b, line: `${hourWord(h.hour)}: air ${cToF(h.air)} °F, sun feels far hotter`, sub: "Feels-like (PET) on the hottest day of July 2025", legend: { colours: HL.colours, labels: ["95 °F", "106", "117", "127", "128+"] } };
      }
      if (b === "wind")
        return {
          beat: b,
          line: `Sandy, ${new Date(S.wind.date + "T12:00:00").toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })}: gusts ${Math.round(S.wind.gust10 * 2.237)} mph`,
          sub: "Street wind as a share of the open wind; read it as a pattern",
          legend: { colours: S.wind.colours, labels: ["", "30%", "50%", "70%", "90%"] },
        };
      if (b === "fire") return { beat: b, line: "Wildfire: low for a city block", sub: "Lit: the base of every wall, where wind-blown embers catch", legend: null };
      return { beat: b, line: "Every hazard, one block, one report", sub: "Look up your home to see yours", legend: null };
    };

    this.destroyFn = () => {
      renderer.dispose();
      scene.traverse((o) => {
        const m = o as THREEtypes.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREEtypes.Material | THREEtypes.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else mat?.dispose();
      });
      [tA, tB, tC, tD, baseTx].forEach((x) => x.dispose());
      renderer.domElement.remove();
    };
    void lines;
    this.frame(0);
    this.opts.onReady?.();
  }
}
