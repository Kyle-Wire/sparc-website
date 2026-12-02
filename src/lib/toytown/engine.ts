// The toy-town hero: an alternative to the time-lapse (src/lib/timelapse/engine.ts)
// for Kyle to compare (2 Dec 2026: "I liked the animation and illustration
// approach because that's like the fun lil marketing piece that's not really
// serious").
//
// Same idea as the time-lapse, a made-up neighbourhood living through every
// hazard we model, but built in the What If playground's look
// (src/components/playground/Lot3D.tsx): an architect's model in warm white,
// gable houses with clay roofs, foam-ball trees, a dark-sided plinth, soft sun
// and real shadows. Everything is drawn in 3D with three.js and animated like a
// toy: houses pop up with a bounce, clouds are foam puffs, the ground shakes and
// a sinkhole opens, the forest burns and smokes, snow piles on the roofs, and at
// night the whole model folds into the SPARC Labs cube and unfolds into morning.
//
// It is an illustration. No number in this file comes from a model, a place or
// a measurement, and the page says so beside it. The town is generated from a
// fixed seed, so every visitor sees the same one.
//
// Performance: houses, roofs, trees, clouds and smoke are instanced meshes;
// rain, wind, snow, embers and heat shimmer share one line buffer; the ground
// is a 2-unit height field recoloured on the CPU. Phones get a coarser ground,
// fewer particles, a smaller shadow map and pixel ratio 1.5; slow frames drop
// the pixel ratio further. The caller stops the clock off screen.

import type * as THREEtypes from "three";

type T3 = typeof THREEtypes;

export type BeatId = "wake" | "flood" | "heat" | "wind" | "ground" | "fire" | "winter" | "night";

export interface Beat {
  id: BeatId;
  label: string;
  sub: string;
  t0: number;
  t1: number;
  /** the moment shown when motion is reduced */
  still: number;
}

const RAW: [BeatId, string, string, number, number, number][] = [
  ["wake", "A town wakes up", "Every house on the block, popping up for the day", 0, 4.5, 4],
  ["flood", "Flood", "A cloudburst, and the creek comes up the street", 4.5, 11, 9.4],
  ["heat", "Heat wave", "Pavement bakes; the shade under trees stays cool", 11, 17, 15.2],
  ["wind", "Wind storm", "Gusts squeeze between the houses", 17, 22.5, 20.6],
  ["ground", "Shifting ground", "The ground shakes, and a sinkhole opens in the square", 22.5, 28, 26.6],
  ["fire", "Wildfire", "Fire runs through the forest on the hill; embers drift", 28, 34, 32.2],
  ["winter", "Winter storm", "Snow on every roof, ice on the creek", 34, 40, 38.6],
  ["night", "Into one cell", "Night falls, and the block folds into the cube", 40, 47, 43.2],
];
export const LOOP = 47;
export const BEATS: Beat[] = RAW.map(([id, label, sub, t0, t1, still]) => ({ id, label, sub, t0, t1, still }));

export function beatAt(t: number): number {
  const u = ((t % LOOP) + LOOP) % LOOP;
  for (let i = 0; i < BEATS.length; i++) if (u < BEATS[i].t1) return i;
  return BEATS.length - 1;
}

/* ---------------------------------------------------------------- helpers */

const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const env = (t: number, a: number, b: number, up: number, down: number) => Math.min(smooth(a, a + up, t), 1 - smooth(b - down, b, t));
/** a toy's pop: 0 to 1 with one bounce past 1 */
const pop = (u: number) => {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  return 1 - Math.cos(u * Math.PI * 2.5) * Math.exp(-u * 5.5) * (1 - u * 0.2);
};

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

/* ---------------------------------------------------------------- the town */

const HX = 120, HZ = 90; // the plinth, in model units (about metres)
const PLINTH_TOP = -4.5;
const creekZ = (x: number) => 58 + 9 * Math.sin(x / 26 + 0.6);
/** ground height: a forest hill at the back left, a creek along the front */
function height(x: number, z: number) {
  const hill = 16 * Math.exp(-((x + 72) ** 2 + (z + 62) ** 2) / 2200) + 7 * Math.exp(-((x - 60) ** 2 + (z + 80) ** 2) / 1600);
  const slope = -z * 0.012;
  const dz = z - creekZ(x);
  const channel = -4.6 * Math.exp(-(dz * dz) / 30);
  const plain = -1.3 * smooth(30, 8, Math.abs(dz)) * (dz > -30 ? 1 : 0);
  return 1 + hill + slope + channel + plain;
}

const STREETS_X = [-56, 0, 56]; // north-south streets, x
const MAIN_Z = 8; // the east-west main street, z
const PLAZA = { x: 0, z: 8, r: 13 };
const SINK = { x: 6, z: 12 };
const onStreet = (x: number, z: number) =>
  (Math.abs(z - MAIN_Z) < 3.6 && Math.abs(x) < HX - 6) ||
  (STREETS_X.some((sx) => Math.abs(x - sx) < 3.2) && z > -44 && z < creekZ(x) - 6) ||
  Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r;
const inForest = (x: number, z: number) => z < -48 || Math.hypot(x + 72, z + 62) < 34;

interface House {
  x: number;
  z: number;
  rot: number;
  w: number;
  d: number;
  h: number;
  rh: number;
  y: number;
  delay: number;
  flat: boolean;
  floors: number;
}
interface Tree {
  x: number;
  z: number;
  y: number;
  r: number;
  h: number;
  delay: number;
  forest: boolean;
  burn: number; // when the fire front reaches it, seconds into the fire beat
  phase: number;
}

function town() {
  const R = rng(20261202);
  const houses: House[] = [];
  const free = (x: number, z: number, rad: number) =>
    Math.abs(x) < HX - 8 && Math.abs(z) < HZ - 8 && !onStreet(x, z) && !houses.some((h) => Math.hypot(h.x - x, h.z - z) < rad + Math.max(h.w, h.d) * 0.6) && !inForest(x, z) && creekZ(x) - z > 9;
  // downtown: a few flat-roofed blocks around the square
  for (const [x, z] of [
    [-22, -8],
    [22, -8],
    [-24, 25],
    [26, 25],
  ]) {
    houses.push({ x, z, rot: 0, w: 14, d: 12, h: 13 + R() * 7, rh: 0, y: height(x, z), delay: 0.5 + R() * 0.3, flat: true, floors: 4 + Math.floor(R() * 2) });
  }
  // houses along both sides of each street, facing it
  const lot = (x: number, z: number, rot: number) => {
    const w = 7 + R() * 2.5, d = 8 + R() * 3;
    if (!free(x, z, Math.max(w, d) * 0.55)) return;
    const flat = false;
    houses.push({ x, z, rot, w, d, h: 4.2 + R() * 2.6, rh: 3 + R() * 1.4, y: height(x, z), delay: 0.2 + ((x + HX) / (2 * HX)) * 2.2 + R() * 0.4, flat, floors: 1 });
  };
  for (let x = -HX + 12; x < HX - 10; x += 11 + R() * 2) {
    lot(x, MAIN_Z - 11 - R(), 0);
    lot(x, MAIN_Z + 11 + R(), Math.PI);
  }
  for (const sx of STREETS_X)
    for (let z = -40; z < 50; z += 11 + R() * 2) {
      lot(sx - 10 - R(), z, Math.PI / 2);
      lot(sx + 10 + R(), z, -Math.PI / 2);
    }
  // a second row, set back
  for (let x = -HX + 14; x < HX - 10; x += 12 + R() * 3) {
    lot(x, MAIN_Z - 27 - R() * 2, 0);
    lot(x, MAIN_Z + 27 + R() * 2, Math.PI);
  }
  // trees: a forest on the hill and along the back; street trees and yard trees in town
  const trees: Tree[] = [];
  const tryTree = (x: number, z: number, forest: boolean) => {
    if (Math.abs(x) > HX - 3 || Math.abs(z) > HZ - 3 || onStreet(x, z)) return;
    if (houses.some((h) => Math.hypot(h.x - x, h.z - z) < Math.max(h.w, h.d) * 0.72)) return;
    if (Math.abs(z - creekZ(x)) < 4) return;
    const r = forest ? 3.2 + R() * 2 : 2.4 + R() * 1.4;
    const y = height(x, z);
    trees.push({ x, z, y, r, h: r * (forest ? 1.6 : 1.4), delay: 0.6 + ((x + HX) / (2 * HX)) * 2.4 + R() * 0.5, forest, burn: 0, phase: R() * 6.28 });
  };
  for (let z = -HZ + 4; z < HZ - 3; z += 6.2)
    for (let x = -HX + 4; x < HX - 3; x += 6.2) {
      const jx = x + (R() - 0.5) * 4, jz = z + (R() - 0.5) * 4;
      if (inForest(jx, jz)) {
        if (R() < 0.85) tryTree(jx, jz, true);
      } else if (R() < (Math.abs(jz - creekZ(jx)) < 14 ? 0.5 : 0.09)) tryTree(jx, jz, false);
    }
  // the fire starts at the far left of the forest and runs right with the wind
  for (const t of trees) if (t.forest) t.burn = ((t.x + HX) / (2 * HX)) * 3.6 + (t.z + HZ) * 0.01 + R() * 0.5;
  return { houses, trees };
}

/* ------------------------------------------------------------ the stage */

export interface TownOptions {
  onBeat?: (i: number) => void;
  /** 0 at rest, 1 when the hero has scrolled away; tilts the camera. */
  scroll?: () => number;
}

export class ToyTown {
  private host: HTMLElement;
  private opts: TownOptions;
  private disposed = false;
  private running = false;
  private raf = 0;
  private last = 0;
  private t = 0;
  private beat = -1;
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

  constructor(host: HTMLElement, opts: TownOptions = {}) {
    this.host = host;
    this.opts = opts;
    this.phone = Math.min(window.innerWidth, window.innerHeight) < 600 || (navigator.hardwareConcurrency ?? 8) <= 4;
    this.ready = this.build();
  }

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

  /** Jump to a moment. Particles are warmed up so a still shows rain, not an empty sky. */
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

  private async build() {
    const THREE: T3 = await import("three");
    if (this.disposed) return;
    const phone = this.phone;
    const { houses, trees } = town();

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
    const camera = new THREE.PerspectiveCamera(30, 1, 5, 4000);
    const hemi = new THREE.HemisphereLight(0xffffff, 0xb8b0a2, 1.7);
    const sun = new THREE.DirectionalLight(0xfff3e2, 2.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -HX * 1.2, right: HX * 1.2, top: HZ * 1.4, bottom: -HZ * 1.4, near: 10, far: 1200 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.5;
    scene.add(hemi, sun, sun.target);

    // root: shakes in the quake, spins and shrinks in the fold
    const root = new THREE.Group();
    const content = new THREE.Group(); // everything above the plinth; flattens in the fold
    scene.add(root);
    root.add(content);

    /* plinth: a dark box whose top sits just under the lowest ground */
    const T = 8;
    const plinthGeo = new THREE.BoxGeometry(2 * HX, T, 2 * HZ);
    plinthGeo.translate(0, -T / 2, 0);
    const plinthMat = new THREE.MeshLambertMaterial({ color: 0x2a2320 });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = PLINTH_TOP;
    plinth.receiveShadow = true;
    root.add(plinth);
    const cubeEdges = new THREE.LineSegments(new THREE.EdgesGeometry(plinthGeo), new THREE.LineBasicMaterial({ color: 0xf5f5f4, transparent: true, opacity: 0 }));
    plinth.add(cubeEdges);

    /* ground: a height field with per-vertex colour (lawn, paving, forest floor, creek bed) */
    const step = phone ? 3 : 2;
    const gx = Math.round((2 * HX) / step), gz = Math.round((2 * HZ) / step);
    const tg = new THREE.PlaneGeometry(2 * HX, 2 * HZ, gx, gz);
    tg.rotateX(-Math.PI / 2);
    const tp = tg.attributes.position;
    const NV = tp.count;
    const kind = new Uint8Array(NV); // 0 lawn, 1 street, 2 forest, 3 creek bank
    const vx = new Float32Array(NV), vz = new Float32Array(NV);
    for (let i = 0; i < NV; i++) {
      const x = tp.getX(i), z = tp.getZ(i);
      vx[i] = x;
      vz[i] = z;
      let y = height(x, z);
      const st = onStreet(x, z);
      if (st) y = Math.max(y, height(x, z)) - 0.15;
      tp.setY(i, y);
      kind[i] = st ? 1 : inForest(x, z) ? 2 : Math.abs(z - creekZ(x)) < 9 ? 3 : 0;
    }
    tg.computeVertexNormals();
    const cols = new Float32Array(NV * 3);
    tg.setAttribute("color", new THREE.BufferAttribute(cols, 3).setUsage(THREE.DynamicDrawUsage));
    const groundMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const ground = new THREE.Mesh(tg, groundMat);
    ground.receiveShadow = true;
    content.add(ground);
    const lin = (h: string) => new THREE.Color(h);
    const BASE = [lin("#e3e9d2"), lin("#d9d3c7"), lin("#d2dcc0"), lin("#cfd8c8")];
    const HOT = [lin("#f3d6a2"), lin("#f0a35c"), lin("#e6d3a4"), lin("#ecd6a8")];
    const SNOW = lin("#f6f8fa"), ASH = lin("#7d746c"), SINKC = lin("#3a2f2a");

    /* the skirt from the ground's edge down to the plinth */
    {
      const pos: number[] = [];
      const n = 80;
      const edge = (ax: number, az: number, bx: number, bz: number) => {
        for (let k = 0; k < n; k++) {
          const x0 = lerp(ax, bx, k / n), z0 = lerp(az, bz, k / n), x1 = lerp(ax, bx, (k + 1) / n), z1 = lerp(az, bz, (k + 1) / n);
          const y0 = height(x0, z0), y1 = height(x1, z1), b = PLINTH_TOP;
          pos.push(x0, y0, z0, x0, b, z0, x1, y1, z1, x1, y1, z1, x0, b, z0, x1, b, z1);
        }
      };
      edge(-HX, HZ, HX, HZ);
      edge(HX, HZ, HX, -HZ);
      edge(HX, -HZ, -HX, -HZ);
      edge(-HX, -HZ, -HX, HZ);
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      content.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x2a2320, side: THREE.DoubleSide })));
    }

    /* water: one sheet that shows wherever the ground is lower; the creek, then the flood */
    const waterMat = new THREE.MeshLambertMaterial({ color: 0x7fb0c4, transparent: true, opacity: 0.86 });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(2 * HX - 0.4, 2 * HZ - 0.4, 1, 1), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.receiveShadow = true;
    content.add(water);

    /* sinkhole and its crack, in the square */
    const sinkMat = new THREE.MeshBasicMaterial({ color: SINKC });
    const sink = new THREE.Mesh(new THREE.CircleGeometry(1, 28), sinkMat);
    sink.rotation.x = -Math.PI / 2;
    sink.position.set(SINK.x, height(SINK.x, SINK.z) + 0.05, SINK.z);
    content.add(sink);
    const rim = new THREE.Mesh(new THREE.RingGeometry(1, 1.25, 28), new THREE.MeshLambertMaterial({ color: 0xb8a58c }));
    rim.rotation.x = -Math.PI / 2;
    rim.position.copy(sink.position).y += 0.03;
    content.add(rim);
    const crack = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), sinkMat);
    crack.rotation.x = -Math.PI / 2;
    content.add(crack);

    /* houses: walls, gable roofs and flat roofs, all instanced */
    const N = houses.length;
    const wallGeo = new THREE.BoxGeometry(1, 1, 1);
    wallGeo.translate(0, 0.5, 0);
    const floorsAttr = new THREE.InstancedBufferAttribute(new Float32Array(houses.map((h) => h.floors)), 1);
    wallGeo.setAttribute("aFloors", floorsAttr);
    const wallMat = new THREE.MeshLambertMaterial({ color: 0xf6f3ec });
    const U = { uNight: { value: 0 } };
    wallMat.onBeforeCompile = (sh) => {
      sh.uniforms.uNight = U.uNight;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float aFloors;\nvarying vec3 vL;\nvarying vec3 vN;\nvarying float vF;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvL = position; vN = normal; vF = aFloors;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uNight;\nvarying vec3 vL;\nvarying vec3 vN;\nvarying float vF;")
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
if (abs(vN.y) < 0.5) {
  float along = abs(vN.x) > 0.5 ? vL.z : vL.x;
  float cols = vF > 1.5 ? 4.0 : 2.0;
  vec2 g = vec2((along + 0.5) * cols, vL.y * (vF + 0.6));
  vec2 f = fract(g);
  float pane = step(0.3, f.x) * step(f.x, 0.7) * step(0.35, f.y) * step(f.y, 0.75) * step(g.y, vF + 0.1);
  float lit = step(0.35, fract(sin(dot(floor(g) + vL.xz * 13.0, vec2(12.9898, 78.233))) * 43758.5453));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.66, 0.68), pane * 0.55 * (1.0 - uNight));
  totalEmissiveRadiance += vec3(1.0, 0.68, 0.32) * pane * lit * uNight * 1.1;
}`,
        );
    };
    const walls = new THREE.InstancedMesh(wallGeo, wallMat, N);
    walls.castShadow = true;
    walls.receiveShadow = true;
    content.add(walls);
    // a gable roof: triangle extruded along z, eaves overhanging a little
    const roofShape = new THREE.Shape([new THREE.Vector2(-0.56, 0), new THREE.Vector2(0.56, 0), new THREE.Vector2(0, 1)]);
    const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 1.08, bevelEnabled: false });
    roofGeo.translate(0, 0, -0.54);
    const roofMat = new THREE.MeshLambertMaterial({ color: 0xc9c3b8 });
    const roofs = new THREE.InstancedMesh(roofGeo, roofMat, N);
    roofs.castShadow = true;
    roofs.receiveShadow = true;
    content.add(roofs);
    const capGeo = new THREE.BoxGeometry(1.04, 0.5, 1.04);
    capGeo.translate(0, 0.25, 0);
    const caps = new THREE.InstancedMesh(capGeo, roofMat, N);
    caps.castShadow = true;
    content.add(caps);
    // the house nearest the sinkhole leans into it
    let leaner = 0, ld = 1e9;
    houses.forEach((h, i) => {
      const d = Math.hypot(h.x - SINK.x, h.z - SINK.z);
      if (!h.flat && d < ld) {
        ld = d;
        leaner = i;
      }
    });

    /* trees */
    const NT = trees.length;
    const crownGeo = new THREE.IcosahedronGeometry(1, phone ? 0 : 1);
    const crowns = new THREE.InstancedMesh(crownGeo, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), NT);
    crowns.castShadow = true;
    crowns.receiveShadow = true;
    content.add(crowns);
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.3, 1, 6);
    trunkGeo.translate(0, 0.5, 0);
    const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshLambertMaterial({ color: 0x7a6a58 }), NT);
    trunks.castShadow = true;
    content.add(trunks);
    const LEAF = lin("#93ab78"), EVER = lin("#7f9c6c"), FIRE = lin("#ff7a2a"), EMBER = lin("#ffb347"), CHAR = lin("#4a423d"), FROST = lin("#eef2f2");
    const tc = new THREE.Color();

    /* clouds: puffs of foam */
    const NC = 7 * 5;
    const clouds = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 }), NC);
    clouds.castShadow = true;
    content.add(clouds);
    const CR = rng(5);
    const cloudPuffs = Array.from({ length: NC }, (_, k) => {
      const c = Math.floor(k / 5);
      return { c, ox: (CR() - 0.5) * 22, oy: CR() * 5, oz: (CR() - 0.5) * 12, r: 5 + CR() * 5, cx: -HX + (c / 7) * 2 * HX + CR() * 20, cz: -60 + CR() * 120 };
    });

    /* smoke from the burning forest */
    const NS = phone ? 24 : 48;
    const smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: 0x9b938b, transparent: true, opacity: 0.8 }), NS);
    content.add(smoke);
    const SR = rng(9);
    const puffs = Array.from({ length: NS }, () => ({ x: -HX + SR() * 2 * HX * 0.8, z: -HZ + SR() * 40, age: SR() * 4, life: 3 + SR() * 2 }));

    /* particles: rain, wind, heat shimmer, embers and snow share one line buffer */
    const NP = phone ? 700 : 1800;
    const px = new Float32Array(NP), py = new Float32Array(NP), pz = new Float32Array(NP), age = new Float32Array(NP), seed = new Float32Array(NP);
    const pPos = new Float32Array(NP * 6), pCol = new Float32Array(NP * 8);
    const pg = new THREE.BufferGeometry();
    pg.setAttribute("position", new THREE.BufferAttribute(pPos, 3).setUsage(THREE.DynamicDrawUsage));
    pg.setAttribute("color", new THREE.BufferAttribute(pCol, 4).setUsage(THREE.DynamicDrawUsage));
    const pMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
    const parts = new THREE.LineSegments(pg, pMat);
    parts.frustumCulled = false;
    content.add(parts);
    const PR = rng(11);
    for (let k = 0; k < NP; k++) seed[k] = PR();
    type Mode = "rain" | "wind" | "heat" | "ember" | "snow" | "none";
    let pMode: Mode = "none";
    const spawn = (k: number, m: Mode) => {
      px[k] = (PR() * 2 - 1) * HX;
      pz[k] = (PR() * 2 - 1) * HZ;
      age[k] = 0;
      if (m === "rain" || m === "snow") py[k] = 20 + PR() * 70;
      else if (m === "wind") {
        pz[k] = -HZ + PR() * 30;
        py[k] = height(px[k], pz[k]) + 2 + PR() * 14;
      } else if (m === "heat") {
        let tries = 0;
        do {
          px[k] = (PR() * 2 - 1) * HX * 0.9;
          pz[k] = -30 + PR() * 80;
          tries++;
        } while (!onStreet(px[k], pz[k]) && tries < 8);
        py[k] = height(px[k], pz[k]) + PR() * 2;
      } else if (m === "ember") {
        px[k] = -HX + PR() * 2 * HX * 0.85;
        pz[k] = -HZ + PR() * 50;
        py[k] = height(px[k], pz[k]) + 4 + PR() * 10;
      }
    };
    const stepParts = (dt: number, m: Mode, alpha: number, t: number) => {
      if (m !== pMode) {
        for (let k = 0; k < NP; k++) {
          spawn(k, m);
          if (m === "rain" || m === "snow") py[k] = PR() * 90;
          if (m === "wind") pz[k] = (PR() * 2 - 1) * HZ;
          age[k] = PR() * 3;
        }
        pMode = m;
      }
      const show = m === "none" ? 0 : Math.round(NP * (m === "heat" ? 0.35 : m === "ember" ? 0.4 : m === "wind" ? 0.6 : 1));
      for (let k = 0; k < NP; k++) {
        const o6 = k * 6, o8 = k * 8;
        if (k >= show || alpha < 0.002) {
          pCol[o8 + 3] = pCol[o8 + 7] = 0;
          continue;
        }
        age[k] += dt;
        let tx = 0, ty = 0, tz = 0, r = 1, g = 1, b = 1, a = 1;
        if (m === "rain") {
          py[k] -= 95 * dt;
          px[k] += 10 * dt;
          if (py[k] < height(px[k], pz[k])) {
            spawn(k, m);
            py[k] = 80 + PR() * 10;
          }
          tx = -1;
          ty = 7;
          [r, g, b, a] = [0.42, 0.55, 0.66, 0.75];
        } else if (m === "snow") {
          py[k] -= 9 * dt;
          px[k] += (6 + Math.sin(t * 1.3 + seed[k] * 20) * 6) * dt;
          pz[k] += Math.cos(t * 1.1 + seed[k] * 13) * 3 * dt;
          if (py[k] < height(px[k], pz[k]) || px[k] > HX) {
            spawn(k, m);
            py[k] = 70 + PR() * 20;
          }
          tx = 0.35;
          ty = 0.35;
          [r, g, b, a] = [0.72, 0.8, 0.88, 1];
        } else if (m === "wind") {
          // swoops: fast toward the front (south), weaving side to side and over the roofs
          const s = 70 + seed[k] * 40;
          pz[k] += s * dt;
          const wob = Math.cos(pz[k] / 10 + seed[k] * 17) * 20;
          px[k] += wob * dt;
          const gy = height(px[k], pz[k]);
          py[k] = Math.max(py[k], gy + 1.5);
          if (pz[k] > HZ || Math.abs(px[k]) > HX || age[k] > 3) spawn(k, m);
          tz = -s * 0.2;
          tx = -wob * 0.2;
          [r, g, b, a] = [0.35, 0.5, 0.62, 0.9];
        } else if (m === "heat") {
          py[k] += 4 * dt;
          px[k] += Math.sin(age[k] * 6 + seed[k] * 40) * 2.5 * dt;
          if (age[k] > 2.2) spawn(k, m);
          ty = -1.6;
          tx = Math.sin(age[k] * 6 + seed[k] * 40) * 0.6;
          const f = Math.sin((age[k] / 2.2) * Math.PI);
          [r, g, b, a] = [1, 0.62, 0.25, 0.85 * f];
        } else if (m === "ember") {
          py[k] += (5 + seed[k] * 6) * dt;
          px[k] += (14 + Math.sin(age[k] * 5 + seed[k] * 9) * 8) * dt;
          if (age[k] > 2.5 + seed[k] * 1.5) spawn(k, m);
          tx = -1.4;
          ty = -0.6;
          const c = clamp(age[k] / 3.5);
          [r, g, b, a] = [1, lerp(0.8, 0.35, c), lerp(0.4, 0.08, c), 1 - c * 0.6];
        }
        pPos[o6] = px[k];
        pPos[o6 + 1] = py[k];
        pPos[o6 + 2] = pz[k];
        pPos[o6 + 3] = px[k] + tx;
        pPos[o6 + 4] = py[k] + ty;
        pPos[o6 + 5] = pz[k] + tz;
        const fade = Math.min(1, age[k] * 4);
        pCol[o8] = pCol[o8 + 4] = r;
        pCol[o8 + 1] = pCol[o8 + 5] = g;
        pCol[o8 + 2] = pCol[o8 + 6] = b;
        pCol[o8 + 3] = a * alpha * fade;
        pCol[o8 + 7] = m === "snow" ? a * alpha : 0;
      }
      pg.attributes.position.needsUpdate = true;
      pg.attributes.color.needsUpdate = true;
      pMat.blending = m === "ember" ? THREE.AdditiveBlending : THREE.NormalBlending;
    };

    /* sky, light and camera through the loop */
    const C = (h: string) => new THREE.Color(h);
    const SKY = { day: C("#ebebea"), dawn: C("#efe4d6"), storm: C("#d3d9de"), hot: C("#f4e8d6"), windy: C("#e4eaee"), dust: C("#ece3d6"), smoke: C("#e4d3c4"), snow: C("#e8eef3"), night: C("#151a26") };
    const tmp = new THREE.Color();
    const setSun = (az: number, el: number) => {
      const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180, r = 600;
      sun.position.set(Math.sin(a) * Math.cos(e) * r, Math.sin(e) * r, -Math.cos(a) * Math.cos(e) * r);
    };
    type Key = [number, number, number, number, number, number]; // t, azimuth (deg, 0 = from the south), elevation, distance, target x, z
    const KEYS: Key[] = [
      [0, -30, 34, 1.0, 0, 0],
      [4.5, -12, 30, 0.95, 0, 0],
      [11, 22, 26, 0.85, 0, 20],
      [17, 60, 40, 0.95, 0, 0],
      [20, 80, 38, 0.92, 0, 0],
      [23.5, 100, 58, 0.55, SINK.x, SINK.z],
      [27, 125, 52, 0.6, SINK.x, SINK.z],
      [30, 150, 30, 0.85, -20, -30],
      [34, 200, 36, 0.92, 0, 0],
      [40, 260, 30, 0.95, 0, 0],
      [47, 330, 34, 1.0, 0, 0],
    ];
    const camAt = (t: number): [number, number, number, number, number] => {
      let k = 0;
      while (k < KEYS.length - 2 && t >= KEYS[k + 1][0]) k++;
      const a = KEYS[k], b = KEYS[k + 1];
      const u = smooth(0, 1, (t - a[0]) / (b[0] - a[0]));
      return [lerp(a[1], b[1], u), lerp(a[2], b[2], u), lerp(a[3], b[3], u), lerp(a[4], b[4], u), lerp(a[5], b[5], u)];
    };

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

    const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3();
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);

    this.frameFn = (t, dt) => {
      /* the story's dials */
      const fold = Math.max(1 - smooth(0.1, 1.9, t), smooth(44, 46.6, t));
      const grow = t; // houses and trees pop in from the start of the loop
      const rain = env(t, 4.6, 10.2, 0.8, 1.2);
      const flood = env(t, 5.6, 11.4, 2.6, 1.8);
      const heat = env(t, 11, 17.2, 1.2, 1.2);
      const wind = env(t, 17, 22.8, 0.8, 1.0);
      const quake = env(t, 22.6, 26, 0.3, 1.6);
      const hole = smooth(23.2, 25.6, t) * (1 - smooth(45, 46.5, t));
      const fireT = t - 28; // seconds into the fire beat
      const fire = env(t, 28, 34, 0.5, 1.2);
      const ash = smooth(28.5, 33, t) * (1 - smooth(46.6, 47, t)); // the forest stays burnt until the loop ends
      const snowfall = env(t, 34, 39.6, 0.8, 1.6);
      const snow = smooth(34.6, 37.8, t) * (1 - smooth(40.5, 42.5, t));
      const ice = smooth(35, 37, t) * (1 - smooth(41, 42.6, t));
      const night = Math.max(env(t, 40, 48, 2.2, 0.5), 1 - smooth(0, 2.2, t));
      const storm = Math.max(env(t, 4.2, 10.6, 1, 1.4), snowfall * 0.6);

      /* sky and light */
      tmp.copy(SKY.day);
      tmp.lerp(SKY.dawn, 1 - smooth(1.5, 5, t));
      tmp.lerp(SKY.storm, storm);
      tmp.lerp(SKY.hot, heat * 0.9);
      tmp.lerp(SKY.windy, wind * 0.7);
      tmp.lerp(SKY.dust, quake * 0.7);
      tmp.lerp(SKY.smoke, fire * 0.85);
      tmp.lerp(SKY.snow, snowfall * 0.8);
      tmp.lerp(SKY.night, night);
      sky.copy(tmp);
      const az = lerp(95, 285, smooth(0, 40, t)), el = 12 + 50 * Math.sin(clamp(t / 40) * Math.PI) * (1 - snow * 0.4);
      setSun(az, el);
      sun.intensity = lerp(2.7, 0.8, storm) * (1 + heat * 0.25) * (1 - night * 0.88) * lerp(1, 0.75, fire);
      sun.color.setRGB(1, lerp(0.95, 0.78, fire + (1 - smooth(1, 5, t)) * 0.6), lerp(0.89, 0.66, fire + heat * 0.4));
      hemi.intensity = lerp(1.7, 1.95, storm) * (1 - night * 0.7);
      U.uNight.value = Math.max(night, storm * 0.25);

      /* ground colours */
      const sinkR = hole * 7;
      for (let i = 0; i < NV; i++) {
        const k = kind[i];
        tc.copy(BASE[k]);
        if (heat > 0) tc.lerp(HOT[k], heat * (k === 1 ? 0.95 : 0.6));
        if (k === 2 && ash > 0) {
          const burnt = smooth(0, 0.6, ash * 4.2 - ((vx[i] + HX) / (2 * HX)) * 3.6);
          tc.lerp(ASH, burnt * 0.75);
        }
        if (snow > 0) tc.lerp(SNOW, snow * (k === 1 ? 0.75 : 0.95));
        cols[i * 3] = tc.r;
        cols[i * 3 + 1] = tc.g;
        cols[i * 3 + 2] = tc.b;
      }
      tg.attributes.color.needsUpdate = true;

      /* water */
      water.position.y = lerp(-2.2, 0.4, flood) - (1 - smooth(0, 3, t)) * 0.3;
      waterMat.color.set(0x7fb0c4).lerp(tmp.set(0xd7e7ef), ice);
      waterMat.opacity = lerp(0.86, 0.97, ice);

      /* sinkhole */
      sink.visible = rim.visible = hole > 0.01;
      sink.scale.setScalar(Math.max(0.01, sinkR));
      rim.scale.setScalar(Math.max(0.01, sinkR));
      crack.visible = hole > 0.01;
      const cl = smooth(22.8, 24.4, t) * 26 * (1 - smooth(45, 46.5, t));
      crack.scale.set(Math.max(0.01, cl), 0.7, 1);
      crack.position.set(SINK.x - cl / 2 - sinkR * 0.6, height(SINK.x - 10, SINK.z) + 0.06, SINK.z + 1.2);
      roofMat.color.setHex(0xc9c3b8).lerp(tmp.setHex(0xffffff), snow);

      /* houses pop in, bob in the flood, shake in the quake */
      houses.forEach((h, i) => {
        const s = pop((grow - h.delay) / 0.9) * (1 - fold);
        if (s <= 0.001) {
          walls.setMatrixAt(i, zero);
          roofs.setMatrixAt(i, zero);
          caps.setMatrixAt(i, zero);
          return;
        }
        const jig = quake * Math.sin(t * 38 + i) * 0.04;
        const lean = i === leaner ? hole * 0.16 : 0;
        e3.set(lean * 0.6, h.rot, jig + lean);
        q4.setFromEuler(e3);
        const y = h.y - 0.3 - (i === leaner ? hole * 1.2 : 0);
        m4.compose(p3.set(h.x, y, h.z), q4, s3.set(h.w * Math.min(1, s * 1.1), h.h * s, h.d * Math.min(1, s * 1.1)));
        walls.setMatrixAt(i, m4);
        if (h.flat) {
          roofs.setMatrixAt(i, zero);
          m4.compose(p3.set(h.x, y + h.h * s, h.z), q4, s3.set(h.w * s, s, h.d * s));
          caps.setMatrixAt(i, snow > 0.02 ? m4 : zero);
        } else {
          // roofs land a beat after the walls
          const sr = pop((grow - h.delay - 0.25) / 0.8) * (1 - fold);
          m4.compose(p3.set(h.x, y + h.h * s, h.z), q4, s3.set(h.w * Math.max(sr, 0.001), (h.rh + snow * 0.35) * Math.max(sr, 0.001), h.d * Math.max(sr, 0.001)));
          roofs.setMatrixAt(i, m4);
          caps.setMatrixAt(i, zero);
        }
      });
      walls.instanceMatrix.needsUpdate = roofs.instanceMatrix.needsUpdate = caps.instanceMatrix.needsUpdate = true;

      /* trees pop, sway, burn, frost */
      const gust = wind * (0.55 + 0.45 * Math.sin(t * 5.2));
      trees.forEach((tr, i) => {
        const s = pop((grow - tr.delay) / 0.8) * (1 - fold);
        if (s <= 0.001) {
          crowns.setMatrixAt(i, zero);
          trunks.setMatrixAt(i, zero);
          return;
        }
        let burnt = 0, burning = 0;
        if (tr.forest && fireT > tr.burn) {
          const u = fireT - tr.burn;
          burning = env(u, 0, 2.4, 0.3, 1.1);
          burnt = smooth(0.8, 2.2, u);
        }
        if (tr.forest && t > 46.6) burnt = 0;
        const sway = (gust * 0.22 + Math.sin(t * 9 + tr.phase) * gust * 0.06) * (tr.forest ? 0.7 : 1);
        e3.set(sway, 0, Math.sin(tr.phase) * sway * 0.3);
        q4.setFromEuler(e3);
        const th = tr.h * 0.55 * s;
        m4.compose(p3.set(tr.x, tr.y - 0.2, tr.z), q4, s3.set(s, th, s));
        trunks.setMatrixAt(i, m4);
        const cr = tr.r * s * (1 - burnt * 0.45);
        const lean = sway * (th + cr * 0.6);
        m4.compose(p3.set(tr.x, tr.y + th + cr * 0.7, tr.z + lean), q4, s3.set(cr, cr * 1.15, cr));
        crowns.setMatrixAt(i, m4);
        tc.copy(tr.forest ? EVER : LEAF);
        if (burning > 0) tc.lerp(tr.phase > 3 ? EMBER : FIRE, burning);
        if (burnt > 0) tc.lerp(CHAR, burnt);
        if (snow > 0) tc.lerp(FROST, snow * (tr.forest && ash > 0.5 ? 0.6 : 0.75));
        crowns.setColorAt(i, tc);
      });
      crowns.instanceMatrix.needsUpdate = trunks.instanceMatrix.needsUpdate = true;
      if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;

      /* clouds come for the rain and the snow */
      const cloudy = Math.max(env(t, 3.6, 11, 1.4, 1.6), env(t, 33.4, 40.2, 1.4, 1.6));
      const dark = env(t, 3.6, 11, 1.4, 1.6);
      clouds.visible = cloudy > 0.01;
      (clouds.material as THREEtypes.MeshLambertMaterial).color.setRGB(lerp(1, 0.78, dark), lerp(1, 0.8, dark), lerp(1, 0.83, dark));
      cloudPuffs.forEach((p, i) => {
        const drift = ((p.cx + t * 6 + HX) % (2 * HX)) - HX;
        const s = p.r * cloudy;
        m4.compose(p3.set(drift + p.ox, 46 + p.oy + (1 - cloudy) * 20, p.cz + p.oz), q4.identity(), s3.set(s, s * 0.7, s));
        clouds.setMatrixAt(i, s > 0.01 ? m4 : zero);
      });
      clouds.instanceMatrix.needsUpdate = true;

      /* smoke */
      smoke.visible = fire > 0.01;
      puffs.forEach((p, i) => {
        p.age += dt;
        if (p.age > p.life) {
          p.age = 0;
          p.x = -HX + ((fireT / 4) * 2 * HX) * 0.9 * (0.5 + SR() * 0.6);
          p.z = -HZ + 6 + SR() * 40;
        }
        const u = p.age / p.life;
        const s = (2 + u * 7) * fire * Math.sin(u * Math.PI);
        m4.compose(p3.set(p.x + u * 14, height(p.x, p.z) + 8 + u * 30, p.z), q4.identity(), s3.set(s, s, s));
        smoke.setMatrixAt(i, s > 0.01 ? m4 : zero);
      });
      smoke.instanceMatrix.needsUpdate = true;

      /* particles */
      const mode: Mode = t < 11 ? "rain" : t < 17 ? "heat" : t < 22.6 ? "wind" : t < 28 ? "none" : t < 34 ? "ember" : t < 41 ? "snow" : "none";
      const pa = mode === "rain" ? rain : mode === "heat" ? heat : mode === "wind" ? wind : mode === "ember" ? fire : mode === "snow" ? snowfall : 0;
      stepParts(dt, mode, pa, t);

      /* the fold: the plinth grows into a cube, the town flattens, it all turns */
      content.scale.y = Math.max(0.001, 1 - fold);
      const cube = 70;
      root.scale.set(lerp(1, cube / (2 * HX), fold), 1, lerp(1, cube / (2 * HZ), fold));
      plinth.scale.y = lerp(1, cube / T, fold);
      root.rotation.y = fold * (Math.PI / 4);
      (cubeEdges.material as THREEtypes.LineBasicMaterial).opacity = smooth(0.4, 1, fold) * 0.85;
      plinthMat.color.setHex(0x2a2320).lerp(tmp.set("#151a26"), fold * 0.6);
      const shake = quake * (0.6 + 0.4 * Math.sin(t * 3));
      root.position.set(Math.sin(t * 47) * shake * 0.9, Math.sin(t * 61) * shake * 0.4, Math.cos(t * 53) * shake * 0.7);

      /* camera, with the page's scroll and the pointer */
      const [caz, cel, cd, ctx, ctz] = camAt(t);
      const p = this.pointer;
      const k = Math.min(1, dt * 3 || 1);
      p.sx += (p.x - p.sx) * k;
      p.sy += (p.y - p.sy) * k;
      const sc = this.opts.scroll ? clamp(this.opts.scroll()) : 0;
      const A = ((caz + p.sx * 10) * Math.PI) / 180;
      const E = (clamp(cel + p.sy * 6 + sc * 30 + fold * 4, 8, 85) * Math.PI) / 180;
      const fit = Math.max(HZ / fovT, HX / (fovT * camera.aspect)) * 1.2;
      const D = fit * cd * lerp(1, 0.78, fold) * (1 - sc * 0.2);
      const ty = lerp(2, PLINTH_TOP - cube / 2, fold);
      const gx0 = ctx * (1 - fold), gz0 = ctz * (1 - fold);
      camera.position.set(gx0 + Math.sin(A) * Math.cos(E) * D, ty + Math.sin(E) * D, gz0 + Math.cos(A) * Math.cos(E) * D);
      camera.lookAt(gx0 - Math.sin(A) * D * 0.05 * (1 - fold), ty, gz0 - Math.cos(A) * D * 0.05 * (1 - fold));

      renderer.render(scene, camera);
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
      renderer.domElement.remove();
    };
    this.frame(0);
  }
}
