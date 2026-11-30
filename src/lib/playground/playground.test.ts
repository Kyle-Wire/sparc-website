import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { isPlayground, seriesFor, relevant, basicPlayground, type Chart, type Playground } from "./types";
import { offlineData, offlineHtml } from "./offline";
import { latticeSource, toLattice, type Lattice } from "../house/flood-lab";

const sample = JSON.parse(readFileSync(new URL("./sample-playground.json", import.meta.url), "utf8")) as Playground;
const lattice = JSON.parse(readFileSync(new URL("../house/sample-flood-lattice.json", import.meta.url), "utf8")) as Lattice;

test("Sample A's playground file is valid and every chart has its series", () => {
  assert.ok(isPlayground(sample));
  for (const h of sample.hazards) for (const c of h.charts) assert.ok(c.series.length && c.series.every((s) => s.points.length && s.source), c.id);
});

test("a project moves a chart only through a run made with exactly that project set", () => {
  const c: Chart = {
    id: "t", title: "t", kind: "time", x: { label: "h", unit: "hour" }, y: { label: "c", unit: "c" }, notes: [],
    series: [
      { id: "base", label: "as is", projects: [], points: [[12, 30]], source: "x" },
      { id: "tree", label: "tree", projects: ["shade_tree"], points: [[12, 28]], source: "x" },
    ],
  };
  assert.deepEqual(seriesFor(c, []).withProjects, []);
  assert.equal(seriesFor(c, ["shade_tree"]).withProjects[0].id, "tree");
  const both = seriesFor(c, ["shade_tree", "cool_roof"]);
  assert.equal(both.missing, true);
  assert.equal(both.withProjects.length, 0);
});

test("relevant keeps only projects a model reaches for that hazard", () => {
  const on = ["backwater_valve", "french_drain", "cool_roof"];
  assert.deepEqual(relevant(sample.projects, on, "flood").map((p) => p.id), ["french_drain"]);
  assert.deepEqual(relevant(sample.projects, on, "ground"), []);
});

test("basic playground marks flood fixes as next when the house has no lab", () => {
  const pg = basicPlayground("x", [{ key: "flood", line: "dry" }], false);
  assert.equal(pg.projects.find((p) => p.id === "french_drain")?.reach.flood, "next");
  assert.ok(isPlayground(pg));
});

test("toLattice reproduces the lattice it was swept from", () => {
  const back = toLattice(latticeSource(lattice), lattice.stops);
  assert.deepEqual(back.rows, lattice.rows);
  assert.deepEqual(back.keys, lattice.keys);
});

test("the offline file is self-contained, parses and cannot be closed early by its data", () => {
  const pg = { ...sample, label: 'A </script><b>"x"' };
  const html = offlineHtml(offlineData(pg, lattice, ["french_drain"]));
  assert.equal((html.match(/<\/script>/g) ?? []).length, 2);
  assert.ok(!/https?:\/\//.test(html.replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, "")), "no network fetches");
  const app = html.match(/<script>\((function[\s\S]*?)\)\(window\.__PG/);
  assert.ok(app, "app script present");
  assert.doesNotThrow(() => new Function(`return (${app![1]})`));
});

test("migrations 0017 and 0025: a buyer asks only for their own delivered house, with a sketch or without", async () => {
  const db = new PGlite();
  const A = "11111111-1111-1111-1111-111111111111", B = "22222222-2222-2222-2222-222222222222";
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    insert into auth.users values ('${A}'), ('${B}');
  `);
  for (const f of ["0007_report_orders.sql", "0017_playground_requests.sql", "0017_playground_requests.sql", "0025_playground_sketch.sql", "0025_playground_sketch.sql"]) {
    await db.exec(readFileSync(new URL(`../../../supabase/migrations/${f}`, import.meta.url), "utf8"));
  }
  const o = await db.query<{ id: string }>(`insert into public.report_orders (user_id, price_cents, address, status) values ('${A}', 14900, '1 Test St', 'delivered') returning id`);
  const p = await db.query<{ id: string }>(`insert into public.report_orders (user_id, price_cents, address, status) values ('${A}', 14900, '2 Test St', 'paid') returning id`);
  await db.exec(`grant usage on schema public to authenticated; grant select on public.report_orders to authenticated; grant select, insert on public.playground_requests to authenticated;`);
  const as = async (uid: string, sql: string) => {
    await db.exec(`set role authenticated; select set_config('test.uid', '${uid}', false);`);
    try {
      return await db.query(sql);
    } finally {
      await db.exec("reset role;");
    }
  };
  const ask = (uid: string, order: string, extra = "") =>
    as(uid, `insert into public.playground_requests (user_id, order_id, projects${extra ? ", status" : ""}) values ('${uid}', '${order}', array['shade_tree']${extra ? `, '${extra}'` : ""})`);
  await ask(A, o.rows[0].id);
  await assert.rejects(ask(A, p.rows[0].id), "not delivered");
  await assert.rejects(ask(B, o.rows[0].id), "someone else's house");
  await assert.rejects(ask(A, o.rows[0].id, "done"), "buyer can't mark done");
  await as(A, `insert into public.playground_requests (user_id, order_id, projects, design) values ('${A}', '${o.rows[0].id}', array['french_drain'], '{"sketch": {"items": []}}')`);
  await assert.rejects(
    as(A, `insert into public.playground_requests (user_id, order_id, projects, design) values ('${A}', '${o.rows[0].id}', array['french_drain'], '[1, 2]')`),
    "a design must be an object",
  );
  const seen = await as(B, "select * from public.playground_requests");
  assert.equal(seen.rows.length, 0);
});

import { KINDS, checkSketch, checks, demoPlan, describe, planFromMap, projectsOn, toModels, type Sketch } from "./sketch";

test("every sketch default sits inside its own limits and names where it comes from", () => {
  for (const k of KINDS)
    for (const f of k.fields) {
      assert.ok(f.from, `${k.id}.${f.key} has no source`);
      if (typeof f.def === "number") assert.ok(f.def >= (f.min ?? -Infinity) && f.def <= (f.max ?? Infinity), `${k.id}.${f.key}`);
      else assert.ok(f.choices?.some((c) => c.value === f.def), `${k.id}.${f.key}`);
    }
});

const plan = demoPlan();
const good: Sketch = {
  kind: "sparc-sketch",
  version: 1,
  frame: { kind: "demo" },
  items: [
    { id: "drain1", kind: "french_drain", pts: [[8.5, 12.5], [12.5, 12.5]], vals: { depth: 0.3048 } },
    { id: "garden1", kind: "rain_garden", pts: [[9, 2], [12, 2], [12, 4], [9, 4]], vals: {} },
    { id: "tree01", kind: "shade_tree", pts: [[10.5, 6]], vals: { spread: 999 } },
    { id: "roof01", kind: "cool_roof", pts: [], vals: {} },
  ],
};

test("a sketch is checked: known kinds, numbers pulled into their limits, junk refused", () => {
  const s = checkSketch(good, { w: plan.w, h: plan.h });
  assert.ok(s);
  assert.equal(s.items[2].vals.spread, 18.3, "a 999 m crown is pulled back to the limit");
  assert.equal(s.items[0].vals.depth, 0.3048, "the buyer's own depth is kept");
  assert.equal(checkSketch({ ...good, items: [{ id: "x1y2", kind: "moat", pts: [], vals: {} }] }), null);
  assert.equal(checkSketch({ ...good, items: [{ id: "drain1", kind: "french_drain", pts: [[1, 1]], vals: {} }] }), null, "a one-point drain isn't a line");
  assert.equal(checkSketch({ ...good, items: [{ id: "drain1", kind: "french_drain", pts: [[1, 1], [9e9, 1]], vals: {} }] }, { w: 30, h: 30 }), null);
  assert.deepEqual(projectsOn(s), ["cool_roof", "french_drain", "rain_garden", "shade_tree"]);
});

test("notes: a rain garden by the house and a drain off the lot are called out, never blocked", () => {
  const nearHouse = { id: "g2", kind: "rain_garden", pts: [[9, 11], [12, 11], [12, 13.5], [9, 13.5]] as [number, number][], vals: {} };
  assert.ok(checks(nearHouse, plan).some((n) => /10 ft/.test(n)));
  const offLot = { id: "d2", kind: "french_drain", pts: [[1, 5], [4, 5]] as [number, number][], vals: {} };
  assert.ok(checks(offLot, plan).some((n) => /off your lot/.test(n)));
  assert.deepEqual(checks(good.items[1], plan), []);
  assert.match(describe(good.items[0], plan), /13 ft long, 1 ft deep, 12 in wide, piped/);
});

test("model inputs: FloodSim bioretention with its own names, HeatSim trees and roofs, WindSim solids", () => {
  const m = toModels(checkSketch(good)!);
  const drain = m.flood.find((f) => f.id === "drain1")!;
  assert.equal(drain.properties.type, "bioretention");
  assert.equal(drain.properties.media, 0.3048);
  assert.equal(drain.properties.underdrain, true);
  const garden = m.flood.find((f) => f.id === "garden1")!;
  assert.deepEqual([garden.properties.ponding, garden.properties.media, garden.properties.mediaRate], [0.1524, 0.6096, 50]);
  assert.ok(m.heat.some((h) => h.kind === "trees") && m.heat.some((h) => h.kind === "cool_roofs" && h.albedo === 0.5));
  assert.equal(m.wind[0].kind, "tree");
});

test("a buyer's plan is cut from their flood grid and maps back to grid cells", () => {
  const nx = 50, ny = 40, house = [20 * nx + 20, 20 * nx + 21], lot = [19 * nx + 20, 19 * nx + 21];
  const p = planFromMap({ nx, ny, house, lot })!;
  assert.equal(p.frame.kind, "floodsim-grid");
  assert.deepEqual([p.w, p.h], [10, 10]);
  const s = checkSketch({ kind: "sparc-sketch", version: 1, frame: p.frame, items: [{ id: "tree01", kind: "shade_tree", pts: [[4.5, 4.5]], vals: {} }] })!;
  const ring = toModels(s).heat[0].ring!;
  const cx = ring.reduce((a, q) => a + q[0], 0) / ring.length;
  assert.ok(Math.abs(cx - 20.5) < 0.2, "the tree lands on grid column 20.5");
});
