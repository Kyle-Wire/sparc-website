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

test("migration 0016: a buyer asks only for their own delivered house", async () => {
  const db = new PGlite();
  const A = "11111111-1111-1111-1111-111111111111", B = "22222222-2222-2222-2222-222222222222";
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    insert into auth.users values ('${A}'), ('${B}');
  `);
  for (const f of ["0007_report_orders.sql", "0016_playground_requests.sql", "0016_playground_requests.sql"]) {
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
  const seen = await as(B, "select * from public.playground_requests");
  assert.equal(seen.rows.length, 0);
});
