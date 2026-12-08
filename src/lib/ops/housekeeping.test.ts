import { test } from "node:test";
import assert from "node:assert/strict";
import { dueAlert, housekeeping, needsPerson, summary, REMOVED_ADDRESS, ERASED_ADDRESS, type HkOrder, type HkOwed, type HkStore, type HkStripe, type PaidFound } from "./housekeeping";
import { cronAuthorised } from "../cron-auth";

const NOW = new Date("2026-12-10T13:30:00Z");
const order = (id: string, over: Partial<HkOrder> = {}): HkOrder => ({ id, status: "abandoned", user_id: "u", former_user_id: null, provider_customer_id: "cus_" + id, test_mode: false, charge_attempted_at: null, ...over });

function fakes(o: { unsold?: HkOrder[]; detached?: HkOrder[]; waiting?: HkOrder[]; paid?: Record<string, PaidFound>; failPurge?: string; owed?: HkOwed[]; failOwed?: boolean }) {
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
    owed: async () => {
      if (o.failOwed) throw new Error("db down");
      return o.owed ?? [];
    },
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

// NOW is Thursday 10 December 2026, 8:30 AM Eastern. A standard order's
// promise is 5 working days after the card was saved; a rush order's is 2.
const owed = (id: string, savedOn: string, over: Partial<HkOwed> = {}): HkOwed => ({ id, status: "card_saved", rush: false, card_saved_at: `${savedOn}T15:00:00Z`, created_at: `${savedOn}T14:00:00Z`, test_mode: false, ...over });

test("deadlines: orders promised within one working day, or already late, are listed; later ones are not", async () => {
  const f = fakes({
    owed: [
      owed("later", "2026-12-07"), // promised Mon 14 Dec: two working days away
      owed("tomorrow", "2026-12-04", { status: "in_progress" }), // promised Fri 11 Dec
      owed("today", "2026-12-03"), // promised Thu 10 Dec
      owed("late", "2026-12-01"), // promised Tue 8 Dec
      owed("rush", "2026-12-09", { rush: true, test_mode: true }), // promised Fri 11 Dec
      owed("done", "2026-12-01", { status: "delivered" }), // never listed, whatever the store returns
    ],
  });
  const r = await housekeeping(f.store, f.stripe, NOW);
  assert.deepEqual(r.due, [
    { id: "late", status: "card_saved", promisedBy: "2026-12-08", late: true, test: false },
    { id: "today", status: "card_saved", promisedBy: "2026-12-10", late: false, test: false },
    { id: "tomorrow", status: "in_progress", promisedBy: "2026-12-11", late: false, test: false },
    { id: "rush", status: "card_saved", promisedBy: "2026-12-11", late: false, test: true },
  ]);
  assert.equal(needsPerson(r), false, "the housekeeping alert is unchanged; due orders have their own");
  assert.ok(summary(r).some((l) => /^Orders due within a working day or late: late \(late, promised 2026-12-08\)/.test(l)));

  const a = dueAlert(r, NOW, { includeTest: true })!;
  assert.equal(a.key, "orders-due:2026-12-10");
  assert.equal(a.subject, "1 order past the promised date, 3 due");
  assert.equal(a.lines[0], "LATE  late  card_saved  promised Tuesday, December 8");
  assert.equal(a.lines[3], "due   rush  card_saved (test)  promised Friday, December 11");
  const live = dueAlert(r, NOW)!;
  assert.equal(live.subject, "1 order past the promised date, 2 due");
  assert.ok(!live.lines.some((l) => String(l).includes("rush")), "with live keys test orders are left out");
});

test("deadlines: a weekend looks ahead to Monday; nothing due sends nothing; a failed read is an error, not silence", async () => {
  const saturday = new Date("2026-12-12T13:30:00Z");
  const f = fakes({ owed: [owed("mon", "2026-12-07"), owed("tue", "2026-12-08")] });
  const r = await housekeeping(f.store, f.stripe, saturday);
  assert.deepEqual(r.due.map((d) => d.id), ["mon"]);
  assert.equal(dueAlert(r, saturday)!.subject, "1 order due within a working day");

  const quiet = await housekeeping(fakes({ owed: [owed("later", "2026-12-09")] }).store, null, NOW);
  assert.deepEqual(quiet.due, []);
  assert.equal(dueAlert(quiet, NOW), null);
  assert.equal(dueAlert({ due: [{ id: "t", status: "card_saved", promisedBy: "2026-12-08", late: true, test: true }] }, NOW), null);

  const down = await housekeeping(fakes({ failOwed: true }).store, null, NOW);
  assert.match(down.errors[0], /deadlines: db down/);
  assert.equal(needsPerson(down), true);
});

test("cron routes need the exact bearer secret, and a real one", () => {
  const s = "0123456789abcdef-secret";
  assert.equal(cronAuthorised(`Bearer ${s}`, s), true);
  assert.equal(cronAuthorised(`Bearer ${s}x`, s), false);
  assert.equal(cronAuthorised(null, s), false);
  assert.equal(cronAuthorised("Bearer short", "short"), false);
  assert.equal(cronAuthorised("Bearer ", undefined), false);
});
