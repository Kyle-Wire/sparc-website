import { test } from "node:test";
import assert from "node:assert/strict";
import { STORMS, floodRun, hyetograph, petField, shadeAt, shelterCurve, windField, PET } from "./fields";
import { samplePlan, type Item, type Plan, type Sketch } from "./sketch";

const sk = (...items: Item[]): Sketch => ({ kind: "sparc-sketch", version: 1, frame: { kind: "demo" }, items });
const open = (w: number, h: number): Plan => {
  const lot: number[] = [];
  for (let k = 0; k < w * h; k++) lot.push(k);
  return { w, h, cell: 1, house: [], lot, frame: { kind: "demo" } };
};
const IN = 0.0254;

test("each storm's hour of rain adds up to Atlas 14's 60-minute depth, heaviest in the middle", () => {
  for (const s of STORMS) {
    const h = hyetograph(s.id);
    assert.equal(h.length, 12);
    assert.ok(Math.abs(h.reduce((a, b) => a + b, 0) - s.mm[4]) < 1e-9);
    assert.equal(Math.max(...h), h[5]);
    assert.ok(Math.abs(h[5] - s.mm[0]) < 1e-9, "the heaviest 5 minutes is the 5-minute depth");
  }
});

test("rain in a closed bowl stays there: nothing lost or made", () => {
  const plan = open(12, 12);
  const bowl = (x: number, y: number) => 0.002 * ((x - 6) ** 2 + (y - 6) ** 2);
  const r = floodRun(plan, sk(), 10, bowl, () => true, { drainMin: 120 });
  const b = r.books;
  assert.ok(Math.abs(b.rain - 52e-3 * 144) < 1e-9, "52 mm on 144 m²");
  assert.equal(b.out, 0);
  assert.ok(Math.abs(b.rain - b.left) < 1e-9, "nothing lost or made");
});

test("sheet flow on a paved 1% plane reaches the kinematic-wave depth", () => {
  // 3 m wide, 60 m long, falling south; Manning n 0.016; the peak 5 minutes of the 10-year storm, 14 mm
  const plan = open(3, 60);
  const r = floodRun(plan, sk(), 10, (_x, y) => 0.01 * (60 - y), () => true);
  const i = 14e-3 / 300;
  const x = 50.5;
  const expected = ((0.016 * i * x) / Math.sqrt(0.01)) ** 0.6;
  const got = r.peak[50 * 3 + 1];
  assert.ok(Math.abs(got - expected) / expected < 0.15, `depth ${got} vs ${expected}`);
  const b = r.books;
  assert.ok(Math.abs(b.rain - b.out - b.left) < 1e-9);
});

test("the sample lot: water pools against the front corner of the house, and the right projects change it", () => {
  const plan = samplePlan();
  const as = floodRun(plan, sk(), 10);
  assert.ok(as.wall > 4 * IN && as.wall < 9 * IN, `pool ${as.wall / IN} in`);
  assert.ok(as.wallEnd > 1 * IN, "still there after the rain");
  const b = as.books;
  assert.ok(Math.abs(b.rain - b.soaked - b.held - b.piped - b.out - b.left) < 1e-6);
  const graded = floodRun(plan, sk({ id: "r", kind: "regrade", pts: [], vals: {} }), 10);
  assert.ok(graded.wall < as.wall - 3 * IN, "ground sloped away from the walls pushes the pool off the wall");
  const drain = floodRun(plan, sk({ id: "d", kind: "french_drain", pts: [[8, 30], [15, 30]], vals: {} }), 10);
  assert.ok(drain.wallEnd < 0.25 * IN && drain.books.piped > 0, "a drain piped away empties it after the rain");
  const sealed = floodRun(plan, sk({ id: "d", kind: "french_drain", pts: [[8, 30], [15, 30]], vals: { outlet: "none" } }), 10);
  assert.ok(sealed.wallEnd > 1 * IN, "a drain with no way out fills and stops helping");
  const barrel = floodRun(plan, sk({ id: "b", kind: "rain_barrel", pts: [[11.5, 28.5]], vals: {} }), 10);
  assert.ok(Math.abs(barrel.books.held - 0.2423) < 1e-6, "a 64-gallon barrel fills");
});

test("a tree throws shade onto the yard in the afternoon", () => {
  const plan = samplePlan();
  const count = (s: Sketch) => shadeAt(plan, s, 15).reduce((a, b) => a + b, 0);
  assert.ok(count(sk({ id: "t", kind: "shade_tree", pts: [[9, 10]], vals: {} })) > count(sk()) + 20);
  const pet = petField(plan, sk(), 15);
  const vals = new Set(Array.from(pet).filter((p) => !Number.isNaN(p)));
  assert.deepEqual([...vals].sort(), [PET[15].shade, PET[15].sun].sort());
});

test("wind is calmest close behind a solid fence and back to the open wind far behind it", () => {
  assert.equal(shelterCurve(1, 1), 0.15);
  assert.equal(shelterCurve(20, 1), 1);
  assert.equal(shelterCurve(40, 0.5), 1);
  const plan = open(40, 40);
  // a 2 m fence across the plan at y = 5, wind from the north (it blows south, to larger y)
  const f = windField(plan, sk({ id: "f", kind: "windbreak", pts: [[0, 5], [40, 5]], vals: { height: 2, type: "solid" } }), 0);
  const at = (y: number) => f[Math.floor(y) * 40 + 20];
  assert.ok(at(7) < 0.3, `close behind ${at(7)}`);
  assert.ok(at(38) > 0.95, `far behind ${at(38)}`);
  assert.ok(at(2) > 0.95, "upwind is open");
});
