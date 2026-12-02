import { test } from "node:test";
import assert from "node:assert/strict";
import { GAL_PER_SQFT_INCH, behind, effects, houseShade, rangeText, sun } from "./effects";
import { M3_PER_GAL, samplePlan, type Item, type Sketch } from "./sketch";

const plan = samplePlan();
const sk = (...items: Item[]): Sketch => ({ kind: "sparc-sketch", version: 1, frame: { kind: "demo" }, items });
const FT = 0.3048;

test("a gallon and an inch of rain on a square foot", () => {
  assert.ok(Math.abs(GAL_PER_SQFT_INCH - 0.6234) < 1e-4);
  assert.ok(Math.abs(M3_PER_GAL * 1000 - 3.785) < 1e-3);
});

test("the sun at solar noon in mid-July stands south, about 73 degrees up in Philadelphia", () => {
  const s = sun(39.95, 12);
  assert.ok(Math.abs(s.az - 180) < 0.5, String(s.az));
  assert.ok(Math.abs(s.el - (90 - 39.95 + 21.5)) < 1.5, String(s.el));
  assert.ok(sun(39.95, 9).az < 180 && sun(39.95, 15).az > 180); // east in the morning, west after
});

test("a French drain holds length x width x depth x open space, with the stone's real range", () => {
  const drain: Item = { id: "aaaa1", kind: "french_drain", pts: [[8, 10], [18, 10]], vals: {} };
  const p = effects(plan, sk(drain)).flood;
  const mid = (10 * 0.3048 * 0.4572 * 0.4) / M3_PER_GAL; // ~147 gal
  assert.equal(p.verdict, "better");
  assert.match(p.big!, new RegExp(`^${Math.round(mid / 5) * 5} gal \\(`));
  const own = effects(plan, sk({ ...drain, vals: { porosity: 0.4 } })).flood;
  assert.equal(own.big, `${Math.round(mid / 5) * 5} gal`); // a number the buyer set has no range
});

test("a rain barrel holds no more than its share of the roof's rain", () => {
  const barrel: Item = { id: "aaaa2", kind: "rain_barrel", pts: [[11.5, 20]], vals: {} };
  const small = effects(plan, sk(barrel), { rainIn: 0.1, windFrom: 315 }).flood;
  const roofSqft = plan.house.length / (FT * FT);
  assert.equal(small.big, rangeText(roofSqft * 0.1 * GAL_PER_SQFT_INCH * 0.25, 0, 0, "gal").split(" (")[0]);
  const big = effects(plan, sk(barrel), { rainIn: 3, windFrom: 315 }).flood;
  assert.equal(big.big, "65 gal");
});

test("a rain garden by the wall is flagged; one in the back yard isn't", () => {
  const near: Item = { id: "aaaa3", kind: "rain_garden", pts: [[12, 17], [16, 17], [16, 19], [12, 19]], vals: {} };
  const far: Item = { ...near, id: "aaaa4", pts: [[10, 6], [16, 6], [16, 10], [10, 10]] };
  assert.equal(effects(plan, sk(near)).flood.verdict, "mixed");
  assert.equal(effects(plan, sk(far)).flood.verdict, "better");
});

test("a tall tree west of the house shades it in the afternoon; one far north never does", () => {
  const west: Item = { id: "aaaa5", kind: "shade_tree", pts: [[9, 24]], vals: { height: 12, spread: 9 } };
  const north: Item = { ...west, id: "aaaa6", pts: [[18, 6]] };
  assert.ok(houseShade(plan, [west]) > 0.05);
  assert.equal(houseShade(plan, [north]), 0);
});

test("a hedge northwest of the house shelters it from a northwest wind, not a southeast one", () => {
  const hedge: Item = { id: "aaaa7", kind: "windbreak", pts: [[7, 12], [20, 5]], vals: { type: "hedge" } };
  assert.ok(behind(plan, hedge, 315).hit);
  assert.ok(!behind(plan, hedge, 135).hit);
  assert.notEqual(effects(plan, sk(hedge), { rainIn: 2, windFrom: 315 }).wind.verdict, "none");
});

test("fire: a tree against the house adds fuel; a stone strip takes it away", () => {
  const close: Item = { id: "aaaa8", kind: "shade_tree", pts: [[10, 24]], vals: {} };
  const strip: Item = { id: "aaaa9", kind: "clear_zone", pts: [], vals: {} };
  assert.equal(effects(plan, sk(close)).fire.verdict, "worse");
  assert.equal(effects(plan, sk(strip)).fire.verdict, "better");
  assert.equal(effects(plan, sk(close, strip)).fire.verdict, "mixed");
});

test("a cool roof's surface change spans LBNL's two worked examples", () => {
  const roof: Item = { id: "aaab1", kind: "cool_roof", pts: [], vals: {} };
  const p = effects(plan, sk(roof)).heat;
  assert.equal(p.verdict, "better");
  assert.match(p.notes[0], /about 35–37 °F cooler/);
});

test("a new building adds its roof's rain to the runoff and is a solid wind barrier", () => {
  const shed: Item = { id: "aaab2", kind: "building", pts: [[8, 8], [12, 8], [12, 11], [8, 11]], vals: { type: "shed" } };
  const p = effects(plan, sk(shed), { rainIn: 2, windFrom: 315 });
  const added = (12 / (FT * FT)) * 2 * GAL_PER_SQFT_INCH; // 12 m² of roof
  assert.equal(p.flood.verdict, "worse");
  assert.equal(p.flood.big, `+${Math.round(added / 10) * 10} gal`);
  assert.equal(p.fire.verdict, "worse"); // inside 30 ft of the house
});

test("a swale holds length x (bottom x water depth + side x depth²), 3:1 to 4:1 sides, 6 in below the top", () => {
  const sw: Item = { id: "aaab3", kind: "swale", pts: [[8, 6], [26, 6]], vals: {} };
  const p = effects(plan, sk(sw)).flood;
  const y = 0.4572 - 0.1524,
    L = 18;
  const g3 = (L * (0.6096 * y + 3 * y * y)) / M3_PER_GAL,
    g4 = (L * (0.6096 * y + 4 * y * y)) / M3_PER_GAL;
  assert.equal(p.verdict, "better");
  assert.equal(p.big, rangeText(g3, g3, g4, "gal", g3 > 200 ? 10 : 5));
});

test("sloping the ground away turns the rain within 10 ft of the walls away from the house", () => {
  const g: Item = { id: "aaab4", kind: "regrade", pts: [], vals: {} };
  const p = effects(plan, sk(g)).flood;
  assert.equal(p.verdict, "better");
  assert.match(p.notes.join(" "), /falling 6 in over the first 10 ft/);
  assert.ok(p.sources.some((s) => /R401\.3/.test(s.text)));
});
