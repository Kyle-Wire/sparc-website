"use client";

import * as React from "react";
import { useSyncExternalStore } from "react";
import type * as THREEtypes from "three";
import { BW, BD, BX0, BZ0, NBX, NBZ, PARK, ST, SX, SZ, WILD_X, YARD, buildTown3D, clamp, seeded, smooth } from "@/components/stormahead/town3d";
import { CD as CDIR, SCALES, blend, makeField, stageVal } from "@/components/hub/fields";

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
  /** Fire: the label at the ignition point. */
  ignition: string;
  play: string;
  pause: string;
  chip: Record<HazardMode, string>;
  /** One line per stage, five each. */
  line: Record<HazardMode, string[]>;
  legend: Record<HazardMode, { title: string; labels: string[] }>;
};

// Round 4 (Kyle, 9 Dec 2026): every hazard plays through the five stages, like the rain scene. One loop = five stages.
const LOOP: Record<HazardMode, number> = { wind: 25, fire: 30, heat: 25, cold: 28, ground: 25 };
const STILL: Record<HazardMode, number> = { wind: 0.74, fire: 0.77, heat: 0.7, cold: 0.95, ground: 0.92 };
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
      // no filmic tone mapping here: the map colors must read as the legend's colors
      renderer.toneMapping = THREE.NoToneMapping;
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
      const F = makeField(mode, C, T.town.houses, T.town.trees, mine, RW, RH);
      const paint = (f: number, t: number, dt: number) => {
        F.paint(rimg.data, f, t, dt);
        // the loop fades out at its end and back in at its start, so it never cuts from the last stage to the first
        const fade = smooth(0, 0.02, f) * (1 - smooth(mode === "ground" ? 0.99 : 0.975, 1, f));
        if (fade < 0.999) for (let q = 3; q < rimg.data.length; q += 4) rimg.data[q] *= fade;
        rg.putImageData(rimg, 0, 0);
        radarTex.needsUpdate = true;
      };

      // particles: wind streamlines (trails that bend round the houses), embers off the fire front, snowflakes
      const K = mode === "wind" ? 12 : 3; // points per trail
      const N = mode === "wind" ? 520 : mode === "fire" ? 220 : mode === "cold" ? 1300 : 0;
      const pr = seeded(31);
      const fresh = (p: { x: number; z: number; y: number; v: number; life: number; hx: Float32Array; hz: Float32Array }) => {
        if (mode === "fire" && F.front && F.front.length) {
          const k = F.front[Math.floor(pr() * F.front.length)];
          p.x = -SX / 2 + ((k % RW) + 0.5) * (SX / RW);
          p.z = -SZ / 2 + (Math.floor(k / RW) + 0.5) * (SZ / RH);
        } else if (mode === "wind") {
          p.x = -SX / 2 + pr() * SX;
          p.z = -SZ / 2 + pr() * SZ;
        } else {
          p.x = (pr() - 0.5) * SX;
          p.z = (pr() - 0.5) * SZ;
        }
        p.y = mode === "cold" ? 20 + pr() * 30 : mode === "fire" ? 3 + pr() * 10 : 2.5;
        p.life = mode === "fire" ? 0.6 + pr() * 1.2 : 2 + pr() * 4;
        p.hx.fill(p.x);
        p.hz.fill(p.z);
      };
      const parts = Array.from({ length: N }, () => {
        const p = { x: 0, z: 0, y: 0, v: 0.6 + pr() * 0.8, life: 0, hx: new Float32Array(K), hz: new Float32Array(K) };
        fresh(p);
        p.life *= pr();
        return p;
      });
      const pPos = new Float32Array(Math.max(1, N) * (K - 1) * 6);
      const pG = new THREE.BufferGeometry();
      pG.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
      const pM = new THREE.LineBasicMaterial({
        color: mode === "fire" ? 0xffb02e : 0xffffff,
        transparent: true,
        opacity: mode === "cold" ? 0.95 : mode === "fire" ? 0.95 : 0.72,
        depthWrite: false,
      });
      const pL = new THREE.LineSegments(pG, pM);
      pL.frustumCulled = false;
      if (N) scene.add(pL);
      const hide = (q: number) => {
        for (let m = 0; m < (K - 1) * 6; m++) pPos[q * (K - 1) * 6 + m] = m % 3 === 1 ? -50 : 9999;
      };

      const moveParts = (t: number, dt: number, f: number) => {
        const stg = Math.min(4, Math.floor(f * 5));
        const vis = mode === "cold" ? stageVal([0, 0, 0.15, 1, 0], f) : mode === "fire" ? stageVal([0, 0, 0.25, 1, 0], f) : 1;
        void stg;
        const gust = F.gust ? F.gust(f) : 0;
        for (let q = 0; q < N; q++) {
          const p = parts[q];
          if (q / N >= vis) {
            hide(q);
            continue;
          }
          p.life -= dt;
          if (mode === "cold") {
            p.x += (CDIR.x * 7 * p.v + Math.sin(t * 2 + q) * 1.5) * dt;
            p.z += CDIR.z * 7 * p.v * dt;
            p.y -= 9 * p.v * dt;
            if (p.y < 0.3) fresh(p);
            const o = q * (K - 1) * 6;
            pPos[o] = p.x;
            pPos[o + 1] = p.y;
            pPos[o + 2] = p.z;
            pPos[o + 3] = p.x + 0.3;
            pPos[o + 4] = p.y + 0.6;
            pPos[o + 5] = p.z + 0.3;
            continue;
          }
          const fl = F.flow!(p.x, p.z);
          const sp = mode === "wind" ? (6 + gust * 0.9) * fl.s * p.v : 30 * p.v;
          p.x += fl.x * sp * dt;
          p.z += fl.z * sp * dt;
          if (mode === "fire") p.y += 4 * dt;
          if (p.life <= 0 || p.x > SX / 2 + 4 || p.x < -SX / 2 - 4 || p.z < -SZ / 2 - 4 || p.z > SZ / 2 + 4) fresh(p);
          // the trail: shift the history and add the new point (a streamline drawn by where the air has just been)
          p.hx.copyWithin(1, 0);
          p.hz.copyWithin(1, 0);
          p.hx[0] = p.x;
          p.hz[0] = p.z;
          const o = q * (K - 1) * 6;
          for (let m = 0; m < K - 1; m++) {
            pPos[o + m * 6] = p.hx[m];
            pPos[o + m * 6 + 1] = p.y;
            pPos[o + m * 6 + 2] = p.hz[m];
            pPos[o + m * 6 + 3] = p.hx[m + 1];
            pPos[o + m * 6 + 4] = p.y;
            pPos[o + m * 6 + 5] = p.hz[m + 1];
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
        at = { x: clamp(at.x, 12 - Math.min(0, dx), el.clientWidth - 12 - Math.max(0, dx)), y: at.y };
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
        const cx = clamp(mine.x - 30, -SX / 2 + halfW, SX / 2 - halfW);
        const cz = clamp(mine.z - 16, -SZ / 2 + halfD, SZ / 2 - halfD);
        camera.up.set(0, 0, -1);
        camera.position.set(cx, dist, cz + 0.001);
        camera.lookAt(cx, 0, cz);
        camera.updateProjectionMatrix();
      };

      const L = LOOP[mode];
      const frame = (t: number, dt: number) => {
        const f = (t % L) / L;
        place();
        if (mode === "heat" && F.sun) {
          // the light follows the same sun as the shade in the PET field
          const { s: si, w: sw } = blend(f);
          const s0 = F.sun[si], s1 = F.sun[Math.min(4, si + 1)];
          const a = ((s0.az + (s1.az - s0.az) * sw) * Math.PI) / 180, e = ((s0.el + (s1.el - s0.el) * sw) * Math.PI) / 180;
          sunL.position.set(Math.sin(a) * Math.cos(e) * 300, Math.sin(e) * 300, -Math.cos(a) * Math.cos(e) * 300);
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
        if (mode === "fire" && F.ignition) {
          const ip = toScreen(F.ignition.x, 0, F.ignition.z);
          setLabel("edge", stg >= 1, ip, 18, -22);
        }
        if (lineRef.current) lineRef.current.textContent = (() => { const a = wordsRef.current.line[mode]; return a[Math.min(a.length - 1, Math.floor(f * a.length))] ?? ""; })();
      };

      let t = STILL[mode] * L, last = 0, raf = 0, running = false;
      // a still for reduced motion: settle the snow first, so the still shows the drifts
      const still = () => {
        t = STILL[mode] * L;
        if (mode === "cold") for (let q = 0; q < 40; q++) paint(0.6 + (q / 40) * (STILL[mode] - 0.6), q * 0.35, 0.35);
        // streamlines and embers need some travel to show in a still
        if (N && mode !== "cold") {
          paint(STILL[mode], t, 0);
          for (let q = 0; q < 14; q++) moveParts(t + q * 0.05, 0.05, STILL[mode]);
        }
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
              <line className="ma-leader" />
              <circle r={4} className="hz-ign" />
              <text className="ma-label hz-edge">{words.ignition}</text>
            </g>
          )}
        </svg>
        <div className="sa3d-chip" aria-hidden>
          <b>{words.chip[mode]}</b>
          <span ref={lineRef} />
        </div>
        <div className="sa3d-legend hz-key" aria-hidden>
          <b>{words.legend[mode].title}</b>
          <span className="hz-sw">
            {SCALES[mode].map((c, n) => (
              <span key={c}>
                <i style={{ background: c }} />
                {words.legend[mode].labels[n]}
              </span>
            ))}
          </span>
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
