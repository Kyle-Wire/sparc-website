"use client";

import * as React from "react";
import { useSyncExternalStore } from "react";
import type * as THREEtypes from "three";
import { ModelScene } from "@/components/models/ModelScene";
import { STORM_AHEAD_STAGES } from "@/lib/model-scenes/engine";

/**
 * Field Station's picture as an architect's model (Kyle, 2 Dec 2026: "bring the
 * same architectural design style to the Field Station animation and remove the
 * storm cone"). It is the look of the What If playground (Lot3D): warm white
 * row houses with gable roofs on a slab, soft sun and contact shadows, and
 * colour only where it means something. Here that is the radar: a squall line
 * of rain cells, each born, maturing and raining out, carried by the steering
 * wind across the neighbourhood toward one house. The radar is painted on the
 * ground and on the roofs it passes over, rain falls under the heavy cells,
 * the sun dims while the storm is overhead, and the rain that fell stays on
 * the ground for the After stage. Field Station's five stages light in turn
 * below the model. There is no forecast cone. Seen bird's-eye, straight
 * down, and framed so the model fills the whole box (Kyle, 2 Dec 2026).
 *
 * An illustration, not a result: a made-up block, a made-up storm, no
 * numbers. Seeded, so every reader sees the same town. Plays while on screen,
 * with a Pause button (WCAG 2.2.2); reduced motion gets one still at "Storm
 * here". Without WebGL it falls back to the flat canvas scene in
 * src/lib/model-scenes/engine.ts.
 */

/* ---------------- the made-up town, in metres (x east, z south) ---------------- */
const SX = 380, SZ = 206;
const BW = 62, BD = 40, ST = 12; // block width and depth, street width
const NBX = 5, NBZ = 4;
const BX0 = -(NBX * BW + (NBX - 1) * ST) / 2, BZ0 = -(NBZ * BD + (NBZ - 1) * ST) / 2;
const PARK = { kx: 1, kz: 2 };
const MINE = { kx: 3, kz: 1, x: 72 }; // your house: south row of this block, nearest this x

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

function makeTown() {
  const r = seeded(1899);
  const houses: House[] = [];
  const trees: Tree[] = [];
  let mine = -1;
  for (let kx = 0; kx < NBX; kx++)
    for (let kz = 0; kz < NBZ; kz++) {
      const x0 = BX0 + kx * (BW + ST), z0 = BZ0 + kz * (BD + ST);
      if (kx === PARK.kx && kz === PARK.kz) {
        for (let q = 0; q < 16; q++) trees.push({ x: x0 + 5 + r() * (BW - 10), z: z0 + 5 + r() * (BD - 10), r: 2.6 + r() * 1.6 });
        continue;
      }
      // two rows of row houses, one facing each long street, built in runs of one height
      for (const side of [-1, 1]) {
        let x = x0 + 1.5, runLeft = 0, h = 7, pitch = 0.62;
        while (x < x0 + BW - 6.5) {
          if (runLeft <= 0) {
            runLeft = 3 + Math.floor(r() * 4);
            h = 5.8 + r() * 2.6;
            pitch = 0.55 + r() * 0.22;
            if (r() < 0.18 && x > x0 + 8) x += 2.5; // an alley between runs
          }
          const w = Math.min(5.0 + r() * 1.5, x0 + BW - 1.5 - x);
          const d = 10 + r() * 2;
          const z = side > 0 ? z0 + BD - 1.5 - d / 2 : z0 + 1.5 + d / 2;
          if (kx === MINE.kx && kz === MINE.kz && side > 0 && mine < 0 && x + w / 2 > MINE.x) mine = houses.length;
          houses.push({ x: x + w / 2, z, w, d, h, pitch });
          x += w;
          runLeft--;
        }
        // a few trees in the back yards
        for (let q = 0; q < 3; q++) if (r() < 0.55) trees.push({ x: x0 + 6 + r() * (BW - 12), z: z0 + BD / 2 + (r() - 0.5) * 3, r: 2.2 + r() * 1.3 });
      }
    }
  // street trees along every street, on both kerbs
  for (let kz = 0; kz <= NBZ; kz++) {
    const zs = BZ0 + kz * (BD + ST) - ST / 2;
    for (const off of [-4.4, 4.4])
      for (let x = -SX / 2 + 8; x < SX / 2 - 6; x += 12 + r() * 4) if (r() < 0.62 && Math.abs(zs + off) < SZ / 2 - 2) trees.push({ x, z: zs + off, r: 1.9 + r() * 1.1 });
  }
  for (let kx = 1; kx < NBX; kx++) {
    const xs = BX0 + kx * (BW + ST) - ST / 2;
    for (const off of [-4.4, 4.4]) for (let z = -SZ / 2 + 8; z < SZ / 2 - 6; z += 12 + r() * 4) if (r() < 0.55) trees.push({ x: xs + off, z, r: 1.9 + r() * 1.1 });
  }
  return { houses, trees, mine: Math.max(0, mine) };
}

/* ---------------- the storm ---------------- */
const LOOP = 25;
const U0 = -430, U1 = 340; // distance of the storm's centre from the house along its track, start to end of the loop
const TH = -0.12; // the steering wind: toward the east, a little north
const DIR = { x: Math.cos(TH), z: Math.sin(TH) };
const NRM = { x: -DIR.z, z: DIR.x };
const uAt = (t: number) => U0 + ((U1 - U0) * (t % LOOP)) / LOOP;
const stageOf = (u: number) => (u < -360 ? 0 : u < -230 ? 1 : u < -90 ? 2 : u < 130 ? 3 : 4);
const STILL_T = ((-20 - U0) / (U1 - U0)) * LOOP; // "Storm here", over the house
const RW = 190, RH = 103; // radar grid, 2 m a cell

const STAGE_COL = ["#6b6962", "#9c5e12", "#b8481f", "#0b6a88", "#4e7a4a"];
const STAGE_LINE = [
  "Nothing on course. We keep reading the official forecasts.",
  "An official forecast now puts your area in the storm's way.",
  "Your house's own models run on the forecast storm.",
  "What the models show, beside the official word.",
  "We run the rain that actually fell, and compare.",
];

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
function fbm(x: number, y: number) {
  return (vnoise(x, y) * 4 + vnoise(x * 2.03, y * 2.03) * 2 + vnoise(x * 4.1, y * 4.1)) / 7;
}
type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const RADAR: [number, RGB][] = [[0, hex("#cfe7ef")], [0.35, hex("#5aa3c0")], [0.62, hex("#0b6a88")], [0.8, hex("#e0a93b")], [1, hex("#c8442c")]];
const FELL = hex("#7fa9bd");
function ramp(t: number): RGB {
  for (let k = 1; k < RADAR.length; k++)
    if (t <= RADAR[k][0]) {
      const [a, ca] = RADAR[k - 1], [b, cb] = RADAR[k];
      const f = (t - a) / (b - a);
      return [lerp(ca[0], cb[0], f), lerp(ca[1], cb[1], f), lerp(ca[2], cb[2], f)];
    }
  return RADAR[RADAR.length - 1][1];
}

const RM = "(prefers-reduced-motion: reduce)";
const subscribeRM = (cb: () => void) => {
  const mq = window.matchMedia(RM);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

interface Api {
  play: () => void;
  pause: () => void;
}

/** Words drawn on the scene, so the Spanish page can pass its own. English is the default. */
export type StormSceneWords = {
  house: string; heavy: string; fell: string; chip: string; models: string;
  runs: [string, string, string]; legend: [string, string]; play: string; pause: string;
  stages: readonly string[]; lines: readonly string[];
};
export const STORM_SCENE_EN: StormSceneWords = {
  house: "your house", heavy: "heaviest rain", fell: "the rain that fell", chip: "A storm on course for one house",
  models: "Your house's models", runs: ["lighter", "middle", "heavier"], legend: ["radar: light rain", "heavy"],
  play: "Play", pause: "Pause", stages: STORM_AHEAD_STAGES, lines: STAGE_LINE,
};

export function StormAheadScene({ label, words = STORM_SCENE_EN }: { label: string; words?: StormSceneWords }) {
  const host = React.useRef<HTMLDivElement>(null);
  const svg = React.useRef<SVGSVGElement>(null);
  const bars = React.useRef<(HTMLSpanElement | null)[]>([]);
  const api = React.useRef<Api | null>(null);
  const userPaused = React.useRef(false);
  const [ok, setOk] = React.useState<boolean | null>(null);
  const [stage, setStage] = React.useState(3);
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
      renderer.domElement.className = "sa3d-gl";
      el.prepend(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color("#ebebea");
      const camera = new THREE.PerspectiveCamera(26, el.clientWidth / el.clientHeight, 5, 3000);
      const hemi = new THREE.HemisphereLight(0xffffff, 0xb8b0a2, 1.7);
      scene.add(hemi);
      const sunL = new THREE.DirectionalLight(0xfff3e2, 2.6);
      sunL.position.set(-120, 210, 150);
      sunL.castShadow = true;
      sunL.shadow.mapSize.set(2048, 2048);
      Object.assign(sunL.shadow.camera, { left: -215, right: 215, top: 150, bottom: -150, near: 10, far: 700 });
      sunL.shadow.bias = -0.0006;
      sunL.shadow.normalBias = 0.4;
      scene.add(sunL, sunL.target);

      const town = makeTown();
      const mine = town.houses[town.mine];

      // the radar, a small canvas painted every frame and draped over the ground and the roofs
      const rc = document.createElement("canvas");
      rc.width = RW;
      rc.height = RH;
      const rg = rc.getContext("2d")!;
      const rimg = rg.createImageData(RW, RH);
      const radarTex = new THREE.CanvasTexture(rc);
      radarTex.colorSpace = THREE.SRGBColorSpace;
      radarTex.minFilter = radarTex.magFilter = THREE.LinearFilter;
      const shared = { radarMap: { value: radarTex }, slab: { value: new THREE.Vector2(SX, SZ) } };
      const drape = (m: THREEtypes.Material, mix: number) => {
        m.onBeforeCompile = (sh) => {
          Object.assign(sh.uniforms, shared, { radarMix: { value: mix } });
          sh.vertexShader =
            "varying vec2 vRadarXZ;\n" +
            sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n  vRadarXZ = (modelMatrix * vec4(transformed, 1.0)).xz;");
          sh.fragmentShader =
            "uniform sampler2D radarMap;\nuniform vec2 slab;\nuniform float radarMix;\nvarying vec2 vRadarXZ;\n" +
            sh.fragmentShader.replace(
              "#include <map_fragment>",
              "#include <map_fragment>\n  vec4 rdr = texture2D(radarMap, vec2(vRadarXZ.x / slab.x + 0.5, 0.5 - vRadarXZ.y / slab.y));\n  diffuseColor.rgb = mix(diffuseColor.rgb, rdr.rgb, rdr.a * radarMix);",
            );
        };
      };

      // the slab: streets, pavements, lots and yards painted on top, dark sides
      const PPM = 3;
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
          g.fillStyle = "#ebe7de"; // pavement
          g.fillRect(gx(x0 - 2.5), gz(z0 - 2.5), (BW + 5) * PPM, (BD + 5) * PPM);
          const park = kx === PARK.kx && kz === PARK.kz;
          g.fillStyle = park ? "#d8e2c3" : "#f4f2ec";
          g.fillRect(gx(x0), gz(z0), BW * PPM, BD * PPM);
          if (park) {
            g.strokeStyle = "#ebe7de";
            g.lineWidth = 2.2 * PPM;
            g.beginPath();
            g.moveTo(gx(x0), gz(z0 + BD));
            g.quadraticCurveTo(gx(x0 + BW * 0.45), gz(z0 + BD * 0.4), gx(x0 + BW), gz(z0));
            g.stroke();
          } else {
            g.fillStyle = "#dfe7cc"; // back yards
            g.fillRect(gx(x0 + 1), gz(z0 + 13.5), (BW - 2) * PPM, (BD - 27) * PPM);
          }
        }
      const groundTex = new THREE.CanvasTexture(gc);
      groundTex.colorSpace = THREE.SRGBColorSpace;
      groundTex.anisotropy = 8;
      const topM = new THREE.MeshLambertMaterial({ map: groundTex });
      drape(topM, 0.88);
      const sideM = new THREE.MeshLambertMaterial({ color: 0x1a1416 });
      const slab = new THREE.Mesh(new THREE.BoxGeometry(SX, 4, SZ), [sideM, sideM, topM, sideM, sideM, sideM]);
      slab.position.y = -2;
      slab.receiveShadow = true;
      scene.add(slab);
      // the box's top face takes the texture with v up toward -z, matching the radar's mapping

      // the houses: warm white walls, pale gable roofs with eaves, grey edges
      const wallM = new THREE.MeshStandardMaterial({ color: 0xf6f3ec, roughness: 0.92 });
      const roofM = new THREE.MeshStandardMaterial({ color: 0xd7d1c6, roughness: 0.85 });
      drape(roofM, 0.62);
      const edgeM = new THREE.LineBasicMaterial({ color: 0x8a8076, transparent: true, opacity: 0.32 });
      const walls: THREEtypes.BufferGeometry[] = [], roofs: THREEtypes.BufferGeometry[] = [], gables: THREEtypes.BufferGeometry[] = [];
      const addHouse = (b: House, W: THREEtypes.BufferGeometry[], R: THREEtypes.BufferGeometry[], G: THREEtypes.BufferGeometry[]) => {
        const wg = new THREE.BoxGeometry(b.w, b.h, b.d);
        wg.translate(b.x, b.h / 2, b.z);
        W.push(wg);
        // ridge along the street (x); 0.3 m eaves front and back, flush at the party walls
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
      town.houses.forEach((b, k) => k !== town.mine && addHouse(b, walls, roofs, gables));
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
      // your house: the same white, picked out with ink edges and a ring on the ground
      const mw: THREEtypes.BufferGeometry[] = [], mr: THREEtypes.BufferGeometry[] = [], mg: THREEtypes.BufferGeometry[] = [];
      addHouse(mine, mw, mr, mg);
      const inkM = new THREE.LineBasicMaterial({ color: 0x141414, transparent: true, opacity: 0.85 });
      addMerged(mw, wallM, true, inkM);
      // its roof stays white under the radar, so it reads at a glance, and a pin stands over it
      addMerged(mr, new THREE.MeshStandardMaterial({ color: 0xfbf9f4, roughness: 0.85 }), true, inkM);
      const ridgeY = mine.h + (mine.d / 2) * mine.pitch;
      const pinM = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.5 });
      const pinHead = new THREE.Mesh(new THREE.SphereGeometry(1.5, 20, 14), pinM);
      pinHead.position.set(mine.x, ridgeY + 9, mine.z);
      const pinStem = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 8.4, 8), pinM);
      pinStem.position.set(mine.x, ridgeY + 4.6, mine.z);
      pinHead.castShadow = pinStem.castShadow = true;
      scene.add(pinHead, pinStem);
      addMerged(mg, wallM, false);
      const ringM = new THREE.MeshBasicMaterial({ color: 0x141414, transparent: true, opacity: 0.55, depthWrite: false });
      const ring = new THREE.Mesh(new THREE.RingGeometry(9.2, 9.9, 64).rotateX(-Math.PI / 2), ringM);
      ring.position.set(mine.x, 0.06, mine.z);
      scene.add(ring);
      const pulseM = new THREE.MeshBasicMaterial({ color: 0x0b6a88, transparent: true, opacity: 0, depthWrite: false });
      const pulse = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 64).rotateX(-Math.PI / 2), pulseM);
      pulse.position.set(mine.x, 0.08, mine.z);
      scene.add(pulse);

      // trees: low-poly crowns in sage, thin trunks
      const crowns: THREEtypes.BufferGeometry[] = [], trunks: THREEtypes.BufferGeometry[] = [];
      for (const t of town.trees) {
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

      // rain: short streaks that fall only under the heavy cells
      const NDROP = 900;
      const dr = seeded(77);
      const drops = Array.from({ length: NDROP }, () => ({ x: 0, z: 0, y: dr() * 60, v: 26 + dr() * 10, live: false }));
      const rainPos = new Float32Array(NDROP * 6);
      const rainG = new THREE.BufferGeometry();
      rainG.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
      const rainM = new THREE.LineBasicMaterial({ color: 0x0b4f68, transparent: true, opacity: 0.42, depthWrite: false });
      const rain = new THREE.LineSegments(rainG, rainM);
      rain.frustumCulled = false;
      scene.add(rain);

      // the squall line: rain cells across the track, each with its own life cycle
      const cr = seeded(11);
      // a leading line of strong cells, bowed forward in the middle, and the
      // lighter stratiform rain that trails behind a squall line
      const cells = [
        ...Array.from({ length: 11 }, (_, k) => ({
          a: (k / 10 - 0.5) * 250 + (cr() - 0.5) * 30,
          b: (cr() - 0.5) * 40 - Math.abs(k / 10 - 0.5) * 70,
          sig: 24 + cr() * 16,
          amp: 0.6 + cr() * 0.45,
          life: 5 + cr() * 4,
          ph: cr() * 9,
        })),
        ...Array.from({ length: 9 }, (_, k) => ({
          a: (k / 8 - 0.5) * 230 + (cr() - 0.5) * 40,
          b: -70 - cr() * 90,
          sig: 40 + cr() * 18,
          amp: 0.28 + cr() * 0.14,
          life: 9 + cr() * 5,
          ph: cr() * 12,
        })),
      ];
      const Z = new Float32Array(RW * RH);
      const ACC = new Float32Array(RW * RH);
      const cellAt = (x: number, z: number) => clamp(Math.floor((z + SZ / 2) / (SZ / RH)), 0, RH - 1) * RW + clamp(Math.floor((x + SX / 2) / (SX / RW)), 0, RW - 1);
      let heavy = { x: 0, z: 0, a: 0 };
      let lastU = U0;

      const paint = (t: number, dt: number) => {
        const u = uAt(t);
        if (u < lastU) ACC.fill(0); // a new loop: the ground dries
        lastU = u;
        const cx = mine.x + DIR.x * u, cz = mine.z + DIR.z * u;
        // the storm deepens as it comes and weakens once past
        const grow = smooth(U0 + 30, -260, u) * (1 - 0.6 * smooth(170, U1, u));
        let best = 0;
        const pos = cells.map((c) => {
          const age = ((t + c.ph) % c.life) / c.life;
          const a = c.amp * grow * Math.sin(Math.PI * age) ** 1.4;
          const x = cx + NRM.x * c.a + DIR.x * (c.b + age * 24), z = cz + NRM.z * c.a + DIR.z * (c.b + age * 24);
          if (a > best && Math.abs(x) < SX / 2 - 20 && Math.abs(z) < SZ / 2 - 20) {
            best = a;
            heavy = { x, z, a };
          }
          return { x, z, a, s2: 2 * c.sig * c.sig };
        });
        if (best === 0) heavy = { x: 0, z: 0, a: 0 };
        const after = smooth(140, 210, u) * (1 - smooth(U1 - 45, U1 - 5, u));
        const d = rimg.data;
        for (let j = 0; j < RH; j++) {
          const z = -SZ / 2 + (j + 0.5) * (SZ / RH);
          for (let i = 0; i < RW; i++) {
            const x = -SX / 2 + (i + 0.5) * (SX / RW);
            const k = j * RW + i;
            let v = 0;
            for (const p of pos) {
              const d2 = (x - p.x) ** 2 + (z - p.z) ** 2;
              if (d2 < 9 * p.s2) v += p.a * Math.exp(-d2 / p.s2);
            }
            if (v > 0.05) v *= 0.35 + 1.0 * fbm((x - cx) / 22 + t * 0.12, (z - cz) / 22);
            Z[k] = v;
            if (v > 0.12) ACC[k] += v * dt;
            const o = k * 4;
            const ra = v > 0.05 ? smooth(0.08, 0.3, v) : 0;
            const fa = clamp(ACC[k] / 1.4) * 0.75 * after;
            if (ra <= 0.001 && fa <= 0.001) {
              d[o + 3] = 0;
              continue;
            }
            const col = ramp(clamp(v / 1.3));
            // where both show, the radar wins: blend over the rain that fell
            const al = ra + fa * (1 - ra);
            const w = ra / Math.max(al, 1e-6);
            d[o] = lerp(FELL[0], col[0], w);
            d[o + 1] = lerp(FELL[1], col[1], w);
            d[o + 2] = lerp(FELL[2], col[2], w);
            d[o + 3] = 255 * al;
          }
        }
        rg.putImageData(rimg, 0, 0);
        radarTex.needsUpdate = true;
        return { u, grow, after };
      };

      const v3 = new THREE.Vector3();
      const toScreen = (x: number, y: number, z: number) => {
        v3.set(x, y, z).project(camera);
        return { x: ((v3.x + 1) / 2) * el.clientWidth, y: ((1 - v3.y) / 2) * el.clientHeight };
      };
      const setLabel = (id: string, on: boolean, at?: { x: number; y: number }, dx = 0, dy = 0) => {
        const gEl = svg.current?.querySelector<SVGGElement>(`[data-l="${id}"]`);
        if (!gEl) return;
        gEl.style.display = on && at ? "" : "none";
        if (!on || !at) return;
        const line = gEl.querySelector("line")!, text = gEl.querySelector("text")!, dot = gEl.querySelector("circle")!;
        line.setAttribute("x1", String(at.x));
        line.setAttribute("y1", String(at.y));
        line.setAttribute("x2", String(at.x + dx));
        line.setAttribute("y2", String(at.y + dy + (dy < 0 ? 4 : -12)));
        dot.setAttribute("cx", String(at.x));
        dot.setAttribute("cy", String(at.y));
        text.setAttribute("x", String(at.x + dx));
        text.setAttribute("y", String(at.y + dy));
        text.setAttribute("text-anchor", dx < 0 ? "end" : "start");
      };

      let lastStage = -1;
      // bird's-eye, straight down (Kyle, 2 Dec 2026), framed so the model fills
      // the whole box: the view never reaches the slab's edges
      const place = () => {
        const w = el.clientWidth, h = el.clientHeight;
        camera.aspect = w / h;
        const halfV = (camera.fov / 2) * (Math.PI / 180), halfH = Math.atan(Math.tan(halfV) * camera.aspect);
        // the widest view that stays inside the slab, centred on the town, or on your house when the box is narrow
        const dist = Math.min(SX / 2 / Math.tan(halfH), SZ / 2 / Math.tan(halfV)) * 0.97;
        const halfW = dist * Math.tan(halfH), halfD = dist * Math.tan(halfV);
        const cx = clamp(mine.x - 12, -SX / 2 + halfW, SX / 2 - halfW);
        const cz = clamp(mine.z + 10, -SZ / 2 + halfD, SZ / 2 - halfD);
        camera.up.set(0, 0, -1);
        camera.position.set(cx, dist, cz + 0.001);
        camera.lookAt(cx, 0, cz);
        camera.updateProjectionMatrix();
      };

      const frame = (t: number, dt: number, still: boolean) => {
        const { u, grow } = paint(t, dt);
        const st = stageOf(u);
        if (st !== lastStage) {
          lastStage = st;
          setStage(st);
        }
        place();
        // the sun dims while the storm is overhead
        const over = clamp(Z[cellAt(mine.x, mine.z)] / 0.9);
        const dim = Math.max(over * 0.8, grow * 0.25);
        sunL.intensity = lerp(2.6, 1.1, dim);
        hemi.intensity = lerp(1.7, 1.25, dim);
        // rain under the heavy cells
        for (let q = 0; q < NDROP; q++) {
          const p = drops[q];
          if (!still) p.y -= p.v * dt;
          if (p.y < 0 || !p.live || still) {
            // respawn somewhere in the storm; live only if the radar there is heavy
            const al = u - 180 + dr() * 300, ac = (dr() - 0.5) * 270;
            p.x = mine.x + DIR.x * al + NRM.x * ac;
            p.z = mine.z + DIR.z * al + NRM.z * ac;
            p.y = still ? dr() * 26 : 22 + dr() * 8;
            p.live = Math.abs(p.x) < SX / 2 && Math.abs(p.z) < SZ / 2 && Z[cellAt(p.x, p.z)] > 0.3;
          }
          const o = q * 6;
          if (!p.live) {
            rainPos.fill(0, o, o + 6);
            rainPos[o + 1] = rainPos[o + 4] = -50;
            continue;
          }
          const sx = p.x + (30 - p.y) * 0.5;
          rainPos[o] = sx;
          rainPos[o + 1] = p.y;
          rainPos[o + 2] = p.z;
          rainPos[o + 3] = sx - 1.6;
          rainPos[o + 4] = p.y + 2.4;
          rainPos[o + 5] = p.z;
        }
        rainG.attributes.position.needsUpdate = true;
        // your house: a ring of colour while the storm is here
        if (st === 3 && !still) {
          const ph = (t * 0.7) % 1;
          pulse.scale.setScalar(10 + ph * 26);
          pulseM.opacity = 0.55 * (1 - ph);
        } else pulseM.opacity = 0;
        renderer.render(scene, camera);
        // labels and the model runs, in screen space
        const w = el.clientWidth;
        const hp = toScreen(mine.x, mine.h + mine.d * mine.pitch * 0.5 + 9, mine.z);
        if (w < 520) setLabel("house", true, hp, 22, 46);
        else setLabel("house", true, hp, 26, -40);
        const showHeavy = w >= 480 && heavy.a > 0.35 && st >= 1 && st <= 3 && Math.hypot(heavy.x - mine.x, heavy.z - mine.z) > 60;
        setLabel("heavy", showHeavy, showHeavy ? toScreen(heavy.x, 0, heavy.z) : undefined, -30, -58);
        setLabel("fell", st === 4 && u > 175 && u < U1 - 40, toScreen(mine.x - 40, 0, mine.z + 26), -24, 46);
        const prog = st === 2 ? smooth(-230, -110, u) : st >= 3 ? 1 : 0;
        bars.current.forEach((b, q) => b && (b.style.transform = `scaleX(${clamp(prog * 1.25 - q * 0.12)})`));
      };

      let t = STILL_T, last = 0, raf = 0, running = false;
      const loop = (now: number) => {
        if (!running) return;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        t += dt;
        frame(t, dt, false);
        raf = requestAnimationFrame(loop);
      };
      // the still: the storm over the house
      const still = () => {
        t = STILL_T;
        frame(STILL_T, 0, true);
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
      const fit = () => {
        renderer.setSize(el.clientWidth, el.clientHeight);
        if (!running) frame(t, 0, t === STILL_T);
      };
      const ro = new ResizeObserver(fit);
      ro.observe(el);
      still();
      setOk(true);

      // play while on screen and the tab is visible, unless paused or reduced motion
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
        radarTex.dispose();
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

  if (ok === false) return <ModelScene slug="stormahead" mode="auto" label={label} />;

  const runs = stage === 2 || stage === 3;
  return (
    <div className="sa3d">
      <div ref={host} className="sa3d-stage" role="img" aria-label={label}>
        <svg ref={svg} className="sa3d-labels" aria-hidden>
          {[
            ["house", words.house],
            ["heavy", words.heavy],
            ["fell", words.fell],
          ].map(([id, text]) => (
            <g key={id} data-l={id} style={{ display: "none" }}>
              <line className="ma-leader" />
              <circle r={2.6} className="sa3d-dot" />
              <text className="ma-label">{text}</text>
            </g>
          ))}
        </svg>
        <div className="sa3d-chip" aria-hidden>
          <b>{words.chip}</b>
          <span>{words.lines[stage]}</span>
        </div>
        <div className="sa3d-runs" aria-hidden data-on={runs ? "" : undefined}>
          <b>{words.models}</b>
          {words.runs.map((n, q) => (
            <div key={n} className="sa3d-run">
              <span>{n}</span>
              <i>
                <span ref={(e) => void (bars.current[q] = e)} style={{ background: ["#5aa3c0", "#0b6a88", "#c8442c"][q] }} />
              </i>
            </div>
          ))}
        </div>
        <div className="sa3d-legend" aria-hidden>
          <span>{words.legend[0]}</span>
          <i />
          <span>{words.legend[1]}</span>
        </div>
        {!reduced && ok && (
          <button type="button" className="model-scene-btn" onClick={toggle} aria-pressed={!playing}>
            {playing ? words.pause : words.play}
          </button>
        )}
      </div>
      <ol className="sa3d-stages" aria-hidden>
        {words.stages.map((s, q) => (
          <li key={s} data-on={q === stage ? "" : undefined} data-past={q < stage ? "" : undefined} style={{ ["--sc" as string]: STAGE_COL[q] } as React.CSSProperties}>
            {s}
          </li>
        ))}
      </ol>
    </div>
  );
}
