import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAmount, parseCommand, planRefund, reconcileAction } from "./order-cli";

const O = "3f6c1b8e-1d2a-4c9b-9e1f-0a1b2c3d4e5f";
const ok = (argv: string[]) => {
  const p = parseCommand(argv, ["place", "flood", "review"]);
  assert.ok(p.ok, !p.ok ? p.error : "");
  return p.command;
};
const err = (argv: string[]) => {
  const p = parseCommand(argv, ["place", "flood", "review"]);
  assert.equal(p.ok, false, JSON.stringify(argv));
  return !p.ok ? p.error : "";
};

test("every command takes a real order id first", () => {
  for (const c of ["show", "start", "deliver", "cancel", "refund", "reissue", "progress", "house"]) {
    assert.match(err([c, "not-an-id", "x.pdf"]), /order id/);
    assert.match(err([c]), /order id/);
  }
  assert.match(err([]), /Give a command/);
  assert.match(err(["delete-everything", O]), /Unknown command/);
});

test("deliver needs a PDF; cannot-model needs a reason; update and reissue need what changed", () => {
  assert.deepEqual(ok(["deliver", O, "r.PDF", "note"]), { cmd: "deliver", order: O, pdf: "r.PDF", note: "note" });
  assert.match(err(["deliver", O, "r.docx"]), /PDF/);
  assert.match(err(["cannot-model", O, "  "]), /say why/);
  assert.match(err(["update", O, "correction", "r.pdf", ""]), /what changed/);
  assert.deepEqual(ok(["reissue", O, "r.pdf", " The flood depth was in feet. "]), { cmd: "reissue", order: O, pdf: "r.pdf", whatChanged: "The flood depth was in feet." });
});

test("list takes a known status only; progress a known step and state", () => {
  assert.deepEqual(ok(["list"]), { cmd: "list", status: null });
  assert.deepEqual(ok(["list", "charging"]), { cmd: "list", status: "charging" });
  assert.match(err(["list", "everything"]), /status is one of/);
  assert.deepEqual(ok(["progress", O, "flood", "done"]), { cmd: "progress", order: O, step: "flood", state: "done" });
  assert.match(err(["progress", O, "wind", "done"]), /step is one of/);
  assert.match(err(["progress", O, "flood", "finished"]), /running, done or skipped/);
});

test("house takes both what-if files or neither", () => {
  assert.deepEqual(ok(["house", O, "h.json"]), { cmd: "house", order: O, bundle: "h.json", model: null, engine: null });
  assert.equal((ok(["house", O, "h.json", "m.json", "e.js"]) as { engine: string }).engine, "e.js");
  assert.match(err(["house", O, "h.json", "m.json"]), /both/);
});

test("reconcile and refund", () => {
  assert.deepEqual(ok(["reconcile"]), { cmd: "reconcile", minutes: 15 });
  assert.deepEqual(ok(["reconcile", "--minutes", "60"]), { cmd: "reconcile", minutes: 60 });
  assert.match(err(["reconcile", "--minutes", "soon"]), /whole number/);
  assert.deepEqual(ok(["refund", O, "Report", "was", "wrong"]), { cmd: "refund", order: O, amountCents: null, reason: "Report was wrong" });
  assert.deepEqual(ok(["refund", O, "--amount", "$49.50", "Part of the report was wrong"]), { cmd: "refund", order: O, amountCents: 4950, reason: "Part of the report was wrong" });
  assert.match(err(["refund", O, "--amount", "lots", "why"]), /dollars/);
  assert.match(err(["refund", O]), /say why/);
});

test("amounts: dollars or cents, never zero or negative", () => {
  assert.equal(parseAmount("49.5"), 4950);
  assert.equal(parseAmount("$20"), 2000);
  assert.equal(parseAmount("4950c"), 4950);
  assert.equal(parseAmount("0"), null);
  assert.equal(parseAmount("-5"), null);
  assert.equal(parseAmount("1.234"), null);
});

const paidRow = { id: O, status: "delivered", provider_order_id: "pi_1", amount_paid_cents: 21093, amount_refunded_cents: null };

test("refunds: only a paid order, never more than is left, and a rerun refunds nothing twice", () => {
  assert.deepEqual(planRefund(paidRow, null), { ok: true, paymentId: "pi_1", amountCents: null, seq: 0, full: true, remaining: 21093 });
  const part = planRefund(paidRow, 5000);
  assert.deepEqual(part, { ok: true, paymentId: "pi_1", amountCents: 5000, seq: 0, full: false, remaining: 21093 });
  // After the webhook records the 5000: the next refund has a new sequence, so a new key.
  const after = planRefund({ ...paidRow, amount_refunded_cents: 5000 }, null);
  assert.ok(after.ok && after.seq === 5000 && after.remaining === 16093 && after.amountCents === null);
  assert.equal(planRefund({ ...paidRow, amount_refunded_cents: 5000 }, 20000).ok, false);
  assert.equal(planRefund({ ...paidRow, status: "in_progress" }, null).ok, false);
  assert.equal(planRefund({ ...paidRow, status: "refunded" }, null).ok, false);
  assert.equal(planRefund({ ...paidRow, provider_order_id: null }, null).ok, false);
  assert.equal(planRefund({ ...paidRow, amount_refunded_cents: 21093 }, null).ok, false);
});

test("reconcile: a payment Stripe holds is recorded; two are flagged; none waits, then deliver may run again", () => {
  const now = new Date("2026-11-29T12:00:00Z");
  const charging = { status: "charging", charge_attempted_at: "2026-11-29T11:50:00Z" };
  assert.deepEqual(reconcileAction(charging, { paymentId: "pi_1", count: 1 }, now, 15), { act: "record_paid", paymentId: "pi_1" });
  assert.deepEqual(reconcileAction(charging, { paymentId: "pi_1", count: 2 }, now, 15), { act: "flag_double", paymentId: "pi_1", count: 2 });
  assert.deepEqual(reconcileAction(charging, null, now, 15), { act: "wait" });
  assert.deepEqual(reconcileAction({ ...charging, charge_attempted_at: "2026-11-29T11:40:00Z" }, null, now, 15), { act: "rerun_deliver" });
  assert.deepEqual(reconcileAction({ status: "payment_failed", charge_attempted_at: "2026-11-01T00:00:00Z" }, null, now, 15), { act: "wait" });
  assert.deepEqual(reconcileAction({ status: "payment_failed", charge_attempted_at: null }, { paymentId: "pi_9", count: 1 }, now, 15), { act: "record_paid", paymentId: "pi_9" });
});

test("playground and runs parse, and runs needs a request id and a known status to mark one", () => {
  const id = "123e4567-e89b-42d3-a456-426614174000";
  assert.deepEqual(parseCommand(["playground", id, "pg.json"]), { ok: true, command: { cmd: "playground", order: id, file: "pg.json" } });
  assert.equal(parseCommand(["playground", id, "pg.txt"]).ok, false);
  assert.deepEqual(parseCommand(["runs"]), { ok: true, command: { cmd: "runs", request: null, status: null, note: null } });
  assert.deepEqual(parseCommand(["runs", id, "done", "sent"]), { ok: true, command: { cmd: "runs", request: id, status: "done", note: "sent" } });
  assert.deepEqual(parseCommand(["home", id, "home.json"]), { ok: true, command: { cmd: "home", order: id, file: "home.json" } });
  assert.deepEqual(parseCommand(["catalog", "catalog.json"]), { ok: true, command: { cmd: "catalog", file: "catalog.json" } });
  assert.deepEqual(parseCommand(["notes"]), { ok: true, command: { cmd: "notes", mark: null } });
  assert.deepEqual(parseCommand(["notes", "projects", id, "7"]), { ok: true, command: { cmd: "notes", mark: { table: "projects", id, seq: 7 } } });
  assert.equal(parseCommand(["notes", "projects", id]).ok, false);
  assert.equal(parseCommand(["runs", id, "finished"]).ok, false);
  assert.equal(parseCommand(["runs", "nope", "done"]).ok, false);
});
