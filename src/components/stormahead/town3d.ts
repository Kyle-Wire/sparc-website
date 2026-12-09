import type * as THREEtypes from "three";

// The made-up town that Field Station's bird's-eye scenes share (moved out of StormAheadScene, 9 Dec 2026, so the
// rain scene and the other hazards' scenes in components/hub/HazardScene.tsx draw the very same block and house).
// buildTown3D adds the slab, the houses, your house with its pin and ring, and the trees to a scene, and drapes a
// small canvas (rw x rh cells over the slab) over the ground and roofs for each hazard to paint.

/* ---------------- the made-up town, in metres (x east, z south) ---------------- */
// Round 4 (Kyle, 9 Dec 2026): a suburban street at the wildland edge, so wildfire is plausible, and the same house in
// every hazard. West of the edge road is open hillside (dry grass, brush and oak); east of it, detached houses on lots.
export const SX = 380, SZ = 206;
export const BW = 62, BD = 40, ST = 12; // block width and depth, street width
export const NBX = 5, NBZ = 4;
export const BX0 = -(NBX * BW + (NBX - 1) * ST) / 2, BZ0 = -(NBZ * BD + (NBZ - 1) * ST) / 2;
/** Everything west of this x (the first two columns of blocks) is wildland; the edge road runs just east of it. */
export const WILD_X = BX0 + 2 * BW + ST;
export const PARK = { kx: 3, kz: 2 };
export const MINE = { kx: 2, kz: 1 }; // your house: the west end of the south row of the first block past the edge road
export const YARD = 16; // houses sit within this many metres of their street; the strip between the rows is back yard

export type House = { x: number; z: number; w: number; d: number; h: number; pitch: number };
export type Tree = { x: number; z: number; r: number; wild?: boolean };

export function seeded(seed: number) {
  let h = seed >>> 0;
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeTown() {
  const r = seeded(1899);
  const houses: House[] = [];
  const trees: Tree[] = [];
  let mine = -1;
  for (let kx = 2; kx < NBX; kx++)
    for (let kz = 0; kz < NBZ; kz++) {
      const x0 = BX0 + kx * (BW + ST), z0 = BZ0 + kz * (BD + ST);
      if (kx === PARK.kx && kz === PARK.kz) {
        for (let q = 0; q < 12; q++) trees.push({ x: x0 + 5 + r() * (BW - 10), z: z0 + 5 + r() * (BD - 10), r: 2.8 + r() * 1.8 });
        continue;
      }
      // two rows of detached houses on lots, one row facing each long street
      for (const side of [-1, 1]) {
        const lots = 4, lw = BW / lots;
        for (let q = 0; q < lots; q++) {
          const w = 9.5 + r() * 2.5, d = 8.5 + r() * 2, h = 4.6 + r() * 2.2, pitch = 0.42 + r() * 0.2;
          const x = x0 + q * lw + lw / 2 + (r() - 0.5) * 1.5;
          const set = 4.5 + r() * 1.5; // front lawn
          const z = side > 0 ? z0 + BD - set - d / 2 : z0 + set + d / 2;
          if (kx === MINE.kx && kz === MINE.kz && side > 0 && q === 0) mine = houses.length;
          houses.push({ x, z, w, d, h, pitch });
          // a yard tree or two behind most houses, one by the drive now and then
          if (r() < 0.8) trees.push({ x: x + (r() - 0.5) * 9, z: z0 + BD / 2 + (r() - 0.5) * 6, r: 2.4 + r() * 1.6 });
          if (r() < 0.35) trees.push({ x: x + (r() < 0.5 ? -1 : 1) * (w / 2 + 2), z: side > 0 ? z0 + BD - 2.4 : z0 + 2.4, r: 1.8 + r() * 0.9 });
        }
      }
    }
  // the wildland: oak and brush clumps on the open hillside west of the edge road
  for (let q = 0; q < 120; q++) {
    const cx = -SX / 2 + 4 + r() * (WILD_X - 6 + SX / 2), cz = -SZ / 2 + 4 + r() * (SZ - 8);
    const n = 1 + Math.floor(r() * 4);
    for (let m = 0; m < n; m++) trees.push({ x: cx + (r() - 0.5) * 9, z: cz + (r() - 0.5) * 9, r: 1.8 + r() * 2.2, wild: true });
  }
  // a few street trees along the long streets
  for (let kz = 0; kz <= NBZ; kz++) {
    const zs = BZ0 + kz * (BD + ST) - ST / 2;
    for (const off of [-4.4, 4.4])
      for (let x = WILD_X + ST + 4; x < SX / 2 - 6; x += 16 + r() * 6) if (r() < 0.4 && Math.abs(zs + off) < SZ / 2 - 2) trees.push({ x, z: zs + off, r: 1.8 + r() * 0.9 });
  }
  return { houses, trees, mine: Math.max(0, mine) };
}

export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export function hash2(x: number, y: number) {
  const h = Math.sin(x * 127.1 + y * 311.7 + 7.31) * 43758.5453;
  return h - Math.floor(h);
}
export function vnoise(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash2(i, j), hash2(i + 1, j), u), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), u), v);
}
export function fbm(x: number, y: number) {
  return (vnoise(x, y) * 4 + vnoise(x * 2.03, y * 2.03) * 2 + vnoise(x * 4.1, y * 4.1)) / 7;
}

export function buildTown3D(
  THREE: typeof THREEtypes,
  merge: (g: THREEtypes.BufferGeometry[]) => THREEtypes.BufferGeometry | null,
  scene: THREEtypes.Scene,
  RW: number,
  RH: number,
  opts: { drapeWild?: boolean } = {},
) {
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
  for (let kx = 2; kx < NBX; kx++)
    for (let kz = 0; kz < NBZ; kz++) {
      const x0 = BX0 + kx * (BW + ST), z0 = BZ0 + kz * (BD + ST);
      g.fillStyle = "#ebe7de"; // pavement
      g.fillRect(gx(x0 - 2.5), gz(z0 - 2.5), (BW + 5) * PPM, (BD + 5) * PPM);
      const park = kx === PARK.kx && kz === PARK.kz;
      g.fillStyle = park ? "#d8e2c3" : "#e3e9d2"; // lawns
      g.fillRect(gx(x0), gz(z0), BW * PPM, BD * PPM);
      if (park) {
        g.strokeStyle = "#ebe7de";
        g.lineWidth = 2.2 * PPM;
        g.beginPath();
        g.moveTo(gx(x0), gz(z0 + BD));
        g.quadraticCurveTo(gx(x0 + BW * 0.45), gz(z0 + BD * 0.4), gx(x0 + BW), gz(z0));
        g.stroke();
      } else {
        g.fillStyle = "#d6e0bf"; // back yards
        g.fillRect(gx(x0 + 1), gz(z0 + YARD), (BW - 2) * PPM, (BD - 2 * YARD) * PPM);
        g.fillStyle = "#ebe7de"; // driveways
        for (let q = 0; q < 4; q++) {
          const dx = x0 + q * (BW / 4) + BW / 8 + 5.2;
          g.fillRect(gx(dx), gz(z0), 3 * PPM, 5 * PPM);
          g.fillRect(gx(dx), gz(z0 + BD - 5), 3 * PPM, 5 * PPM);
        }
      }
    }
  // the wildland: dry grass with brush, a dirt fire trail, up to the edge road
  const wx = gx(WILD_X - ST / 2 + 0.5);
  for (let py = 0; py < gc.height; py += 3)
    for (let px = 0; px < wx; px += 3) {
      const x = px / PPM - SX / 2, z = py / PPM - SZ / 2;
      const n = fbm(x / 22, z / 22), m = fbm(x / 7 + 40, z / 7);
      g.fillStyle = n > 0.58 ? "#b3b07e" : n > 0.5 ? "#c7c08e" : m > 0.6 ? "#d6cb98" : "#ddd3a5";
      g.fillRect(px, py, 3, 3);
    }
  g.strokeStyle = "#cdbf99";
  g.lineWidth = 2 * PPM;
  g.beginPath();
  g.moveTo(gx(-SX / 2), gz(-SZ / 2 + 30));
  g.bezierCurveTo(gx(-120), gz(-30), gx(-150), gz(50), gx(WILD_X - ST / 2), gz(SZ / 2 - 24));
  g.stroke();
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
  const crowns: THREEtypes.BufferGeometry[] = [], wild: THREEtypes.BufferGeometry[] = [], trunks: THREEtypes.BufferGeometry[] = [];
  for (const t of town.trees) {
    const c = new THREE.IcosahedronGeometry(t.r, 1);
    c.scale(1, t.wild ? 0.7 : 0.92, 1);
    c.translate(t.x, (t.wild ? 1.2 : 2.4) + t.r * (t.wild ? 0.7 : 1), t.z);
    (t.wild ? wild : crowns).push(c);
    const k = new THREE.CylinderGeometry(0.18, 0.24, 2.6, 6);
    k.translate(t.x, 1.3, t.z);
    trunks.push(k);
  }
  addMerged(crowns, new THREE.MeshStandardMaterial({ color: 0x9db384, roughness: 0.95, flatShading: true }), false);
  // hillside oak and brush take the hazard's paint too (burned ground darkens them), lighter than the roofs
  const wildM = new THREE.MeshStandardMaterial({ color: 0x7f9064, roughness: 0.95, flatShading: true });
  if (opts.drapeWild) drape(wildM, 0.6);
  addMerged(wild, wildM, false);
  addMerged(trunks, new THREE.MeshStandardMaterial({ color: 0x7a6a58, roughness: 0.9 }), false);
  return { town, mine, rc, rg, rimg, radarTex, groundTex, pulse, pulseM, ring, ringM, pinHead, pinStem };
}
