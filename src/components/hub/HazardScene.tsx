"use client";

import * as React from "react";
import { useSyncExternalStore } from "react";
import type * as THREEtypes from "three";
import { BW, BD, BX0, BZ0, NBX, NBZ, PARK, ST, SX, SZ, WILD_X, YARD, buildTown3D, clamp, fbm, lerp, seeded, smooth } from "@/components/stormahead/town3d";

/**
 * Field Station's other hazards, drawn exactly like the rain scene (Kyle, 9 Dec 2026: "all of them need to look like
 * the rain and flooding animation and map ... bird's eye view, fill up the whole frame ... the same house throughout"):
 * the same made-up town and the same house (components/stormahead/town3d.ts), seen straight down, filling the box,
 * with each hazard painted on the ground and roofs and moving.
 *
 * - wind: the wind's speed across the block, faster along the streets it runs down, slower in the lee of the rows,
 *   with gusts passing and streaks carried by it.
 * - fire: smoke from a fire off to the west-southwest drifting over the block, the forecast wind, and the three
 *   defensible-space zones (5, 30 and 100 ft) around the house. The fire itself is off the frame, 9 miles away.
 * - heat: how it feels outdoors (PET) through an afternoon, hottest on open paving, coolest under trees, with the
 *   sun and the shadows moving.
 * - cold: before dawn, the cold wind's exposure, snow falling and drifting into the lee of the houses.
 * - ground: ten years of radar passes, each sweep adding to a slow, slight settling under one corner.
 *
 * Illustrations, not results: a made-up block, made-up weather, no numbers. Plays while on screen with a Pause
 * button; reduced motion gets one still.
 */

export type HazardMode = "wind" | "fire" | "heat" | "cold" | "ground";

export type HazardSceneWords = {
  house: string;
  /** The label at the map's west edge in each of the five stages ("" hides it). */
  fireEdge: string[];
  play: string;
  pause: string;
  chip: Record<HazardMode, string>;
  /** One line per stage, five each. */
  line: Record<HazardMode, string[]>;
  legend: Record<HazardMode, [string, string]>;
};

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const ramp = (stops: [number, string][]) => {
  const s = stops.map(([t, c]) => [t, hex(c)] as [number, RGB]);
  return (t: number): RGB => {
    for (let k = 1; k < s.length; k++)
      if (t <= s[k][0]) {
        const f = (t - s[k - 1][0]) / (s[k][0] - s[k - 1][0]);
        return [lerp(s[k - 1][1][0], s[k][1][0], f), lerp(s[k - 1][1][1], s[k][1][1], f), lerp(s[k - 1][1][2], s[k][1][2], f)];
      }
    return s[s.length - 1][1];
  };
};
export const RAMPS: Record<HazardMode, [number, string][]> = {
  wind: [[0, "#eef2e6"], [0.45, "#8fb08a"], [0.75, "#3f6b4e"], [1, "#c98b2a"]],
  fire: [[0, "#f1e2b4"], [0.5, "#e0943f"], [1, "#b8341f"]],
  heat: [[0, "#f6e3a6"], [0.45, "#e9a04f"], [0.75, "#d0602b"], [1, "#a92a1c"]],
  cold: [[0, "#dbe8f3"], [0.45, "#8fb3d1"], [0.75, "#4f7fb0"], [1, "#25507f"]],
  ground: [[0, "#f3ead8"], [0.5, "#c9a06a"], [1, "#7a4f12"]],
};
// Round 4 (Kyle, 9 Dec 2026): every hazard plays through the five stages, like the rain scene. One loop = five stages.
const LOOP: Record<HazardMode, number> = { wind: 25, fire: 30, heat: 25, cold: 28, ground: 25 };
const STILL: Record<HazardMode, number> = { wind: 0.7, fire: 0.72, heat: 0.7, cold: 0.9, ground: 0.95 };
/** How strong each hazard is drawn in each stage (Quiet, Watching, Preparing, Here, After). */
const LEVEL: Record<HazardMode, number[]> = {
  wind: [0.12, 0.35, 0.62, 1, 0.3],
  fire: [0, 0.22, 0.55, 1, 0.08],
  heat: [0.3, 0.55, 0.8, 1, 0.42],
  cold: [0.25, 0.45, 0.7, 1, 0.55],
  ground: [0.05, 0.3, 0.55, 0.85, 0.9],
};
/** The level at loop phase f, easing from one stage's level to the next over the last quarter of each stage. */
const levelAt = (mode: HazardMode, f: number) => {
  const L = LEVEL[mode], x = f * 5, s = Math.min(4, Math.floor(x)), g = x - s;
  const next = s < 4 ? L[s + 1] : L[0];
  return lerp(L[s], next, smooth(0.75, 1, g));
};

const RW = 190, RH = 103;
const RM = "(prefers-reduced-motion: reduce)";
const subscribeRM = (cb: () => void) => {
  const mq = window.matchMedia(RM);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

/** What each drape cell is: 0 street, 1 pavement, 2 back yard, 3 front lot, 4 park, 5 wildland; plus tree cover and house. */
function classify(town: ReturnType<typeof buildTown3D>["town"]) {
  const kind = new Uint8Array(RW * RH), tree = new Float32Array(RW * RH), house = new Uint8Array(RW * RH), leeS = new Float32Array(RW * RH);
  for (let j = 0; j < RH; j++) {
    const z = -SZ / 2 + (j + 0.5) * (SZ / RH);
    for (let i = 0; i < RW; i++) {
      const x = -SX / 2 + (i + 0.5) * (SX / RW);
      let k = x < WILD_X - ST / 2 ? 5 : 0;
      for (let kx = 2; kx < NBX && !k; kx++)
        for (let kz = 0; kz < NBZ; kz++) {
          const x0 = BX0 + kx * (BW + ST), z0 = BZ0 + kz * (BD + ST);
          if (x >= x0 - 2.5 && x <= x0 + BW + 2.5 && z >= z0 - 2.5 && z <= z0 + BD + 2.5) {
            const inside = x >= x0 && x <= x0 + BW && z >= z0 && z <= z0 + BD;
            if (!inside) k = 1;
            else if (kx === PARK.kx && kz === PARK.kz) k = 4;
            else k = z > z0 + YARD && z < z0 + BD - YARD ? 2 : 3;
            break;
          }
        }
      kind[j * RW + i] = k;
    }
  }
  const cell = (x: number, z: number) => [Math.floor((x + SX / 2) / (SX / RW)), Math.floor((z + SZ / 2) / (SZ / RH))];
  for (const t of town.trees) {
    const [ci, cj] = cell(t.x, t.z);
    const rc = Math.ceil((t.r + 1) / (SX / RW));
    for (let j = cj - rc; j <= cj + rc; j++)
      for (let i = ci - rc; i <= ci + rc; i++) {
        if (i < 0 || j < 0 || i >= RW || j >= RH) continue;
        const x = -SX / 2 + (i + 0.5) * (SX / RW), z = -SZ / 2 + (j + 0.5) * (SZ / RH);
        const d = Math.hypot(x - t.x, z - t.z);
        tree[j * RW + i] = Math.max(tree[j * RW + i], 1 - smooth(t.r * 0.7, t.r + 1.2, d));
      }
  }
  for (const b of town.houses) {
    const [i0, j0] = cell(b.x - b.w / 2, b.z - b.d / 2), [i1, j1] = cell(b.x + b.w / 2, b.z + b.d / 2);
    for (let j = Math.max(0, j0); j <= Math.min(RH - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(RW - 1, i1); i++) house[j * RW + i] = 1;
    // the lee to the south-east of each house (cold wind from the north-west): where snow drifts
    const [, jl] = cell(0, b.z + b.d / 2 + 6);
    for (let j = Math.max(0, j1 + 1); j <= Math.min(RH - 1, jl); j++)
      for (let i = Math.max(0, i0); i <= Math.min(RW - 1, i1 + 1); i++) leeS[j * RW + i] = Math.max(leeS[j * RW + i], 1 - (j - j1) / Math.max(1, jl - j1 + 1));
  }
  return { kind, tree, house, leeS };
}

export function HazardScene({ mode, label, words, stages, colors }: { mode: HazardMode; label: string; words: HazardSceneWords; stages: string[]; colors: string[] }) {
  const host = React.useRef<HTMLDivElement>(null);
  const trackRef = React.useRef<HTMLOListElement>(null);
  const edgeRef = React.useRef<SVGTextElement>(null);
  const svg = React.useRef<SVGSVGElement>(null);
  const lineRef = React.useRef<HTMLSpanElement>(null);
  const api = React.useRef<{ play: () => void; pause: () => void } | null>(null);
  const userPaused = React.useRef(false);
  const [ok, setOk] = React.useState<boolean | null>(null);
  const [playing, setPlaying] = React.useState(false);
  const reduced = useSyncExternalStore(subscribeRM, () => window.matchMedia(RM).matches, () => false);
  const wordsRef = React.useRef(words);
  React.useEffect(() => {
    wordsRef.current = words;
  }, [words]);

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
        renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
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
      scene.add(new THREE.HemisphereLight(0xffffff, 0xb8b0a2, mode === "cold" ? 1.4 : 1.7));
      const sunL = new THREE.DirectionalLight(mode === "cold" ? 0xdfe8ff : 0xfff3e2, mode === "cold" ? 1.6 : 2.6);
      sunL.position.set(-120, 210, 150);
      sunL.castShadow = true;
      sunL.shadow.mapSize.set(2048, 2048);
      Object.assign(sunL.shadow.camera, { left: -215, right: 215, top: 150, bottom: -150, near: 10, far: 700 });
      sunL.shadow.bias = -0.0006;
      sunL.shadow.normalBias = 0.4;
      scene.add(sunL, sunL.target);

      const T = buildTown3D(THREE, merge, scene, RW, RH, { drapeWild: mode === "fire" });
      const { mine, rg, rimg, radarTex, groundTex, pulse, pulseM } = T;
      const C = classify(T.town);
      const col = ramp(RAMPS[mode]);
      const ACC = new Float32Array(RW * RH); // snow that has settled
      const idx = (i: number, j: number) => j * RW + i;
      const X = (i: number) => -SX / 2 + (i + 0.5) * (SX / RW), Zc = (j: number) => -SZ / 2 + (j + 0.5) * (SZ / RH);

      // the wind (and the fire's forecast wind): from the west-southwest, toward the east-north-east
      const WD = { x: Math.cos(-0.32), z: Math.sin(-0.32) };
      // the cold wind: from the north-west, toward the south-east
      const CD = { x: Math.cos(0.6), z: Math.sin(0.6) };
      const windAt = (i: number, j: number, t: number) => {
        const k = C.kind[idx(i, j)];
        const base = k === 0 ? 0.92 : k === 1 ? 0.7 : k === 5 ? 0.86 : k === 4 ? 0.62 : k === 3 ? 0.42 : 0.28;
        const roof = C.house[idx(i, j)] ? 0.66 : base;
        const x = X(i), z = Zc(j);
        const gust = 0.72 + 0.45 * fbm((x - t * 34) / 46, (z - t * 10) / 30);
        return clamp(roof * gust * (1 - 0.35 * C.tree[idx(i, j)]));
      };

      // streaks (wind, fire) and flakes (cold)
      const N = mode === "wind" ? 700 : mode === "fire" ? 320 : mode === "cold" ? 1400 : 0;
      const pr = seeded(31);
      const parts = Array.from({ length: N }, () => ({ x: (pr() - 0.5) * SX, z: (pr() - 0.5) * SZ, y: 6 + pr() * 40, v: 0.6 + pr() * 0.8 }));
      const pPos = new Float32Array(Math.max(1, N) * 6);
      const pG = new THREE.BufferGeometry();
      pG.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
      const pM = new THREE.LineBasicMaterial({
        color: mode === "cold" ? 0xffffff : mode === "fire" ? 0x5b4a3d : 0x24402e,
        transparent: true,
        opacity: mode === "cold" ? 0.95 : 0.55,
        depthWrite: false,
      });
      const pL = new THREE.LineSegments(pG, pM);
      pL.frustumCulled = false;
      if (N) scene.add(pL);

      // the settling bowl for the ground scene: a little more under one corner of the block east of the house
      const bowl = { x: mine.x + 46, z: mine.z - 22, r: 70 };

      // the fire's front in the Order stage: official perimeter crossing the hillside from the west, stopping short of the road
      const FRONT0 = -SX / 2 - 10, FRONT1 = WILD_X - ST / 2 - 16;
      const paint = (f: number, t: number, dt: number) => {
        const d = rimg.data;
        const lev = levelAt(mode, f), stg = Math.min(4, Math.floor(f * 5)), g = f * 5 - stg;
        const front = stg === 3 ? lerp(FRONT0, FRONT1, smooth(0, 0.85, g)) : stg === 4 ? FRONT1 : FRONT0;
        if (mode === "cold" && f < 0.02) ACC.fill(0);
        const pass = Math.floor(f * 10);
        const sweepX = -SX / 2 - 30 + ((f * 10) % 1) * (SX + 60); // two radar passes per stage
        for (let j = 0; j < RH; j++) {
          const z = Zc(j);
          for (let i = 0; i < RW; i++) {
            const x = X(i), k = idx(i, j), kind = C.kind[k], tr = C.tree[k], hs = C.house[k];
            let v = 0, a = 0.78;
            if (mode === "wind") {
              v = clamp(windAt(i, j, t) * (0.18 + 0.9 * lev));
            } else if (mode === "fire") {
              // smoke drifting in from the west-southwest, thicker on the west side
              const s = smooth(0.3, 0.7, fbm((x - t * 16) / 58, (z + t * 4) / 46)) * (0.45 + 0.55 * smooth(SX / 2, -SX / 2, x));
              // the defensible-space zones around the house: 0-5 ft, 5-30 ft, 30-100 ft
              const dm = Math.max(Math.abs(x - mine.x) - mine.w / 2, Math.abs(z - mine.z) - mine.d / 2, 0);
              const zone = hs ? 0 : dm < 1.5 ? 1 : dm < 9.1 ? 0.62 : dm < 30.5 ? 0.3 : 0;
              const edge = zone > 0 && (Math.abs(dm - 1.5) < 0.5 || Math.abs(dm - 9.1) < 0.6 || Math.abs(dm - 30.5) < 0.7) ? 1 : 0;
              v = zone;
              a = zone > 0 ? (edge ? 1 : 0.62 + 0.2 * (tr > 0.3 ? 1 : 0)) : 0;
              // smoke over everything
              const o = k * 4;
              const c = col(v);
              const sa = 0.88 * s * lev;
              // the burning edge and what has burned, on the hillside only
              if (kind === 5 && x < front + 6 && stg >= 3) {
                const o2 = k * 4, edgeB = x > front - 5 && stg === 3;
                const fl = edgeB ? 0.6 + 0.4 * fbm(x / 3 + t * 3, z / 3) : 0;
                d[o2] = edgeB ? lerp(214, 250, fl) : 74;
                d[o2 + 1] = edgeB ? lerp(70, 160, fl) : 66;
                d[o2 + 2] = edgeB ? 30 : 60;
                d[o2 + 3] = 255 * (edgeB ? 0.95 : 0.82);
                continue;
              }
              const al = a + sa * (1 - a);
              if (al < 0.01) {
                d[o + 3] = 0;
                continue;
              }
              const w = a / Math.max(al, 1e-6);
              d[o] = lerp(96, c[0], w);
              d[o + 1] = lerp(86, c[1], w);
              d[o + 2] = lerp(78, c[2], w);
              d[o + 3] = 255 * al;
              continue;
            } else if (mode === "heat") {
              const base = kind === 0 ? 0.95 : kind === 1 ? 0.82 : kind === 5 ? 0.86 : kind === 4 ? 0.42 : kind === 3 ? 0.62 : 0.5;
              const roof = hs ? 0.7 : base;
              const day = 0.25 + 0.75 * lev;
              v = clamp(roof * (1 - 0.75 * tr) * day + 0.04 * (fbm(x / 9 + t * 0.6, z / 9) - 0.5));
            } else if (mode === "cold") {
              const exposed = kind === 0 ? 0.9 : kind === 1 ? 0.75 : kind === 5 ? 0.88 : kind === 4 ? 0.7 : kind === 3 ? 0.55 : 0.4;
              v = clamp((0.3 + 0.75 * lev) * (hs ? 0.6 : exposed) * (1 - 0.5 * C.leeS[k]) * (1 - 0.3 * tr) * (0.85 + 0.25 * fbm((x - t * 22 * CD.x) / 40, (z - t * 22 * CD.z) / 40)));
              if (!hs && stg === 3) ACC[k] = Math.min(1, ACC[k] + dt * (0.03 + 0.12 * C.leeS[k]));
              const o = k * 4, c = col(v), sn = ACC[k];
              d[o] = lerp(c[0], 250, sn);
              d[o + 1] = lerp(c[1], 252, sn);
              d[o + 2] = lerp(c[2], 255, sn);
              d[o + 3] = 255 * (0.62 + 0.3 * sn);
              continue;
            } else {
              const r = Math.hypot(x - bowl.x, (z - bowl.z) * 1.4);
              const deep = Math.exp(-((r / bowl.r) ** 2)) * lev;
              v = clamp(deep * 0.95 + 0.06 * (fbm(x / 6 + pass * 3.1, z / 6) - 0.5));
              const sw = Math.abs(x - sweepX - (z / SZ) * 40);
              const o = k * 4, c = col(v);
              const band = sw < 3 ? 1 : sw < 10 ? 0.35 : 0;
              d[o] = lerp(c[0], 255, band * 0.6);
              d[o + 1] = lerp(c[1], 250, band * 0.6);
              d[o + 2] = lerp(c[2], 230, band * 0.6);
              d[o + 3] = 255 * Math.max(0.55 + 0.35 * v, band * 0.8);
              continue;
            }
            const o = k * 4, c = col(v);
            d[o] = c[0];
            d[o + 1] = c[1];
            d[o + 2] = c[2];
            d[o + 3] = 255 * a;
          }
        }
        rg.putImageData(rimg, 0, 0);
        radarTex.needsUpdate = true;
      };

      const moveParts = (t: number, dt: number, f: number) => {
        const lev = levelAt(mode, f), stg = Math.min(4, Math.floor(f * 5));
        const vis = mode === "cold" ? (stg === 3 ? 1 : stg === 2 ? 0.12 : 0) : lev;
        for (let q = 0; q < N; q++) {
          const p = parts[q];
          if (q / N >= vis) {
            const o = q * 6;
            pPos[o] = pPos[o + 3] = 9999;
            pPos[o + 1] = pPos[o + 4] = -50;
            pPos[o + 2] = pPos[o + 5] = 0;
            continue;
          }
          let ax = 0, az = 0, ay = 0, len = 0;
          if (mode === "cold") {
            ax = CD.x * 7 * p.v;
            az = CD.z * 7 * p.v;
            ay = -9 * p.v;
            p.x += (ax + Math.sin(t * 2 + q) * 1.5) * dt;
            p.z += az * dt;
            p.y += ay * dt;
            if (p.y < 0.3) {
              p.y = 30 + pr() * 20;
              p.x = (pr() - 0.5) * SX;
              p.z = (pr() - 0.5) * SZ;
            }
            len = 0.6;
          } else {
            const i = clamp(Math.floor((p.x + SX / 2) / (SX / RW)), 0, RW - 1), j = clamp(Math.floor((p.z + SZ / 2) / (SZ / RH)), 0, RH - 1);
            const s = mode === "wind" ? windAt(i, j, t) : 0.7;
            const sp = (18 + 70 * s) * p.v * (0.4 + 0.6 * lev);
            p.x += WD.x * sp * dt;
            p.z += WD.z * sp * dt;
            len = 3 + 9 * s;
            if (p.x > SX / 2 + 10 || p.z < -SZ / 2 - 10) {
              p.x = -SX / 2 - pr() * 20;
              p.z = (pr() - 0.3) * SZ;
            }
          }
          const o = q * 6;
          pPos[o] = p.x;
          pPos[o + 1] = p.y;
          pPos[o + 2] = p.z;
          if (mode === "cold") {
            pPos[o + 3] = p.x + 0.3;
            pPos[o + 4] = p.y + len;
            pPos[o + 5] = p.z + 0.3;
          } else {
            pPos[o + 3] = p.x - WD.x * len;
            pPos[o + 4] = p.y;
            pPos[o + 5] = p.z - WD.z * len;
          }
        }
        pG.attributes.position.needsUpdate = true;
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
        const line = gEl.querySelector("line"), text = gEl.querySelector("text")!, dot = gEl.querySelector("circle");
        line?.setAttribute("x1", String(at.x));
        line?.setAttribute("y1", String(at.y));
        line?.setAttribute("x2", String(at.x + dx));
        line?.setAttribute("y2", String(at.y + dy + (dy < 0 ? 4 : -12)));
        dot?.setAttribute("cx", String(at.x));
        dot?.setAttribute("cy", String(at.y));
        text.setAttribute("x", String(at.x + dx));
        text.setAttribute("y", String(at.y + dy));
        text.setAttribute("text-anchor", dx < 0 ? "end" : "start");
      };

      const place = () => {
        const w = el.clientWidth, h = el.clientHeight;
        camera.aspect = w / h;
        const halfV = (camera.fov / 2) * (Math.PI / 180), halfH = Math.atan(Math.tan(halfV) * camera.aspect);
        const dist = Math.min(SX / 2 / Math.tan(halfH), SZ / 2 / Math.tan(halfV)) * 0.97;
        const halfW = dist * Math.tan(halfH), halfD = dist * Math.tan(halfV);
        const cx = clamp(mine.x - 12, -SX / 2 + halfW, SX / 2 - halfW);
        const cz = clamp(mine.z + 10, -SZ / 2 + halfD, SZ / 2 - halfD);
        camera.up.set(0, 0, -1);
        camera.position.set(cx, dist, cz + 0.001);
        camera.lookAt(cx, 0, cz);
        camera.updateProjectionMatrix();
      };

      const L = LOOP[mode];
      const frame = (t: number, dt: number) => {
        const f = (t % L) / L;
        place();
        if (mode === "heat") {
          // the sun moves from early afternoon to evening, west and lower
          const az = lerp(-0.6, -1.5, f), el2 = lerp(1.05, 0.45, f);
          sunL.position.set(Math.cos(az) * 260 * Math.cos(el2), 260 * Math.sin(el2), -Math.sin(az) * 260 * Math.cos(el2) * 0.6 + 60);
        }
        paint(f, t, dt);
        if (N) moveParts(t, dt, f);
        const stg = Math.min(4, Math.floor(f * 5));
        if (trackRef.current && trackRef.current.dataset.s !== String(stg)) {
          trackRef.current.dataset.s = String(stg);
          trackRef.current.querySelectorAll("li").forEach((li, n) => {
            li.toggleAttribute("data-on", n === stg);
            li.toggleAttribute("data-past", n < stg);
          });
        }
        // your house: a slow ring while the fire is in Preparing or the order is in effect
        if (mode === "fire" && (stg === 2 || stg === 3)) {
          const ph = (t * 0.6) % 1;
          pulse.scale.setScalar(10 + ph * 30);
          pulseM.color.set(0xb8481f);
          pulseM.opacity = 0.5 * (1 - ph);
        } else pulseM.opacity = 0;
        renderer.render(scene, camera);
        const w = el.clientWidth;
        const hp = toScreen(mine.x, mine.h + mine.d * mine.pitch * 0.5 + 9, mine.z);
        if (w < 520) setLabel("house", true, hp, 22, 46);
        else setLabel("house", true, hp, 26, -40);
        if (mode === "fire") {
          const txt = wordsRef.current.fireEdge[stg] ?? "";
          if (edgeRef.current && edgeRef.current.textContent !== txt) edgeRef.current.textContent = txt;
          const g = f * 5 - stg;
          const fx = stg === 3 ? lerp(FRONT0, FRONT1, smooth(0, 0.85, g)) - 50 : stg === 4 ? -SX / 2 + 30 : -SX / 2 + 4;
          const e = toScreen(Math.max(-SX / 2 + 4, fx), 0, mine.z + 46);
          setLabel("edge", !!txt, { x: Math.max(8, e.x), y: Math.min(el.clientHeight - 70, Math.max(70, e.y)) }, 0, 0);
        }
        if (lineRef.current) lineRef.current.textContent = (() => { const a = wordsRef.current.line[mode]; return a[Math.min(a.length - 1, Math.floor(f * a.length))] ?? ""; })();
      };

      let t = STILL[mode] * L, last = 0, raf = 0, running = false;
      // a still for reduced motion: settle the snow first, so the still shows the drifts
      const still = () => {
        t = STILL[mode] * L;
        if (mode === "cold") for (let q = 0; q < 40; q++) paint(0.6 + (q / 40) * (STILL[mode] - 0.6), q * 0.35, 0.35);
        frame(t, 0);
      };
      const loop = (now: number) => {
        if (!running) return;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        t += dt;
        frame(t, dt);
        raf = requestAnimationFrame(loop);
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
      const ro = new ResizeObserver(() => {
        renderer.setSize(el.clientWidth, el.clientHeight);
        if (!running) frame(t, 0);
      });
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
  }, [mode]);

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

  if (ok === false) return <div className="sa3d sa3d-none">{label}</div>;
  const stops = RAMPS[mode].map(([t, c]) => `${c} ${Math.round(t * 100)}%`).join(", ");
  return (
    <div className="sa3d">
      <div ref={host} className="sa3d-stage" role="img" aria-label={label}>
        <svg ref={svg} className="sa3d-labels" aria-hidden>
          <g data-l="house" style={{ display: "none" }}>
            <line className="ma-leader" />
            <circle r={2.6} className="sa3d-dot" />
            <text className="ma-label">{words.house}</text>
          </g>
          {mode === "fire" && (
            <g data-l="edge" style={{ display: "none" }}>
              <text ref={edgeRef} className="ma-label hz-edge" />
            </g>
          )}
        </svg>
        <div className="sa3d-chip" aria-hidden>
          <b>{words.chip[mode]}</b>
          <span ref={lineRef} />
        </div>
        <div className="sa3d-legend" aria-hidden>
          <span>{words.legend[mode][0]}</span>
          <i style={{ background: `linear-gradient(90deg, ${stops})` }} />
          <span>{words.legend[mode][1]}</span>
        </div>
        {!reduced && ok && (
          <button type="button" className="model-scene-btn" onClick={toggle} aria-pressed={!playing}>
            {playing ? words.pause : words.play}
          </button>
        )}
      </div>
      <ol className="sa3d-stages" ref={trackRef} aria-hidden>
        {stages.map((n, i) => (
          <li key={n} style={{ ["--sc" as string]: colors[i] } as React.CSSProperties}>
            {n}
          </li>
        ))}
      </ol>
    </div>
  );
}
