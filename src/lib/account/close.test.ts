import { test } from "node:test";
import assert from "node:assert/strict";
import { confirmed, planClose, type CloseOrder } from "./close";

const NOW = new Date("2026-12-01T00:00:00Z");
const o = (id: string, status: string, paid_at: string | null = null): CloseOrder => ({ id, status, provider_customer_id: `cus_${id}`, paid_at, delivered_at: paid_at });

test("an order under way stops the account closing, and says which", () => {
  const p = planClose([o("a", "delivered", "2026-11-01T00:00:00Z"), o("b", "in_progress"), o("c", "payment_failed")], NOW);
  assert.deepEqual(p, { ok: false, underWay: ["b", "c"] });
  assert.equal(planClose([o("x", "some_new_state")], NOW).ok, false, "an unknown state is never guessed at");
});

test("unsold orders go; paid ones stay detached until 120 days after payment", () => {
  const p = planClose([o("gone", "abandoned"), o("gone2", "cancelled"), o("paid", "delivered", "2026-11-01T00:00:00Z"), o("old", "refunded", "2026-01-01T00:00:00Z")], NOW);
  assert.ok(p.ok);
  assert.deepEqual(p.remove.map((x) => x.id), ["gone", "gone2"]);
  assert.deepEqual(p.detach.map((x) => [x.order.id, x.eraseAfter]), [
    ["paid", "2027-03-01T00:00:00.000Z"],
    ["old", "2026-12-01T00:00:00.000Z"],
  ]);
  assert.deepEqual(planClose([], NOW), { ok: true, remove: [], detach: [] });
});

test("the buyer types the word", () => {
  assert.equal(confirmed(" Delete "), true);
  assert.equal(confirmed("yes"), false);
  assert.equal(confirmed(null), false);
});
