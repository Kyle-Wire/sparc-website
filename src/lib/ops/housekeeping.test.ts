import { test } from "node:test";
import assert from "node:assert/strict";
import { housekeeping, needsPerson, summary, REMOVED_ADDRESS, ERASED_ADDRESS, type HkOrder, type HkStore, type HkStripe, type PaidFound } from "./housekeeping";
import { cronAuthorised } from "../cron-auth";

const NOW = new Date("2026-12-10T13:30:00Z");
const order = (id: string, over: Partial<HkOrder> = {}): HkOrder => ({ id, status: "abandoned", user_id: "u", former_user_id: null, provider_customer_id: "cus_" + id, test_mode: false, charge_attempted_at: null, ...over });

function fakes(o: { unsold?: HkOrder[]; detached?: HkOrder[]; waiting?: HkOrder[]; paid?: Record<string, PaidFound>; failPurge?: string }) {
  const log: string[] = [];
  const store: HkStore = {
    abandonOpenCardPages: async (t) => { log.push(`abandon<${t.toISOString()}`); return 2; },
    unsoldToPurge: async () => o.unsold ?? [],
    detachedToErase: async () => o.detached ?? [],
    purge: async (id, address, deleted) => {
      if (id === o.failPurge) throw new Error("db down");
      log.push(`purge ${id} ${address} ${deleted}`);
    },
    removeFiles: async (u, id) => { log.push(`files ${u}/${id}`); return 3; },
    waitingOnPayment: async () => o.waiting ?? [],
    recordPaid: async (x, p) => { log.push(`record ${x.id} ${p.paymentId}`); return "delivered"; },
    notifyPaid: async (id) => { log.push(`notify ${id}`); },
    sweepCounts: async () => 7,
  };
  const stripe: HkStripe = {
    deleteCustomer: async (c, id) => { log.push(`delcus ${c ?? "search:" + id}`); return true; },
    findPaidPayment: async (id) => o.paid?.[id] ?? null,
    forgetCardFor: async (x) => { log.push(`forget ${x.id}`); },
  };
  return { store, stripe, log };
}

test("unsold orders lose the buyer's details and Stripe customer; nothing paid is touched", async () => {
  const f = fakes({ unsold: [order("a"), order("b", { status: "cancelled", provider_customer_id: null }), order("p", { status: "delivered" })] });
  const r = await housekeeping(f.store, f.stripe, NOW);
  assert.deepEqual(r.purged, ["a", "b"]);
  assert.ok(f.log.includes(`purge a ${REMOVED_ADDRESS} true`));
  assert.ok(f.log.includes("delcus search:b"), "the customer is found by the order when the order never stored it");
  assert.ok(!f.log.some((l) => l.includes(" p ")), "a delivered order is never purged here");
  assert.equal(r.abandoned, 2);
  assert.ok(f.log.includes("abandon<2026-12-09T13:30:00.000Z"));
  assert.equal(r.swept, 7);
  assert.equal(needsPerson(r), false);
});

test("a closed account's paid order is erased after the dispute window, files first", async () => {
  const f = fakes({ detached: [order("d", { status: "delivered", user_id: null, former_user_id: "old-u" }), order("bad", { status: "delivered", user_id: "still-here" })] });
  const r = await housekeeping(f.store, f.stripe, NOW);
  assert.deepEqual(r.erased, ["d"]);
  assert.ok(f.log.indexOf("files old-u/d") < f.log.indexOf(`purge d ${ERASED_ADDRESS} true`));
});

test("reconcile: a payment at Stripe is recorded, the buyer told and the card removed; a stuck charge or a double payment needs a person", async () => {
  const f = fakes({
    waiting: [
      order("paid", { status: "charging", charge_attempted_at: "2026-12-10T13:00:00Z" }),
      order("stuck", { status: "charging", charge_attempted_at: "2026-12-10T13:00:00Z" }),
      order("fresh", { status: "charging", charge_attempted_at: "2026-12-10T13:25:00Z" }),
      order("twice", { status: "payment_failed" }),
      order("waiting", { status: "payment_failed" }),
    ],
    paid: {
      paid: { paymentId: "pi_1", amountCents: 21093, currency: "USD", receiptUrl: null, count: 1 },
      twice: { paymentId: "pi_2", amountCents: 21093, currency: "USD", receiptUrl: null, count: 2 },
    },
  });
  const r = await housekeeping(f.store, f.stripe, NOW);
  assert.deepEqual(r.recorded, [{ id: "paid", outcome: "delivered" }]);
  assert.ok(f.log.includes("notify paid") && f.log.includes("forget paid"));
  assert.deepEqual(r.stuck, ["stuck"]);
  assert.deepEqual(r.doublePaid, ["twice"]);
  assert.equal(needsPerson(r), true);
  assert.ok(summary(r).some((l) => l.startsWith("STUCK IN CHARGING")));
});

test("one failure is reported and the other steps still run", async () => {
  const f = fakes({ unsold: [order("x"), order("y")], failPurge: "x" });
  const r = await housekeeping(f.store, f.stripe, NOW);
  assert.deepEqual(r.purged, ["y"]);
  assert.match(r.errors[0], /purge x: db down/);
  assert.equal(r.swept, 7);
});

test("without Stripe keys nothing is purged, searched or recorded; the rest still runs", async () => {
  const f = fakes({ unsold: [order("x")], detached: [order("d", { status: "delivered", user_id: null, former_user_id: "u0" })], waiting: [order("w", { status: "charging" })] });
  const r = await housekeeping(f.store, null, NOW);
  assert.deepEqual([r.purged, r.erased, r.recorded, r.stuck], [[], [], [], []]);
  assert.equal(r.abandoned, 2);
  assert.equal(r.swept, 7);
});

test("cron routes need the exact bearer secret, and a real one", () => {
  const s = "0123456789abcdef-secret";
  assert.equal(cronAuthorised(`Bearer ${s}`, s), true);
  assert.equal(cronAuthorised(`Bearer ${s}x`, s), false);
  assert.equal(cronAuthorised(null, s), false);
  assert.equal(cronAuthorised("Bearer short", "short"), false);
  assert.equal(cronAuthorised("Bearer ", undefined), false);
});
