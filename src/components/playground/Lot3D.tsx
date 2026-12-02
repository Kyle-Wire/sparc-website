"use client";

import * as React from "react";
import type * as THREEtypes from "three";
import { SUN_HOURS, fireZones, sun, type Hazard, type Options } from "@/lib/playground/effects";
import { KIND, defaults, ready, type Item, type Plan, type Pt, type Sketch } from "@/lib/playground/sketch";

/**
 * The sample lot as a 3D model, in the look of the report's block view
 * (Climate Home Inspection's block3d viewer, ported to /example as
 * BlockViewer): white buildings at true height on a slab, the hazard's layer
 * painted on the ground, real sun shadows for the hour picked. Projects stand
 * in the scene at their drawn size: trees at their height and spread, hedges
 * and fences at their height, a barrel at a barrel's size. Taps on the ground
 * come back to the sketch as plan metres, so drawing works here as on the plan.
 */

const PPM = 8; // texture pixels per metre
const COL = {
  bg: "#ebebea",
  street: "#d9d3c7",
  lot: "#f4f2ec",
  lawn: "#e6ead9",
  pave: "#cfcbc2",
  side: "#1a1416",
  white: 0xffffff,
  edge: 0x8a8076,
};

type V = Record<string, number & string>;
const vals = (it: Item) => ({ ...defaults(it.kind), ...it.vals }) as V;

interface Props {
  plan: Plan;
  sketch: Sketch;
  hazard: Hazard;
  opts: Options;
  hour: number;
  drawing: Item | null;
  selected: string | null;
  tap: (p: Pt) => void;
  select: (id: string) => void;
  /** The flat plan, shown on the Plan view and wherever WebGL is missing. */
  flat: React.ReactNode;
}

interface Ctx {
  THREE: typeof THREEtypes;
  renderer: THREEtypes.WebGLRenderer;
  scene: THREEtypes.Scene;
  camera: THREEtypes.PerspectiveCamera;
  sun: THREEtypes.DirectionalLight;
  ground: THREEtypes.Mesh;
  tex: THREEtypes.CanvasTexture;
  canvas: HTMLCanvasElement;
  dyn: THREEtypes.Group;
  render: () => void;
  setView: (v: "angle" | "overhead") => void;
}

export function Lot3D(p: Props) {
  const stage = React.useRef<HTMLDivElement>(null);
  const ctx = React.useRef<Ctx | null>(null);
  const [ok, setOk] = React.useState<boolean | null>(null);
  const [view, setView] = React.useState<"angle" | "overhead" | "plan">("angle");
  const props = React.useRef(p);
  React.useEffect(() => {
    props.current = p;
  });

  const W = p.plan.w * p.plan.cell,
    H = p.plan.h * p.plan.cell;
  // plan metres (x east, y south) -> scene (x, z), centred
  const X = (x: number) => x - W / 2,
    Z = (y: number) => y - H / 2;

  // set up three once
  React.useEffect(() => {
    let gone = false;
    let teardown = () => {};
    (async () => {
      let THREE: typeof THREEtypes;
      try {
        THREE = await import("three");
      } catch {
        setOk(false);
        return;
      }
      if (gone || !stage.current) return;
      const el = stage.current;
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
      renderer.domElement.className = "l3-gl";
      el.prepend(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(COL.bg);
      const camera = new THREE.PerspectiveCamera(30, el.clientWidth / el.clientHeight, 1, 2000);
      scene.add(new THREE.HemisphereLight(0xffffff, 0xa8a296, 1.5));
      const sunL = new THREE.DirectionalLight(0xfff6e8, 2.3);
      sunL.castShadow = true;
      sunL.shadow.mapSize.set(2048, 2048);
      Object.assign(sunL.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 400 });
      sunL.shadow.bias = -0.0005;
      sunL.shadow.normalBias = 0.05;
      scene.add(sunL, sunL.target);

      // the slab: ground texture on top, dark sides
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(W * PPM);
      canvas.height = Math.round(H * PPM);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      const top = new THREE.MeshLambertMaterial({ map: tex });
      const side = new THREE.MeshLambertMaterial({ color: COL.side });
      const slabG = new THREE.BoxGeometry(W, 1.2, H);
      const ground = new THREE.Mesh(slabG, [side, side, top, side, side, side]);
      ground.position.y = -0.6;
      ground.receiveShadow = true;
      scene.add(ground);

      // the houses: the sample house with a low hip roof, neighbours as plain blocks
      const white = new THREE.MeshLambertMaterial({ color: COL.white });
      const edgeM = new THREE.LineBasicMaterial({ color: COL.edge, transparent: true, opacity: 0.5 });
      const block = (cells: number[], ht: number, name: string) => {
        if (!cells.length) return;
        let i0 = Infinity,
          i1 = -Infinity,
          j0 = Infinity,
          j1 = -Infinity;
        for (const k of cells) {
          const i = k % p.plan.w,
            j = Math.floor(k / p.plan.w);
          i0 = Math.min(i0, i);
          i1 = Math.max(i1, i);
          j0 = Math.min(j0, j);
          j1 = Math.max(j1, j);
        }
        const c = p.plan.cell,
          w = (i1 - i0 + 1) * c,
          d = (j1 - j0 + 1) * c;
        const g = new THREE.BoxGeometry(w, ht, d);
        const m = new THREE.Mesh(g, white);
        m.position.set(X(i0 * c + w / 2), ht / 2, Z(j0 * c + d / 2));
        m.castShadow = m.receiveShadow = true;
        m.name = name;
        scene.add(m);
        const e = new THREE.LineSegments(new THREE.EdgesGeometry(g), edgeM);
        e.position.copy(m.position);
        scene.add(e);
        return { w, d, x: m.position.x, z: m.position.z };
      };
      const wallH = (p.plan.roofH ?? 7) - 1.6;
      const hb = block(p.plan.house, wallH, "house");
      if (hb) {
        // hip roof as a squashed pyramid over the box
        const roof = new THREE.ConeGeometry(Math.hypot(hb.w, hb.d) / 2, 1.6, 4, 1);
        roof.rotateY(Math.PI / 4);
        roof.scale(hb.w / Math.hypot(hb.w, hb.d) * Math.SQRT2, 1, hb.d / Math.hypot(hb.w, hb.d) * Math.SQRT2);
        const rm = new THREE.Mesh(roof, new THREE.MeshLambertMaterial({ color: 0x9c968c }));
        rm.name = "roof";
        rm.position.set(hb.x, wallH + 0.8, hb.z);
        rm.castShadow = rm.receiveShadow = true;
        scene.add(rm);
        const re = new THREE.LineSegments(new THREE.EdgesGeometry(roof), edgeM);
        re.position.copy(rm.position);
        scene.add(re);
      }
      // neighbours: each run of context cells on its own side
      const ctxCells = p.plan.context ?? [];
      const west = ctxCells.filter((k) => k % p.plan.w < p.plan.w / 2),
        east = ctxCells.filter((k) => k % p.plan.w >= p.plan.w / 2);
      block(west, 6.5, "n1");
      block(east, 6, "n2");

      const dyn = new THREE.Group();
      scene.add(dyn);

      const render = () => renderer.render(scene, camera);
      // the angle view turns about the lot when dragged sideways
      let az = Math.atan2(-0.62, 1.25),
        mode: "angle" | "overhead" = "angle";
      const place = (v: "angle" | "overhead") => {
        mode = v;
        // fit the whole block: half the narrower field of view must take in the slab
        const halfV = (camera.fov / 2) * (Math.PI / 180),
          halfH = Math.atan(Math.tan(halfV) * camera.aspect);
        if (v === "overhead") {
          camera.up.set(0, 0, -1);
          const need = Math.max(H / 2 / Math.tan(halfV), W / 2 / Math.tan(halfH)) * 1.04;
          camera.position.set(0, need, 0.001);
        } else {
          camera.up.set(0, 1, 0);
          const r = Math.hypot(W, H) / 2,
            d = (0.9 * r) / Math.sin(Math.min(halfV, halfH)),
            flat = Math.hypot(0.62, 1.25),
            n = Math.hypot(flat, 1.05);
          camera.position.set((Math.sin(az) * flat * d) / n, (1.05 * d) / n, (Math.cos(az) * flat * d) / n);
        }
        camera.lookAt(0, 0, 0);
        camera.updateProjectionMatrix();
        render();
      };
      const fit = () => {
        renderer.setSize(el.clientWidth, el.clientHeight);
        camera.aspect = el.clientWidth / el.clientHeight;
        place(mode);
      };
      const ro = new ResizeObserver(fit);
      ro.observe(el);

      // taps on the ground come back as plan metres; a drag is not a tap
      const ray = new THREE.Raycaster(),
        v2 = new THREE.Vector2(),
        plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
        hit = new THREE.Vector3();
      let down: { x: number; y: number; az: number } | null = null;
      const onDown = (e: PointerEvent) => {
        down = { x: e.clientX, y: e.clientY, az };
      };
      const onMove = (e: PointerEvent) => {
        if (!down || mode !== "angle" || Math.abs(e.clientX - down.x) < 8) return;
        az = down.az - (e.clientX - down.x) * 0.008;
        place("angle");
      };
      const onUp = (e: PointerEvent) => {
        const d = down;
        down = null;
        if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) return;
        const r = renderer.domElement.getBoundingClientRect();
        v2.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(v2, camera);
        const cur = props.current;
        if (!cur.drawing) {
          const picked = ray.intersectObjects(dyn.children, true).find((h) => h.object.userData.id);
          if (picked) cur.select(picked.object.userData.id as string);
          return;
        }
        if (ray.ray.intersectPlane(plane, hit)) cur.tap([hit.x + W / 2, hit.z + H / 2]);
      };
      renderer.domElement.addEventListener("pointerdown", onDown);
      renderer.domElement.addEventListener("pointerup", onUp);
      renderer.domElement.addEventListener("pointermove", onMove);
      renderer.domElement.addEventListener("pointercancel", () => (down = null));

      ctx.current = { THREE, renderer, scene, camera, sun: sunL, ground, tex, canvas, dyn, render, setView: place };
      place("angle");
      setOk(true);
      teardown = () => {
        ro.disconnect();
        renderer.domElement.removeEventListener("pointerdown", onDown);
        renderer.domElement.removeEventListener("pointerup", onUp);
        renderer.domElement.removeEventListener("pointermove", onMove);
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();
    return () => {
      gone = true;
      teardown();
      ctx.current = null;
    };
    // the plan is fixed for the life of the view
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    if (view !== "plan") ctx.current?.setView(view);
  }, [view, ok]);

  // everything that changes: projects, the ground layer, the sun
  React.useEffect(() => {
    const c = ctx.current;
    if (!c || !ok) return;
    const { THREE, dyn } = c;
    for (const ch of [...dyn.children]) {
      dyn.remove(ch);
      ch.traverse((o) => {
        const m = o as THREEtypes.Mesh;
        m.geometry?.dispose?.();
      });
    }
    paint(c.canvas, p.plan, p.sketch, p.hazard, p.opts, p.drawing);
    c.tex.needsUpdate = true;

    const items = [...p.sketch.items.filter((i) => ready(i) && i.pts.length), ...(p.drawing ? [p.drawing] : [])];
    const sel = (it: Item) => it.id === p.selected;
    for (const it of items) {
      const v = vals(it);
      const k = KIND[it.kind];
      if (it.kind === "shade_tree" && it.pts[0]) {
        const r = v.spread / 2,
          hc = Math.max(r, v.height - r);
        const g = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, hc, 8), new THREE.MeshLambertMaterial({ color: 0x6b5a44 }));
        trunk.position.y = hc / 2;
        trunk.castShadow = true;
        const crown = new THREE.Mesh(
          new THREE.SphereGeometry(r, 20, 14),
          new THREE.MeshLambertMaterial({ color: v.leaves === "evergreen" ? 0x5d7f4f : 0x8fae6e, emissive: sel(it) ? 0x33401f : 0x000000 }),
        );
        crown.scale.y = Math.min(1, (v.height - hc + r) / (2 * r) + 0.15);
        crown.position.y = hc;
        crown.castShadow = crown.receiveShadow = true;
        crown.userData.id = trunk.userData.id = it.id;
        g.add(trunk, crown);
        g.position.set(X(it.pts[0][0]), 0, Z(it.pts[0][1]));
        dyn.add(g);
      } else if (it.kind === "windbreak" && it.pts.length > 1) {
        const hedge = v.type === "hedge";
        const mat = new THREE.MeshLambertMaterial({ color: hedge ? 0x6f8f55 : 0xb59a78, emissive: sel(it) ? 0x302010 : 0x000000 });
        for (let i = 1; i < it.pts.length; i++) {
          const [ax, ay] = it.pts[i - 1],
            [bx, by] = it.pts[i];
          const L = Math.hypot(bx - ax, by - ay);
          const m = new THREE.Mesh(new THREE.BoxGeometry(L, v.height, hedge ? 0.9 : 0.12), mat);
          m.position.set(X((ax + bx) / 2), v.height / 2, Z((ay + by) / 2));
          m.rotation.y = -Math.atan2(by - ay, bx - ax);
          m.castShadow = m.receiveShadow = true;
          m.userData.id = it.id;
          dyn.add(m);
        }
      } else if (it.kind === "rain_barrel" && it.pts[0]) {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.9, 16), new THREE.MeshLambertMaterial({ color: 0x3b6f9a }));
        m.position.set(X(it.pts[0][0]), 0.45, Z(it.pts[0][1]));
        m.castShadow = true;
        m.userData.id = it.id;
        dyn.add(m);
      } else if (it === p.drawing) {
        // points of a line or outline still being drawn
        for (const q of it.pts) {
          const m = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), new THREE.MeshBasicMaterial({ color: k.colour }));
          m.position.set(X(q[0]), 0.35, Z(q[1]));
          dyn.add(m);
        }
      }
    }
    // a cool roof reads white
    const roof = c.scene.getObjectByName("roof") as THREEtypes.Mesh | undefined;
    if (roof) (roof.material as THREEtypes.MeshLambertMaterial).color.set(p.sketch.items.some((i) => i.kind === "cool_roof") ? 0xf7f5ee : 0x9c968c);

    // the sun: the hour picked on the heat layer, mid-afternoon otherwise
    const s = sun(p.plan.lat ?? 40, p.hazard === "heat" ? p.hour : 15);
    const a = (s.az * Math.PI) / 180,
      e = (s.el * Math.PI) / 180,
      R = 150;
    c.sun.position.set(Math.sin(a) * Math.cos(e) * R, Math.sin(e) * R, -Math.cos(a) * Math.cos(e) * R);
    c.render();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ok, p.sketch, p.hazard, p.opts, p.hour, p.drawing, p.selected]);

  const flat = ok === false || view === "plan";
  return (
    <div className={`l3${flat ? " l3-flat" : ""}`}>
      <div ref={stage} className={`l3-stage${p.drawing ? " drawing" : ""}`} role="img" aria-label="3D model of the sample house and lot with the projects drawn on it" />
      {flat && p.flat}
      {ok !== false && (
        <div className="l3-views" role="group" aria-label="View">
          {(["angle", "overhead", "plan"] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>
              {v === "angle" ? "3D" : v === "overhead" ? "From above" : "Plan"}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export const HEAT_HOURS = SUN_HOURS.filter((h) => h % 2 === 1);

// ---------------------------------------------------------------- the ground

function paint(cv: HTMLCanvasElement, plan: Plan, sk: Sketch, hazard: Hazard, opts: Options, drawing: Item | null) {
  const g = cv.getContext("2d")!;
  const W = plan.w * plan.cell,
    H = plan.h * plan.cell;
  const px = (m: number) => m * PPM;
  g.fillStyle = COL.street;
  g.fillRect(0, 0, cv.width, cv.height);
  const cells = (list: number[], fill: string, alpha = 1) => {
    g.globalAlpha = alpha;
    g.fillStyle = fill;
    for (const k of list) g.fillRect(px((k % plan.w) * plan.cell), px(Math.floor(k / plan.w) * plan.cell), px(plan.cell) + 0.5, px(plan.cell) + 0.5);
    g.globalAlpha = 1;
  };
  cells(plan.lot, COL.lawn);
  cells(plan.paving ?? [], COL.pave);
  // lot line
  g.setLineDash([px(0.6), px(0.4)]);
  g.strokeStyle = "rgba(20,20,20,0.55)";
  g.lineWidth = 2;
  let i0 = Infinity,
    i1 = -Infinity,
    j0 = Infinity,
    j1 = -Infinity;
  for (const k of [...plan.lot, ...plan.house]) {
    i0 = Math.min(i0, k % plan.w);
    i1 = Math.max(i1, k % plan.w);
    j0 = Math.min(j0, Math.floor(k / plan.w));
    j1 = Math.max(j1, Math.floor(k / plan.w));
  }
  g.strokeRect(px(i0 * plan.cell), px(j0 * plan.cell), px((i1 - i0 + 1) * plan.cell), px((j1 - j0 + 1) * plan.cell));
  g.setLineDash([]);

  const items = [...sk.items.filter((i) => ready(i) && i.pts.length), ...(drawing ? [drawing] : [])];
  const poly = (pts: Pt[]) => {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(px(x), px(y)) : g.moveTo(px(x), px(y))));
  };
  // flat projects
  if (sk.items.some((i) => i.kind === "clear_zone")) {
    g.strokeStyle = "#a9a497";
    g.lineWidth = px(1.524) * 2;
    g.lineJoin = "round";
    const hs = plan.house;
    let a = Infinity,
      b = -Infinity,
      c = Infinity,
      d = -Infinity;
    for (const k of hs) {
      a = Math.min(a, k % plan.w);
      b = Math.max(b, k % plan.w);
      c = Math.min(c, Math.floor(k / plan.w));
      d = Math.max(d, Math.floor(k / plan.w));
    }
    g.strokeRect(px(a * plan.cell), px(c * plan.cell), px((b - a + 1) * plan.cell), px((d - c + 1) * plan.cell));
  }
  for (const it of items) {
    const v = vals(it);
    if (it.kind === "rain_garden" && it.pts.length > 2) {
      poly(it.pts);
      g.closePath();
      g.fillStyle = hazard === "flood" ? "#7fb0c4" : "#9bbf7a";
      g.fill();
      g.strokeStyle = "#4d7a3a";
      g.lineWidth = 2;
      g.stroke();
    } else if (it.kind === "french_drain" && it.pts.length > 1) {
      poly(it.pts);
      g.strokeStyle = hazard === "flood" ? "#4f8fb0" : "#a7a196";
      g.lineWidth = Math.max(px(v.width), 3);
      g.lineCap = "round";
      g.stroke();
    } else if (it === drawing && it.pts.length > 1) {
      poly(it.pts);
      g.strokeStyle = KIND[it.kind].colour;
      g.setLineDash([6, 5]);
      g.lineWidth = 3;
      g.stroke();
      g.setLineDash([]);
    }
  }

  // the hazard's layer
  if (hazard === "fire") {
    const z = fireZones(plan);
    cells(z.mid, "#9a3f0c", 0.12);
    cells(z.near, "#9a3f0c", 0.34);
  } else if (hazard === "flood") {
    cells(plan.paving ?? [], "#0b6a88", 0.35);
  } else if (hazard === "wind") {
    const a = (opts.windFrom * Math.PI) / 180;
    const u: Pt = [-Math.sin(a), Math.cos(a)],
      n: Pt = [-u[1], u[0]];
    for (const it of items.filter((i) => i !== drawing && (i.kind === "windbreak" || i.kind === "shade_tree"))) {
      const v = vals(it);
      const solid = it.kind === "windbreak" && v.type !== "hedge";
      const segs: [Pt, Pt][] = [];
      if (it.kind === "shade_tree") {
        const r = v.spread / 2,
          c = it.pts[0];
        segs.push([
          [c[0] - n[0] * r, c[1] - n[1] * r],
          [c[0] + n[0] * r, c[1] + n[1] * r],
        ]);
      } else for (let i = 1; i < it.pts.length; i++) segs.push([it.pts[i - 1], it.pts[i]]);
      const across = segs.flat().map((q) => q[0] * n[0] + q[1] * n[1]);
      const fade = Math.max(0.25, Math.min(1, (Math.max(...across) - Math.min(...across)) / (10 * v.height)));
      const bands = solid ? [[0, 4, 0.3], [4, 8, 0.16]] : [[0, 5, 0.3], [5, 15, 0.18], [15, 30, 0.08]];
      for (const [d0, d1, o] of bands)
        for (const [s, e] of segs) {
          const P = (q: Pt, d: number): Pt => [q[0] + u[0] * d * v.height, q[1] + u[1] * d * v.height];
          poly([P(s, d0), P(e, d0), P(e, d1), P(s, d1)]);
          g.closePath();
          g.globalAlpha = o * fade;
          g.fillStyle = "#3f6b4e";
          g.fill();
          g.globalAlpha = 1;
        }
    }
    // wind arrows across the ground
    g.strokeStyle = "#2b4a36";
    g.fillStyle = "#2b4a36";
    g.lineWidth = 3;
    for (let gx = 3; gx < W; gx += 6)
      for (let gy = 3; gy < H; gy += 6) {
        const x0 = px(gx - u[0] * 1.4),
          y0 = px(gy - u[1] * 1.4),
          x1 = px(gx + u[0] * 1.4),
          y1 = px(gy + u[1] * 1.4);
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
        g.beginPath();
        g.moveTo(x1 + px(u[0] * 0.6), y1 + px(u[1] * 0.6));
        g.lineTo(x1 - px(n[0] * 0.45), y1 - px(n[1] * 0.45));
        g.lineTo(x1 + px(n[0] * 0.45), y1 + px(n[1] * 0.45));
        g.closePath();
        g.fill();
      }
  }
  // street names
  g.fillStyle = "rgba(20,20,20,0.7)";
  g.font = `600 ${px(1.4)}px "JetBrains Mono", monospace`;
  g.textAlign = "center";
  if (plan.bottom) g.fillText(plan.bottom.toUpperCase(), px(W / 2), px(H - 1.2));
  // north arrow, top right corner of the block
  const nx = px(W - 2.4),
    ny = px(2.2);
  g.beginPath();
  g.moveTo(nx, ny - px(1.4));
  g.lineTo(nx + px(0.8), ny + px(0.9));
  g.lineTo(nx, ny + px(0.4));
  g.lineTo(nx - px(0.8), ny + px(0.9));
  g.closePath();
  g.fill();
  g.fillText("N", nx, ny + px(2.5));
}
