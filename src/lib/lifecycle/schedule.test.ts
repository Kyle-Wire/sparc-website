import { test } from "node:test";
import assert from "node:assert/strict";
import { dueFor, keyFor, promiseFor, stormAllowed, stormKey, type LifecycleCtx, type LifecycleOrder } from "./schedule";
import { unsubscribeToken, unsubscribeValid, referralShareUrl } from "./links";

const ctx = (now: string, over: Partial<LifecycleCtx> = {}): LifecycleCtx => ({ now: new Date(now), sent: new Set(), unsubscribed: false, updatesStopped: false, ...over });
const order = (over: Partial<LifecycleOrder> = {}): LifecycleOrder => ({
  id: "11111111-2222-3333-4444-555555555555",
  status: "in_progress",
  rush: false,
  card_saved_at: "2026-11-30T15:00:00Z", // Mon 30 Nov 2026, 10 AM Eastern
  created_at: "2026-11-30T14:55:00Z",
  delivered_at: null,
  ...over,
});
const kinds = (o: LifecycleOrder, c: LifecycleCtx) => dueFor(o, c).map((d) => d.kind);

test("the promise: Mon 30 Nov standard -> Mon 7 Dec; rush -> Wed 2 Dec", () => {
  assert.equal(promiseFor(order()), "2026-12-07");
  assert.equal(promiseFor(order({ rush: true })), "2026-12-02");
});

test("the late notice goes the working day after a missed promise, once, and never on a weekend", () => {
  assert.deepEqual(kinds(order(), ctx("2026-12-07T20:00:00Z")), [], "promise day itself: not late yet");
  assert.deepEqual(kinds(order(), ctx("2026-12-08T14:00:00Z")), ["running_late"]);
  assert.deepEqual(kinds(order({ rush: true }), ctx("2026-12-03T14:00:00Z")), ["running_late"]);
  // Rush promised Fri 4 Dec (ordered Wed 2 Dec): Saturday waits, Monday sends.
  const fri = order({ rush: true, card_saved_at: "2026-12-02T15:00:00Z" });
  assert.equal(promiseFor(fri), "2026-12-04");
  assert.deepEqual(kinds(fri, ctx("2026-12-05T15:00:00Z")), []);
  assert.deepEqual(kinds(fri, ctx("2026-12-07T15:00:00Z")), ["running_late"]);
  const sent = ctx("2026-12-09T14:00:00Z", { sent: new Set([keyFor("running_late", order().id)]) });
  assert.deepEqual(kinds(order(), sent), [], "sent once");
  assert.deepEqual(kinds(order(), ctx("2027-01-05T14:00:00Z")), [], "too stale to send");
  assert.deepEqual(kinds(order({ status: "delivered" }), ctx("2026-12-08T14:00:00Z")), []);
  assert.deepEqual(kinds(order({ status: "cancelled" }), ctx("2026-12-08T14:00:00Z")), []);
});

test("after delivery: feedback at 7, check-in at 30, referral at 45, updates-ending at 335, each in its window", () => {
  const d = order({ status: "delivered", delivered_at: "2026-12-04T18:00:00Z" });
  assert.deepEqual(kinds(d, ctx("2026-12-10T18:00:00Z")), []);
  assert.deepEqual(kinds(d, ctx("2026-12-11T19:00:00Z")), ["feedback"]);
  assert.deepEqual(kinds(d, ctx("2027-01-03T19:00:00Z")), ["checkin"]);
  assert.deepEqual(kinds(d, ctx("2027-01-18T19:00:00Z")), ["referral"]);
  assert.deepEqual(kinds(d, ctx("2027-11-04T19:00:00Z")), ["updates_ending"]);
  assert.deepEqual(kinds(d, ctx("2027-03-01T19:00:00Z")), [], "between windows: nothing");
  // A sender switched on late never sends a stale ask.
  assert.deepEqual(kinds(d, ctx("2027-02-20T19:00:00Z")), []);
});

test("unsubscribed buyers get no check-in, referral or updates-ending; the one feedback ask and order mail still go", () => {
  const d = order({ status: "delivered", delivered_at: "2026-12-04T18:00:00Z" });
  const off = { unsubscribed: true };
  assert.deepEqual(kinds(d, ctx("2026-12-11T19:00:00Z", off)), ["feedback"]);
  assert.deepEqual(kinds(d, ctx("2027-01-03T19:00:00Z", off)), []);
  assert.deepEqual(kinds(d, ctx("2027-01-18T19:00:00Z", off)), []);
  assert.deepEqual(kinds(d, ctx("2027-11-04T19:00:00Z", { updatesStopped: true })), []);
  assert.deepEqual(kinds(order(), ctx("2026-12-08T14:00:00Z", off)), ["running_late"]);
  assert.deepEqual(kinds({ ...d, status: "refunded" }, ctx("2027-01-18T19:00:00Z")), [], "no referral ask after a refund");
});

test("storm alerts follow the buyer's alert choices, once per product and stage", () => {
  assert.equal(stormAllowed("watching", { alert_watching: "email", alert_preparing: "off" }), true);
  assert.equal(stormAllowed("preparing", { alert_watching: "email", alert_preparing: "off" }), false);
  assert.equal(stormAllowed("watching", { alert_watching: "off" }), false);
  assert.equal(stormAllowed("preparing", null), true, "column default is email");
  assert.notEqual(stormKey("o", "urn:oid:1", "watching"), stormKey("o", "urn:oid:1", "preparing"));
});

test("unsubscribe links are signed per user and refuse a forged token", () => {
  const env = { EMAIL_LINK_SECRET: "x".repeat(32) };
  const u = "11111111-2222-3333-4444-555555555555";
  const t = unsubscribeToken(u, env);
  assert.equal(unsubscribeValid(u, t, env), true);
  assert.equal(unsubscribeValid("11111111-2222-3333-4444-555555555556", t, env), false);
  assert.equal(unsubscribeValid(u, t.slice(0, -1) + (t.endsWith("A") ? "B" : "A"), env), false);
  assert.equal(unsubscribeValid("not-a-uuid", t, env), false);
  assert.throws(() => unsubscribeToken(u, {}), /EMAIL_LINK_SECRET/);
  assert.match(referralShareUrl("https://sparclabs.co"), /^https:\/\/sparclabs\.co\/report\/sample\?utm_source=email&utm_medium=lifecycle&utm_campaign=referral-ask$/);
});
