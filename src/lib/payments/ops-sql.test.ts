import { test, before } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

// Migration 0022 (back-end review, 29 November 2026) on the migrations
// themselves in PGlite: partial refunds and disputes recorded once, the
// weekly cap taken under a lock, test orders kept out of a live week, the
// per-IP counter, one ops alert per window, the buyer's column grants, and
// detached paid orders. The 0008 state machine must still behave as before.

const sql = (f: string) => readFileSync(new URL(`../../../supabase/migrations/${f}`, import.meta.url), "utf8");
const db = new PGlite();
const BUYER = "11111111-1111-1111-1111-111111111111";
const ALL = ["card_saved", "in_progress", "charging", "payment_failed", "delivered", "refunded"];

before(async () => {
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    insert into auth.users values ('${BUYER}');
    grant usage on schema public to authenticated;
  `);
  for (const f of ["0007_report_orders.sql", "0008_charge_on_delivery.sql", "0009_order_agreement_and_deadline.sql",
    "0012_order_cap_and_waitlist.sql", "0014_keep_paid_orders.sql", "0022_ops_hardening.sql", "0022_ops_hardening.sql"]) {
    await db.exec(sql(f));
  }
  await db.exec("grant select on public.report_orders to authenticated; select public.grant_buyer_order_columns();");
});

async function newOrder(test_mode: boolean | null = true): Promise<string> {
  const r = await db.query<{ id: string }>(
    "insert into public.report_orders (user_id, price_cents, address, test_mode) values ($1, 14900, '1 Test St, Philadelphia, PA', $2) returning id",
    [BUYER, test_mode],
  );
  return r.rows[0].id;
}
async function apply(key: string, kind: string, order: string | null, o: { pi?: string; amount?: number; error?: string | null; number?: string | null; user?: string | null } = {}) {
  const r = await db.query<{ t: string }>(
    `select public.apply_payment_event(
       p_provider => 'stripe', p_event_key => $1, p_event_name => $2, p_kind => $3, p_order_id => $4, p_user_id => $5,
       p_provider_order_id => $6, p_provider_order_number => $7, p_amount_cents => $8, p_currency => 'USD',
       p_test_mode => true, p_receipt_url => null, p_customer_id => 'cus_1', p_setup_id => $9, p_error => $10) as t`,
    [key, kind, kind, order, o.user === undefined ? BUYER : o.user, o.pi ?? null, o.number ?? null, o.amount ?? 21093, `seti_${key}`, o.error ?? null],
  );
  return r.rows[0].t;
}
const row = async (id: string) => (await db.query<Record<string, unknown>>("select * from public.report_orders where id = $1", [id])).rows[0];
async function paid(key: string, pi: string): Promise<string> {
  const id = await newOrder();
  assert.equal(await apply(`${key}-save`, "card_saved", id), "card_saved");
  await db.query("select public.advance_report_order($1, 'charging', $2, null)", [id, `${BUYER}/${id}.pdf`]);
  assert.equal(await apply(`${key}-pay`, "order_paid", id, { pi }), "delivered");
  return id;
}

test("the 0008 flow still works after 0022: save, charge, pay, refund", async () => {
  const id = await paid("flow", "pi_flow");
  assert.equal((await row(id)).status, "delivered");
  assert.equal(await apply("flow-refund", "order_refunded", null, { pi: "pi_flow", amount: 21093, user: null }), "refunded");
  assert.equal((await row(id)).amount_refunded_cents, 21093);
  assert.equal(await apply("flow-refund", "order_refunded", null, { pi: "pi_flow", user: null }), "duplicate");
});

test("a partial refund is recorded once, keeps the order delivered, and keeps the running total", async () => {
  const id = await paid("part", "pi_part");
  assert.equal(await apply("part-r1", "partial_refund", null, { pi: "pi_part", amount: 5000, user: null }), "partially_refunded");
  assert.equal(await apply("part-r1", "partial_refund", null, { pi: "pi_part", amount: 5000, user: null }), "duplicate");
  assert.equal(await apply("part-r2", "partial_refund", null, { pi: "pi_part", amount: 7000, user: null }), "partially_refunded");
  const o = await row(id);
  assert.equal(o.status, "delivered");
  assert.equal(o.amount_refunded_cents, 7000);
  const ev = await db.query<{ n: number }>("select count(*)::int as n from public.payment_events where order_id = $1 and outcome = 'partially_refunded'", [id]);
  assert.equal(ev.rows[0].n, 2);
});

test("a dispute is matched on the payment, flags the order once, and a win clears the flag", async () => {
  const id = await paid("disp", "pi_disp");
  assert.equal(await apply("disp-open", "dispute", null, { pi: "pi_disp", error: "open", number: "dp_1", user: null }), "dispute_open");
  assert.equal(await apply("disp-open", "dispute", null, { pi: "pi_disp", error: "open", number: "dp_1", user: null }), "duplicate");
  let o = await row(id);
  assert.equal(o.dispute_status, "open");
  assert.match(String(o.needs_review), /dispute dp_1: open/);
  assert.equal(await apply("disp-won", "dispute", null, { pi: "pi_disp", error: "won", number: "dp_1", user: null }), "dispute_won");
  o = await row(id);
  assert.equal(o.dispute_status, "won");
  assert.equal(o.needs_review, null);
  assert.equal(await apply("disp-x", "dispute", null, { pi: "pi_nobody", error: "open", user: null }), "unknown_order");
});

test("W18: the weekly cap is taken under a lock; a card page in the last hour counts; invites skip", async () => {
  await db.exec("delete from public.payment_events; delete from public.report_orders");
  const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const claim = async (id: string, skip = false, includeTest = true) =>
    (await db.query<{ ok: boolean }>("select public.claim_report_capacity($1, 2, $2, $3, $4, $5) as ok", [id, since, ALL, includeTest, skip])).rows[0].ok;
  const a = await newOrder();
  const b = await newOrder();
  const c = await newOrder();
  assert.equal(await claim(a), true);
  assert.equal(await claim(b), true);
  // a and b are still on the card page (awaiting_card): they hold their places.
  assert.equal(await claim(c), false);
  assert.equal(await claim(c, true), true, "an invite holder's place is already held");
  // A card page opened over an hour ago no longer holds a place.
  await db.query("update public.report_orders set cap_claimed_at = now() - interval '2 hours' where id = any($1)", [[a, b, c]]);
  const d = await newOrder();
  assert.equal(await claim(d), true);
});

test("a cap of 0 (paused, migration 0028) refuses every claim but an invite holder's", async () => {
  await db.exec("delete from public.payment_events; delete from public.report_orders");
  const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const claim = async (id: string, skip: boolean) =>
    (await db.query<{ ok: boolean }>("select public.claim_report_capacity($1, 0, $2, $3, true, $4) as ok", [id, since, ALL, skip])).rows[0].ok;
  const a = await newOrder();
  assert.equal(await claim(a, false), false);
  assert.equal(await claim(a, true), true);
});

test("W8: test orders do not fill a live week", async () => {
  await db.exec("delete from public.payment_events; delete from public.report_orders");
  const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
  for (let i = 0; i < 3; i++) await paid(`t${i}`, `pi_t${i}`);
  const used = async (inc: boolean) =>
    (await db.query<{ orders: number }>("select orders from public.report_capacity_used($1, $2, $3)", [since, ALL, inc])).rows[0].orders;
  assert.equal(await used(true), 3);
  assert.equal(await used(false), 0);
  const live = await newOrder(false);
  await db.query("update public.report_orders set status = 'card_saved' where id = $1", [live]);
  assert.equal(await used(false), 1);
});

test("W9: the request counter allows up to the limit in a window", async () => {
  const hit = async () => (await db.query<{ ok: boolean }>("select public.hit_request_count('inspect', 'abcdef0123456789', 600, 3) as ok")).rows[0].ok;
  assert.deepEqual([await hit(), await hit(), await hit(), await hit()], [true, true, true, false]);
  const other = (await db.query<{ ok: boolean }>("select public.hit_request_count('inspect', '9876543210fedcba', 600, 3) as ok")).rows[0].ok;
  assert.equal(other, true);
});

test("W4: one ops alert per key per window", async () => {
  const due = async (k: string) => (await db.query<{ ok: boolean }>("select public.ops_alert_due($1, 12) as ok", [k])).rows[0].ok;
  assert.equal(await due("review:1"), true);
  assert.equal(await due("review:1"), false);
  assert.equal(await due("review:2"), true);
  await db.exec("update public.ops_alerts set last_sent_at = now() - interval '13 hours' where key = 'review:1'");
  assert.equal(await due("review:1"), true);
  assert.equal((await db.query<{ times: number }>("select times from public.ops_alerts where key = 'review:1'")).rows[0].times, 3);
});

test("W19: the buyer reads their order but not needs_review or the provider's ids", async () => {
  const id = await newOrder();
  await db.exec(`set test.uid = '${BUYER}'; set role authenticated;`);
  try {
    const ok = await db.query<{ status: string }>("select status, address, charge_attempts from public.report_orders where id = $1", [id]);
    assert.equal(ok.rows[0].status, "awaiting_card");
    for (const col of ["needs_review", "provider_customer_id", "provider_setup_id", "provider_order_id", "pay_session_id"]) {
      await assert.rejects(db.query(`select ${col} from public.report_orders where id = $1`, [id]), /permission denied/, col);
    }
    await assert.rejects(db.query("select * from public.report_orders"), /permission denied/);
    await assert.rejects(db.query("select * from public.ops_alerts"), /permission denied/);
  } finally {
    await db.exec("reset role;");
  }
});

test("W7: only a paid order may outlive its account, and it keeps who it was for", async () => {
  const unpaid = await newOrder();
  await assert.rejects(db.query("update public.report_orders set user_id = null, former_user_id = $2 where id = $1", [unpaid, BUYER]), /detached_only_paid/);
  const p = await paid("detach", "pi_detach");
  await db.query("update public.report_orders set user_id = null, former_user_id = $2, erase_after = now() + interval '120 days' where id = $1", [p, BUYER]);
  await assert.rejects(db.query("update public.report_orders set former_user_id = null where id = $1", [p]), /detached_only_paid/);
});

test("W12: the migration marks itself", async () => {
  const r = await db.query<{ migration: string }>("select migration from public.schema_marks");
  assert.deepEqual(r.rows.map((x) => x.migration), ["0022_ops_hardening"]);
});

test("W21: deliver rerun after a crash records the payment once and cannot charge a delivered order", async () => {
  const id = await newOrder();
  await apply("crash-save", "card_saved", id);
  assert.equal((await db.query<{ t: string }>("select public.advance_report_order($1, 'charging', $2, null) as t", [id, `${BUYER}/${id}.pdf`])).rows[0].t, "charging");
  // The crash came after Stripe charged but before the script recorded it:
  // the rerun may move to charging again (a retry is allowed)...
  assert.equal((await db.query<{ t: string }>("select public.advance_report_order($1, 'charging', $2, null) as t", [id, `${BUYER}/${id}.pdf`])).rows[0].t, "charging");
  // ...and chargeSavedCard's search finds the payment, so the same pi is recorded under the deliver key.
  assert.equal(await apply("deliver:pi_crash:order_paid", "order_paid", id, { pi: "pi_crash" }), "delivered");
  assert.equal(await apply("deliver:pi_crash:order_paid", "order_paid", id, { pi: "pi_crash" }), "duplicate");
  assert.equal(await apply("evt_webhook_copy", "order_paid", id, { pi: "pi_crash" }), "duplicate", "the webhook's copy changes nothing");
  assert.match((await db.query<{ t: string }>("select public.advance_report_order($1, 'charging', $2, null) as t", [id, `${BUYER}/${id}.pdf`])).rows[0].t, /refused: delivered -> charging/);
});

test("W21: a pay link paid while deliver retries is the payment; a second charge would be flagged, never silently kept", async () => {
  const id = await newOrder();
  await apply("race-save", "card_saved", id);
  await db.query("select public.advance_report_order($1, 'charging', $2, null)", [id, `${BUYER}/${id}.pdf`]);
  assert.equal(await apply("race-fail", "charge_failed", id, { pi: "pi_declined", error: "Declined" }), "charge_failed");
  await db.query("update public.report_orders set pay_session_id = 'cs_link' where id = $1", [id]);
  // The buyer pays from the link; the webhook lands first.
  assert.equal(await apply("evt_link_paid", "order_paid", id, { pi: "pi_link" }), "delivered");
  const o = await row(id);
  assert.equal(o.pay_session_id, null, "the link is spent");
  assert.equal(o.provider_order_id, "pi_link");
  // deliver's retry finds pi_link through the search and records it: a duplicate.
  assert.equal(await apply("deliver:pi_link:order_paid", "order_paid", id, { pi: "pi_link" }), "duplicate");
  // Had a second charge gone through, it is flagged for a refund.
  assert.equal(await apply("evt_second", "order_paid", id, { pi: "pi_second" }), "review");
  assert.match(String((await row(id)).needs_review), /pi_second arrived while the order was delivered/);
});
