"use client";

import * as React from "react";
import type * as THREEtypes from "three";
import { SUN_HOURS, buildingHeight, fireZones, sun, type Hazard, type Options } from "@/lib/playground/effects";
import { KIND, defaults, ready, type Item, type Plan, type Pt, type Sketch } from "@/lib/playground/sketch";
import { floodColour, ground } from "@/lib/playground/fields";

export { ground };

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
  lawn: "#dfe7cc",
  pave: "#cfcbc2",
  side: "#1a1416",
  wall: 0xf6f3ec,
  roof: 0xc9c3b8,
  coolRoof: 0xffffff,
  glass: 0x6f7a84,
  door: 0x7a6a5a,
  edge: 0x8a8076,
  bark: 0x7a6a58,
  leaf: 0x93ab78,
  ever: 0x6b8a62,
  hedge: 0x7f9a66,
  fence: 0xc8b496,
  barrel: 0x4d7fa6,
  barrelLid: 0x3d6a8c,
};

/** A small repeatable random series from a string (mulberry32 on a string hash). */
function seeded(key: string) {
  let h = 1779033703;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 3432918353);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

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
  /** Whether the hazard's layer is painted on the ground. */
  layer: boolean;
  onLayer: (on: boolean) => void;
  /** The hazard's map: a colour per plan cell (null: not drawn). Fire has none. */
  field?: (string | null)[] | null;
  /** The map's key: a title and its colours. */
  legend?: { title: string; items: [string, string][] } | null;
  /** A note shown on the view while the map is being worked out. */
  busy?: string | null;
  /** Water depth in each cell, metres: drawn as a water surface standing on the ground (a real patch only). */
  water?: Float32Array | null;
}

/** The ground's height at a plan point on a real patch: the survey's 1 m cells, smoothed between their centres. */
export function patchGround(plan: Plan): (x: number, y: number) => number {
  const z = plan.z;
  if (!z) return () => 0;
  const at = (i: number, j: number) => z[Math.min(plan.h - 1, Math.max(0, j)) * plan.w + Math.min(plan.w - 1, Math.max(0, i))];
  return (x, y) => {
    const u = x / plan.cell - 0.5,
      w = y / plan.cell - 0.5;
    const i = Math.floor(u),
      j = Math.floor(w),
      a = u - i,
      b = w - j;
    return at(i, j) * (1 - a) * (1 - b) + at(i + 1, j) * a * (1 - b) + at(i, j + 1) * (1 - a) * b + at(i + 1, j + 1) * a * b;
  };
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
  /** A real patch's buildings, each with the scale that cuts it down to a low block. */
  cuts: THREEtypes.Group[];
  /** Adds a building to a group: a plan rectangle (scene x, z centre; w, d), walls, roof pitch. */
  addBuilding: (b: { w: number; d: number; x: number; z: number }, wallH: number, pitch: number, parent: THREEtypes.Object3D, id?: string) => void;
  /** The ground surface, reshaped by grading projects. */
  surface: THREEtypes.Mesh;
  /** A real patch: the ground's picture once loaded, and the mapped buildings' roof material. */
  baseImg: HTMLImageElement | null;
  roofs: THREEtypes.MeshStandardMaterial | null;
}

export function Lot3D(p: Props) {
  const stage = React.useRef<HTMLDivElement>(null);
  const ctx = React.useRef<Ctx | null>(null);
  const [ok, setOk] = React.useState<boolean | null>(null);
  const [view, setView] = React.useState<"angle" | "overhead" | "plan">("overhead");
  const [imgReady, setImgReady] = React.useState(false);
  // real yards sit inside rows of houses three stories tall: the model opens with the buildings cut low so the yards show
  // Kyle, 10 Dec 2026: every map opens from above with buildings at full height, like the report's block maps.
  const [low, setLow] = React.useState(false);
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
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.domElement.className = "l3-gl";
      el.prepend(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(COL.bg);
      const camera = new THREE.PerspectiveCamera(30, el.clientWidth / el.clientHeight, 1, 2000);
      scene.add(new THREE.HemisphereLight(0xffffff, 0xb8b0a2, 1.7));
      const sunL = new THREE.DirectionalLight(0xfff3e2, 2.6);
      sunL.castShadow = true;
      sunL.shadow.mapSize.set(2048, 2048);
      const reach = Math.max(40, Math.hypot(W, H) / 2 + 6);
      Object.assign(sunL.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 400 });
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
      const slabG = new THREE.BoxGeometry(W, 2.2, H);
      // the slab's top is left open: the ground surface sits there and can dip below it
      const open = new THREE.MeshBasicMaterial({ visible: false });
      const ground = new THREE.Mesh(slabG, [side, side, open, side, side, side]);
      ground.position.y = -1.12;
      scene.add(ground);
      // the ground itself: a surface every half metre that grading projects reshape
      const surfG = new THREE.PlaneGeometry(W, H, Math.round(W * 2), Math.round(H * 2));
      surfG.rotateX(-Math.PI / 2);
      const surface = new THREE.Mesh(surfG, top);
      surface.receiveShadow = true;
      surface.name = "surface";
      scene.add(surface);

      // the houses, as an architect's model: warm white walls, gable roofs with
      // eaves, windows and a door picked out in grey, the street (south) side the front
      const wallM = new THREE.MeshStandardMaterial({ color: COL.wall, roughness: 0.92 });
      const roofM = new THREE.MeshStandardMaterial({ color: COL.roof, roughness: 0.85 });
      const glassM = new THREE.MeshStandardMaterial({ color: COL.glass, roughness: 0.35, metalness: 0.1 });
      const doorM = new THREE.MeshStandardMaterial({ color: COL.door, roughness: 0.8 });
      const edgeM = new THREE.LineBasicMaterial({ color: COL.edge, transparent: true, opacity: 0.35 });
      for (const m of [wallM, roofM, glassM, doorM, edgeM]) m.userData.keep = true;
      const box = (cells: number[]) => {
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
        return { w, d, x: X(i0 * c + w / 2), z: Z(j0 * c + d / 2) };
      };
      const outline = (m: THREEtypes.Mesh, parent: THREEtypes.Object3D) => {
        const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 20), edgeM);
        e.position.copy(m.position);
        e.rotation.copy(m.rotation);
        parent.add(e);
      };
      const building = (
        b: { w: number; d: number; x: number; z: number },
        wallH: number,
        pitch: number,
        name: string,
        roofName?: string,
        parent: THREEtypes.Object3D = scene,
        id?: string,
      ) => {
        const g = new THREE.Group();
        g.position.set(b.x, 0, b.z);
        g.name = name;
        const walls = new THREE.Mesh(new THREE.BoxGeometry(b.w, wallH, b.d), wallM);
        walls.position.y = wallH / 2;
        walls.castShadow = walls.receiveShadow = true;
        g.add(walls);
        outline(walls, g);
        // gable roof, ridge along the longer side, 0.35 m eaves
        const alongX = b.w >= b.d,
          span = alongX ? b.d : b.w,
          len = (alongX ? b.w : b.d) + 0.5,
          o = 0.35,
          rise = (span / 2) * pitch;
        const prof = new THREE.Shape();
        prof.moveTo(-span / 2 - o, -o * pitch);
        prof.lineTo(0, rise);
        prof.lineTo(span / 2 + o, -o * pitch);
        prof.lineTo(span / 2 + o, -o * pitch + 0.18);
        prof.lineTo(0, rise + 0.18);
        prof.lineTo(-span / 2 - o, -o * pitch + 0.18);
        prof.closePath();
        const rg = new THREE.ExtrudeGeometry(prof, { depth: len, bevelEnabled: false });
        rg.translate(0, 0, -len / 2);
        if (alongX) rg.rotateY(Math.PI / 2);
        const roof = new THREE.Mesh(rg, roofName ? roofM.clone() : roofM);
        roof.position.y = wallH;
        roof.castShadow = roof.receiveShadow = true;
        if (roofName) roof.name = roofName;
        g.add(roof);
        outline(roof, g);
        // gable ends: fill the triangle under the roof
        const tri = new THREE.Shape();
        tri.moveTo(-span / 2, 0);
        tri.lineTo(0, rise);
        tri.lineTo(span / 2, 0);
        tri.closePath();
        for (const sgn of [-1, 1]) {
          const tg = new THREE.ShapeGeometry(tri);
          const t = new THREE.Mesh(tg, wallM);
          t.position.y = wallH;
          if (alongX) {
            t.rotation.y = Math.PI / 2;
            t.position.x = (sgn * b.w) / 2;
          } else t.position.z = (sgn * b.d) / 2;
          if (sgn < 0) t.rotation.y += Math.PI;
          t.castShadow = true;
          g.add(t);
        }
        // a chimney near one end of the ridge (not on a drawn building)
        if (name !== "drawn") {
        const ch = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.6, 0.7), wallM);
        ch.position.set(alongX ? b.w * 0.3 : 0, wallH + rise * 0.75 + 0.5, alongX ? 0 : -b.d * 0.3);
        ch.castShadow = true;
        g.add(ch);
        outline(ch, g);
        }
        // windows on all four sides, two storeys; a door in the middle of the front
        const storeys = wallH > 4.6 ? 2 : 1;
        const face = (wlen: number, put: (m: THREEtypes.Mesh, u: number, y: number) => void, door: boolean) => {
          const n = Math.max(1, Math.floor((wlen - 1.2) / 2.6));
          for (let s2 = 0; s2 < storeys; s2++)
            for (let q = 0; q < n; q++) {
              const u = -wlen / 2 + (wlen / n) * (q + 0.5);
              const isDoor = door && s2 === 0 && q === Math.floor(n / 2);
              const m = new THREE.Mesh(new THREE.BoxGeometry(isDoor ? 1.0 : 1.0, isDoor ? 2.1 : 1.35, 0.06), isDoor ? doorM : glassM);
              put(m, u, isDoor ? 1.05 : 1.55 + s2 * 2.7);
              g.add(m);
            }
        };
        face(b.w, (m, u, y) => m.position.set(u, y, b.d / 2 + 0.03), name !== "n1" && name !== "n2");
        face(b.w, (m, u, y) => m.position.set(u, y, -b.d / 2 - 0.03), false);
        face(b.d, (m, u, y) => (m.rotation.y = Math.PI / 2, m.position.set(b.w / 2 + 0.03, y, u)), false);
        face(b.d, (m, u, y) => (m.rotation.y = Math.PI / 2, m.position.set(-b.w / 2 - 0.03, y, u)), false);
        if (id) g.traverse((o) => (o.userData.id = id));
        parent.add(g);
      };
      let roofs: THREEtypes.MeshStandardMaterial | null = null;
      const cuts: THREEtypes.Group[] = [];
      if (p.plan.z) {
        // a real patch: every mapped building as a white block at its recorded height, standing on the
        // ground under its lowest corner, as in the report's block view
        roofs = roofM.clone();
        roofs.userData.keep = true;
        for (const b of p.plan.blds ?? []) {
          const sh = new THREE.Shape();
          b.r.forEach(([x, y], i) => (i ? sh.lineTo(X(x), -Z(y)) : sh.moveTo(X(x), -Z(y))));
          sh.closePath();
          const foot = 2.2,
            g = new THREE.ExtrudeGeometry(sh, { depth: GROUND_X * b.z0 + b.ht + foot, bevelEnabled: false });
          g.rotateX(-Math.PI / 2);
          const m = new THREE.Mesh(g, [roofs, wallM]);
          m.position.y = -foot;
          m.castShadow = m.receiveShadow = true;
          // one group per building, so the view can cut it down to a low block and show the yards behind it
          const bg = new THREE.Group();
          bg.userData.cut = (GROUND_X * b.z0 + CUT_H) / (GROUND_X * b.z0 + b.ht);
          bg.add(m);
          outline(m, bg);
          scene.add(bg);
          cuts.push(bg);
        }
        // the cut sides of the ground, from its edge down to the slab
        const zb = patchGround(p.plan);
        const skirt: number[] = [];
        const wall = (ax: number, ay: number, bx: number, by: number) => {
          const ya = GROUND_X * zb(ax, ay),
            yb = GROUND_X * zb(bx, by);
          skirt.push(X(ax), ya, Z(ay), X(bx), yb, Z(by), X(bx), -0.1, Z(by), X(ax), ya, Z(ay), X(bx), -0.1, Z(by), X(ax), -0.1, Z(ay));
        };
        for (let x = 0; x < W; x++) {
          wall(x + 1, H, x, H);
          wall(x, 0, x + 1, 0);
        }
        for (let y = 0; y < H; y++) {
          wall(0, y + 1, 0, y);
          wall(W, y, W, y + 1);
        }
        const sg = new THREE.BufferGeometry();
        sg.setAttribute("position", new THREE.Float32BufferAttribute(skirt, 3));
        const sm = new THREE.MeshBasicMaterial({ color: COL.side, side: THREE.DoubleSide });
        sm.userData.keep = true;
        scene.add(new THREE.Mesh(sg, sm));
      } else {
        building(box(p.plan.house), (p.plan.roofH ?? 7) - 1.8, 0.62, "house", "roof");
        // neighbours: each run of context cells on its own side
        const ctxCells = p.plan.context ?? [];
        const west = ctxCells.filter((k) => k % p.plan.w < p.plan.w / 2),
          east = ctxCells.filter((k) => k % p.plan.w >= p.plan.w / 2);
        if (west.length) building(box(west), 5.6, 0.7, "n1");
        if (east.length) building(box(east), 5.2, 0.62, "n2");
      }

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
            d = ((p.plan.z ? (camera.aspect < 1.2 ? 1.1 : 0.88) : 0.9) * r) / Math.sin(Math.min(halfV, halfH)),
            flat = Math.hypot(0.62, 1.25),
            up = p.plan.z ? 1.9 : 1.05, // real yards sit inside the rows of houses: look down more steeply to see into them
            n = Math.hypot(flat, up);
          camera.position.set((Math.sin(az) * flat * d) / n, (up * d) / n, (Math.cos(az) * flat * d) / n);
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
        // on a real patch the ground has shape: the tap lands where the ray meets it
        const onGround = cur.plan.z ? ray.intersectObject(surface, false)[0]?.point : null;
        if (onGround) cur.tap([onGround.x + W / 2, onGround.z + H / 2]);
        else if (!cur.plan.z && ray.ray.intersectPlane(plane, hit)) cur.tap([hit.x + W / 2, hit.z + H / 2]);
      };
      renderer.domElement.addEventListener("pointerdown", onDown);
      renderer.domElement.addEventListener("pointerup", onUp);
      renderer.domElement.addEventListener("pointermove", onMove);
      renderer.domElement.addEventListener("pointercancel", () => (down = null));

      ctx.current = {
        THREE,
        renderer,
        scene,
        camera,
        sun: sunL,
        ground,
        tex,
        canvas,
        dyn,
        render,
        setView: place,
        surface,
        addBuilding: (b, wallH, pitch, parent, id) => building(b, wallH, pitch, "drawn", undefined, parent, id),
        baseImg: null,
        roofs,
        cuts,
      };
      if (p.plan.baseImg) {
        const im = new Image();
        im.onload = () => {
          if (!ctx.current) return;
          ctx.current.baseImg = im;
          setImgReady(true);
        };
        im.src = p.plan.baseImg;
      }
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
  React.useEffect(() => {
    const c = ctx.current;
    if (!c) return;
    for (const g of c.cuts) g.scale.setY(low ? Math.min(1, g.userData.cut) : 1);
    c.render();
  }, [low, ok]);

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
        const mm = m.material as THREEtypes.Material | THREEtypes.Material[] | undefined;
        for (const x of Array.isArray(mm) ? mm : mm ? [mm] : []) if (!x.userData.keep) x.dispose();
      });
    }
    // on a real patch the flood map is the water surface itself, so it is not also painted on the ground
    paint(c.canvas, p.plan, p.sketch, p.hazard, p.opts, p.drawing, p.layer, p.water && p.plan.z && p.hazard === "flood" ? null : (p.field ?? null), c.baseImg);
    c.tex.needsUpdate = true;
    // reshape the ground: the survey's own shape on a real patch, then grading, swales and rain gardens,
    // all drawn GROUND_X times taller than they are so a 6 in change shows
    const pos = c.surface.geometry.getAttribute("position") as THREEtypes.BufferAttribute;
    const lift = ground(p.plan, p.sketch);
    const zb = patchGround(p.plan);
    /** Height of the drawn ground at a plan point. */
    const gy = (x: number, y: number) => GROUND_X * (zb(x, y) + lift(x, y));
    for (let n = 0; n < pos.count; n++) pos.setY(n, gy(pos.getX(n) + W / 2, pos.getZ(n) + H / 2));
    pos.needsUpdate = true;
    c.surface.geometry.computeVertexNormals();
    c.surface.geometry.computeBoundingSphere();
    c.surface.geometry.computeBoundingBox();

    // standing water: a surface at the ground's height plus the depth, in the report's depth colours
    if (p.water && p.plan.z && p.layer && p.hazard === "flood") {
      const cell = p.plan.cell,
        vtx: number[] = [],
        col: number[] = [];
      const tint = new THREE.Color();
      for (let k = 0; k < p.water.length; k++) {
        const d = p.water[k];
        if (!(d >= SHALLOW)) continue;
        const i = k % p.plan.w,
          j = Math.floor(k / p.plan.w),
          cx = (i + 0.5) * cell,
          cy = (j + 0.5) * cell;
        const y = GROUND_X * (p.plan.z[k] + lift(cx, cy) + d) + 0.02;
        const x0 = X(i * cell),
          x1 = X((i + 1) * cell),
          z0 = Z(j * cell),
          z1 = Z((j + 1) * cell);
        vtx.push(x0, y, z0, x0, y, z1, x1, y, z1, x0, y, z0, x1, y, z1, x1, y, z0);
        tint.set(floodColour(d) ?? SHALLOW_COLOUR);
        for (let q = 0; q < 6; q++) col.push(tint.r, tint.g, tint.b);
      }
      if (vtx.length) {
        const wg = new THREE.BufferGeometry();
        wg.setAttribute("position", new THREE.Float32BufferAttribute(vtx, 3));
        wg.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
        wg.computeVertexNormals();
        const wm = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.86, roughness: 0.25, metalness: 0.05 }));
        wm.receiveShadow = true;
        dyn.add(wm);
      }
    }

    const items = [...p.sketch.items.filter((i) => ready(i) && i.pts.length), ...(p.drawing ? [p.drawing] : [])];
    const sel = (it: Item) => it.id === p.selected;
    for (const it of items) {
      const v = vals(it);
      const k = KIND[it.kind];
      if (it.kind === "shade_tree" && it.pts[0]) {
        // a clustered canopy: a few faceted lumps inside the crown's size, the
        // same for the same tree every time (seeded by its id)
        const r = v.spread / 2,
          hc = Math.max(r, v.height - r),
          ever = v.leaves === "evergreen";
        const rnd = seeded(it.id);
        const g = new THREE.Group();
        const bark = new THREE.MeshStandardMaterial({ color: COL.bark, roughness: 0.95 });
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, hc, 7), bark);
        trunk.position.y = hc / 2;
        trunk.castShadow = true;
        trunk.userData.id = it.id;
        g.add(trunk);
        for (const t of [0.8, 2.9, 4.9]) {
          // three limbs into the crown
          const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, r * 0.75, 5), bark);
          limb.position.set(Math.cos(t) * r * 0.2, hc - r * 0.15, Math.sin(t) * r * 0.2);
          limb.rotation.set(Math.sin(t) * 0.7, 0, -Math.cos(t) * 0.7);
          g.add(limb);
        }
        const leaf = new THREE.MeshStandardMaterial({
          color: ever ? COL.ever : COL.leaf,
          roughness: 0.9,
          flatShading: true,
          emissive: sel(it) ? 0x2a3418 : 0x000000,
        });
        const squash = Math.min(1, (v.height - hc + r) / (2 * r) + 0.15);
        const lumps = ever ? 6 : 9;
        for (let q = 0; q < lumps; q++) {
          const ang = rnd() * Math.PI * 2,
            rad = q === 0 ? 0 : r * (0.35 + rnd() * 0.25),
            ly = q === 0 ? 0 : (rnd() - 0.4) * r * 0.7,
            lr = q === 0 ? r * 0.72 : r * (0.38 + rnd() * 0.18);
          const m = new THREE.Mesh(new THREE.IcosahedronGeometry(lr, 1), leaf);
          m.position.set(Math.cos(ang) * rad, hc + ly * squash, Math.sin(ang) * rad);
          m.scale.y = squash;
          m.rotation.set(rnd() * 3, rnd() * 3, 0);
          m.castShadow = m.receiveShadow = true;
          m.userData.id = it.id;
          g.add(m);
        }
        g.position.set(X(it.pts[0][0]), gy(it.pts[0][0], it.pts[0][1]), Z(it.pts[0][1]));
        dyn.add(g);
      } else if (it.kind === "shade_sail" && it.pts.length > 2) {
        // a cloth cover on a post at each corner
        const base = Math.max(...it.pts.map((q) => gy(q[0], q[1])));
        const sh = new THREE.Shape();
        it.pts.forEach(([x, y], i) => (i ? sh.lineTo(X(x), -Z(y)) : sh.moveTo(X(x), -Z(y))));
        sh.closePath();
        const cg = new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: false });
        cg.rotateX(-Math.PI / 2);
        const cloth = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: 0xe9dcc0, roughness: 0.9, side: THREE.DoubleSide, emissive: sel(it) ? 0x302010 : 0x000000 }));
        cloth.position.y = base + v.height;
        cloth.castShadow = true;
        cloth.userData.id = it.id;
        dyn.add(cloth);
        for (const [x, y] of it.pts) {
          const y0 = gy(x, y),
            post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, base + v.height - y0, 6), new THREE.MeshStandardMaterial({ color: COL.bark, roughness: 0.9 }));
          post.position.set(X(x), (y0 + base + v.height) / 2, Z(y));
          post.castShadow = true;
          post.userData.id = it.id;
          dyn.add(post);
        }
      } else if (it.kind === "windbreak" && it.pts.length > 1) {
        const hedge = v.type === "hedge";
        const mat = new THREE.MeshStandardMaterial({
          color: hedge ? COL.hedge : COL.fence,
          roughness: 0.9,
          flatShading: hedge,
          emissive: sel(it) ? 0x302010 : 0x000000,
        });
        for (let i = 1; i < it.pts.length; i++) {
          const [ax, ay] = it.pts[i - 1],
            [bx, by] = it.pts[i];
          const L = Math.hypot(bx - ax, by - ay);
          const seg = new THREE.Group();
          seg.position.set(X((ax + bx) / 2), Math.min(gy(ax, ay), gy(bx, by)), Z((ay + by) / 2));
          seg.rotation.y = -Math.atan2(by - ay, bx - ax);
          if (hedge) {
            // a clipped hedge: a block with a rounded top
            const w = 0.9,
              body = new THREE.Mesh(new THREE.BoxGeometry(L, v.height - w / 2, w, Math.max(2, Math.round(L)), 2, 1), mat);
            body.position.y = (v.height - w / 2) / 2;
            const top = new THREE.Mesh(new THREE.CapsuleGeometry(w / 2, Math.max(0.01, L - w), 3, 8), mat);
            top.rotation.z = Math.PI / 2;
            top.position.y = v.height - w / 2;
            for (const m of [body, top]) {
              m.castShadow = m.receiveShadow = true;
              m.userData.id = it.id;
              seg.add(m);
            }
          } else {
            // a board fence: a thin panel between posts every 2.4 m
            const panel = new THREE.Mesh(new THREE.BoxGeometry(L, v.height, 0.05), mat);
            panel.position.y = v.height / 2;
            panel.castShadow = panel.receiveShadow = true;
            panel.userData.id = it.id;
            seg.add(panel);
            const n = Math.max(1, Math.round(L / 2.4));
            for (let q = 0; q <= n; q++) {
              const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, v.height + 0.1, 0.12), mat);
              post.position.set(-L / 2 + (L / n) * q, (v.height + 0.1) / 2, 0);
              post.castShadow = true;
              post.userData.id = it.id;
              seg.add(post);
            }
          }
          dyn.add(seg);
        }
      } else if (it.kind === "building" && it.pts.length > 2) {
        const xs = it.pts.map((q) => q[0]),
          ys = it.pts.map((q) => q[1]);
        const w = Math.max(1, Math.max(...xs) - Math.min(...xs)),
          d = Math.max(1, Math.max(...ys) - Math.min(...ys));
        const shed = v.type === "shed",
          pitch = shed ? 0.35 : 0.62,
          rise = (Math.min(w, d) / 2) * pitch,
          total = buildingHeight(it);
        const made = new THREE.Group();
        made.position.y = Math.min(...it.pts.map((q) => gy(q[0], q[1])));
        dyn.add(made);
        c.addBuilding({ w, d, x: X(Math.min(...xs) + w / 2), z: Z(Math.min(...ys) + d / 2) }, Math.max(2.2, total - rise), pitch, made, it.id);
      } else if (it.kind === "rain_barrel" && it.pts[0]) {
        const g = new THREE.Group();
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.3, 0.9, 20), new THREE.MeshStandardMaterial({ color: COL.barrel, roughness: 0.6 }));
        body.position.y = 0.45;
        const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.05, 20), new THREE.MeshStandardMaterial({ color: COL.barrelLid, roughness: 0.6 }));
        lid.position.y = 0.92;
        for (const m of [body, lid]) {
          m.castShadow = true;
          m.userData.id = it.id;
          g.add(m);
        }
        g.position.set(X(it.pts[0][0]), gy(it.pts[0][0], it.pts[0][1]), Z(it.pts[0][1]));
        dyn.add(g);
      } else if (it === p.drawing) {
        // points of a line or outline still being drawn
        for (const q of it.pts) {
          const m = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), new THREE.MeshBasicMaterial({ color: k.colour }));
          m.position.set(X(q[0]), gy(q[0], q[1]) + 0.35, Z(q[1]));
          dyn.add(m);
        }
      }
    }
    // a cool roof reads white
    const roof = c.scene.getObjectByName("roof") as THREEtypes.Mesh | undefined;
    const cool = p.sketch.items.some((i) => i.kind === "cool_roof");
    if (roof) (roof.material as THREEtypes.MeshStandardMaterial).color.set(cool ? COL.coolRoof : COL.roof);
    c.roofs?.color.set(cool ? COL.coolRoof : COL.roof);

    // the sun: the hour picked on the heat layer, mid-afternoon otherwise
    const s = sun(p.plan.lat ?? 40, p.hazard === "heat" ? p.hour : 15);
    const a = (s.az * Math.PI) / 180,
      e = (s.el * Math.PI) / 180,
      R = 150;
    c.sun.position.set(Math.sin(a) * Math.cos(e) * R, Math.sin(e) * R, -Math.cos(a) * Math.cos(e) * R);
    c.render();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ok, p.sketch, p.hazard, p.opts, p.hour, p.drawing, p.selected, p.layer, p.field, p.water, imgReady]);

  const flat = ok === false || view === "plan";
  return (
    <div className={`l3${flat ? " l3-flat" : ""}`}>
      <div ref={stage} className={`l3-stage${p.drawing ? " drawing" : ""}`} role="img" aria-label="3D model of the sample lot with the projects drawn on it" />
      {flat && p.flat}
      {ok !== false && (
        <div className="l3-views" role="group" aria-label="View">
          {(["overhead", "angle", "plan"] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>
              {v === "angle" ? "Angled" : v === "overhead" ? "From above" : "Plan"}
            </button>
          ))}
          <button type="button" className="l3-layer" aria-pressed={p.layer} onClick={() => p.onLayer(!p.layer)}>
            <span className="l3-switch" aria-hidden />
            {p.hazard[0].toUpperCase() + p.hazard.slice(1)} layer
          </button>
        </div>
      )}
      {ok !== false && p.layer && !flat && (p.legend ?? FIRE_KEY) && p.hazard !== "fire" ? (
        <div className={`l3-key l3-key-${p.hazard}`} aria-label="Map key">
          {p.legend && <b>{p.legend.title}</b>}
          {(p.legend?.items ?? []).map(([sw, t]) => (
            <span key={t}>
              <i style={{ background: sw }} />
              {t}
            </span>
          ))}
        </div>
      ) : ok !== false && p.layer && !flat ? (
        <div className="l3-key l3-key-fire" aria-label="Map key">
          <b>Around the house</b>
          {FIRE_KEY.map(([sw, t]) => (
            <span key={t}>
              <i style={{ background: sw }} />
              {t}
            </span>
          ))}
        </div>
      ) : null}
      {ok !== false && !flat && p.plan.z && (
        <div className="l3-note">
          <span>Ground heights are drawn {GROUND_X}× so slopes show. {low ? "Buildings are cut low so you can see into the yards." : "Buildings are at true height."}</span>
          <button type="button" aria-pressed={!low} onClick={() => setLow(!low)}>
            {low ? "Show full-height buildings" : "Cut buildings low"}
          </button>
        </div>
      )}
      {p.busy && <div className="l3-busy">{p.busy}</div>}
    </div>
  );
}

/** Fire's key: the home ignition zones. */
const FIRE_KEY: [string, string][] = [["rgba(154,63,12,0.7)", "0 to 5 ft from the house"], ["rgba(180,80,15,0.4)", "5 to 30 ft"]];

/** Ground changes are drawn this many times deeper than they are, so inches show at the scale of a lot. */
export const GROUND_X = 3;

/** Water shallower than the report draws (under 2 in) still shows on a real patch, faintly, from this depth: about 3/4 in. */
export const CUT_H = 1.2; // m: the height buildings are cut to in the low view
const SHALLOW = 0.02;
export const SHALLOW_COLOUR = "#e6f1f4";

export const HEAT_HOURS = SUN_HOURS.filter((h) => h % 2 === 1);

// ---------------------------------------------------------------- the ground

function paint(cv: HTMLCanvasElement, plan: Plan, sk: Sketch, hazard: Hazard, opts: Options, drawing: Item | null, layer = true, field: (string | null)[] | null = null, baseImg: HTMLImageElement | null = null) {
  const g = cv.getContext("2d")!;
  const W = plan.w * plan.cell,
    H = plan.h * plan.cell;
  const px = (m: number) => m * PPM;
  g.fillStyle = COL.street;
  g.fillRect(0, 0, cv.width, cv.height);
  const cells = (list: number[], fill: string, alpha = 1) => {
    // see-through layers go down in one piece, so neighbouring cells leave no seams
    const off = alpha < 1 ? document.createElement("canvas") : cv;
    if (off !== cv) {
      off.width = cv.width;
      off.height = cv.height;
    }
    const o = off.getContext("2d")!;
    o.fillStyle = fill;
    for (const k of list) o.fillRect(px((k % plan.w) * plan.cell), px(Math.floor(k / plan.w) * plan.cell), px(plan.cell) + 0.5, px(plan.cell) + 0.5);
    if (off !== cv) {
      g.globalAlpha = alpha;
      g.drawImage(off, 0, 0);
      g.globalAlpha = 1;
    }
  };
  const real = !!plan.z;
  if (real) {
    // the ground's own picture (survey relief and tree canopy), the streets a shade darker than the yards
    g.fillStyle = "#d6d1c7";
    g.fillRect(0, 0, cv.width, cv.height);
    if (baseImg) g.drawImage(baseImg, 0, 0, cv.width, cv.height);
    cells(plan.street ?? [], "#3a342c", 0.1);
  } else {
    cells(plan.lot, COL.lawn);
    cells(plan.paving ?? [], COL.pave);
  }
  // soft contact shadow where each building meets the ground
  const ctx2 = plan.context ?? [];
  for (const group of [plan.house, ctx2.filter((k) => k % plan.w < plan.w / 2), ctx2.filter((k) => k % plan.w >= plan.w / 2)]) {
    if (!group.length || real) continue;
    let a = Infinity,
      b = -Infinity,
      c = Infinity,
      d = -Infinity;
    for (const k of group) {
      a = Math.min(a, k % plan.w);
      b = Math.max(b, k % plan.w);
      c = Math.min(c, Math.floor(k / plan.w));
      d = Math.max(d, Math.floor(k / plan.w));
    }
    g.save();
    g.shadowColor = "rgba(40,30,20,0.35)";
    g.shadowBlur = px(0.9);
    g.fillStyle = "#cfc8bb";
    g.fillRect(px(a * plan.cell), px(c * plan.cell), px((b - a + 1) * plan.cell), px((d - c + 1) * plan.cell));
    g.restore();
  }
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
  if (!real) g.strokeRect(px(i0 * plan.cell), px(j0 * plan.cell), px((i1 - i0 + 1) * plan.cell), px((j1 - j0 + 1) * plan.cell));
  g.setLineDash([]);

  const items = [...sk.items.filter((i) => ready(i) && i.pts.length), ...(drawing ? [drawing] : [])];
  const poly = (pts: Pt[]) => {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(px(x), px(y)) : g.moveTo(px(x), px(y))));
  };
  // flat projects
  if (real && sk.items.some((i) => i.kind === "clear_zone")) cells(fireZones(plan).near, "#a9a497", 0.9);
  else if (sk.items.some((i) => i.kind === "clear_zone")) {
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
    } else if (it.kind === "paving" && it.pts.length > 2) {
      poly(it.pts);
      g.closePath();
      g.fillStyle = hazard === "flood" ? "#9fb7c2" : COL.pave;
      g.fill();
      g.strokeStyle = "rgba(60,55,50,0.35)";
      g.lineWidth = 1.5;
      g.stroke();
    } else if (it.kind === "swale" && it.pts.length > 1) {
      poly(it.pts);
      g.strokeStyle = hazard === "flood" ? "#6fa3bd" : "#a9c48e";
      g.lineWidth = px(v.bottomW + 6 * Math.max(0, v.depth));
      g.lineCap = "round";
      g.lineJoin = "round";
      g.stroke();
      poly(it.pts);
      g.strokeStyle = hazard === "flood" ? "#3f86ad" : "#7fa565";
      g.lineWidth = Math.max(px(v.bottomW), 3);
      g.stroke();
    } else if (it.kind === "berm" && it.pts.length > 1 && it !== drawing) {
      poly(it.pts);
      g.strokeStyle = "#8c6d4f";
      g.lineWidth = px(1.2);
      g.lineCap = "round";
      g.lineJoin = "round";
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
  if (!layer) {
    // the hazard layer is switched off: the lot as it is
  } else if (hazard === "fire") {
    const z = fireZones(plan);
    cells(z.mid, "#b4500f", 0.28);
    cells(z.near, "#9a3f0c", 0.6);
  } else {
    // the hazard's map, in the report's colours, one colour at a time so cells leave no seams
    if (field) {
      const by = new Map<string, number[]>();
      field.forEach((c, k) => {
        if (!c) return;
        const list = by.get(c);
        if (list) list.push(k);
        else by.set(c, [k]);
      });
      for (const [c, ks] of by) cells(ks, c, 0.88);
    }
  }
  if (layer && hazard === "wind") {
    const a = (opts.windFrom * Math.PI) / 180;
    const u: Pt = [-Math.sin(a), Math.cos(a)],
      n: Pt = [-u[1], u[0]];
    // wind arrows across the ground
    g.strokeStyle = "rgba(20,30,40,0.55)";
    g.fillStyle = "rgba(20,30,40,0.55)";
    g.lineWidth = 2.5;
    for (let gx = 4; gx < W; gx += 8)
      for (let gy = 4; gy < H; gy += 8) {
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
