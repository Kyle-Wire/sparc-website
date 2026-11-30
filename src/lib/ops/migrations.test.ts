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
