import { test } from "node:test";
import assert from "node:assert/strict";
import { drift, isMissing, statusRows } from "./migrations";

test("files are read in order; marks win; no probe reads can't-tell", () => {
  const rows = statusRows(["0022_ops_hardening.sql", "0007_report_orders.sql", "0014_keep_paid_orders.sql", "README.md", "0009_order_agreement_and_deadline.sql"], { "0007": "applied", "0009": "missing", "0022": "missing" }, ["0022_ops_hardening"]);
  assert.deepEqual(rows.map((r) => [r.file.slice(0, 4), r.state]), [["0007", "applied"], ["0009", "missing"], ["0014", "unknown"], ["0022", "applied"]]);
  assert.equal(rows[3].how, "schema_marks");
  const d = drift(rows);
  assert.equal(d.length, 1);
  assert.match(d[0], /0009.*missing but later migrations are applied/);
});

test("a missing table or column is told apart from a broken connection", () => {
  assert.ok(isMissing("42703"));
  assert.ok(isMissing("PGRST204"));
  assert.ok(isMissing(undefined, 'column report_orders.pay_session_id does not exist'));
  assert.ok(!isMissing("08006", "connection failure"));
  assert.deepEqual(drift(statusRows(["0022_x.sql"], { "0022": "missing" }, [])), ["0022_x.sql is not applied yet."]);
});

test("two files with one number are told apart by their full names", () => {
  const rows = statusRows(["0026_homes_only.sql", "0026_lot_band.sql", "0025_playground_sketch.sql"], { "0025": "applied", "0026_homes_only": "applied", "0026_lot_band": "missing" }, []);
  assert.deepEqual(rows.map((r) => [r.file, r.state]), [["0025_playground_sketch.sql", "applied"], ["0026_homes_only.sql", "applied"], ["0026_lot_band.sql", "missing"]]);
  assert.match(rows[2].how, /lot_fee_cents/);
  assert.deepEqual(drift(rows), ["0026_lot_band.sql is not applied yet."]);
});

test("every migration that adds a table or column has a probe", async () => {
  const { readdirSync, readFileSync } = await import("node:fs");
  const { PROBES } = await import("./migrations");
  const dir = new URL("../../../supabase/migrations/", import.meta.url);
  for (const f of readdirSync(dir).filter((x) => /^\d{4}_.+\.sql$/.test(x))) {
    const sql = readFileSync(new URL(f, dir), "utf8").replace(/--.*$/gm, "");
    const adds = /create table if not exists public\.|add column/i.test(sql);
    const name = f.replace(/\.sql$/, "");
    if (adds && name >= "0015") assert.ok(PROBES[name] || PROBES[f.slice(0, 4)], `${f} adds a table or column but has no probe`);
  }
});
