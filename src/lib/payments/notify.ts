/**
 * Emails that follow an order's move: the buyer's note, and one line to the
 * inbox (WAITLIST_NOTIFY_EMAIL, the same inbox as the contact form) so a
 * person knows what to do next. Both are best effort; the order has already
 * moved when these run. Used by the webhook and by scripts/report-order.ts.
 *
 *   card_saved      the order is in, nothing charged     buyer + inbox
 *   delivered       charged, report unlocked             buyer + inbox
 *   payment_failed  report done, card did not go through buyer + inbox
 *   refunded        refunded in full                     buyer + inbox (buyer since 1 Dec 2026)
 *   cancelled       the buyer cancelled from the account inbox (stop work)
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { EmailTemplate } from "@/lib/email";
import { sendOnce } from "@/lib/email-outbox";
import { supabaseOutbox } from "@/lib/email-outbox/supabase";
import { SITE_URL } from "@/lib/brand";
import { RUSH, formatPrice, promiseDays } from "./catalog";
import { STEPS } from "../house/progress";
import { keyFor } from "../lifecycle/schedule";
import type { SupabaseClient as Db } from "@supabase/supabase-js";
import { formatDay, isDay, promisedBy, todayEastern } from "./turnaround";
import type { Notice } from "./webhook";

interface OrderRow {
  id: string;
  user_id: string;
  address: string;
  amount_paid_cents: number | null;
  price_cents: number;
  currency: string;
  receipt_url: string | null;
  test_mode: boolean | null;
  needs_review: string | null;
  place_slug: string | null;
  status_note: string | null;
  charge_error: string | null;
  created_at: string;
  card_saved_at: string | null;
  inspection_deadline: string | null;
  rush: boolean | null;
  rush_fee_cents: number | null;
  delivered_at: string | null;
}

const COLS = "id,user_id,address,amount_paid_cents,price_cents,currency,receipt_url,test_mode,needs_review,place_slug,status_note,charge_error,created_at,card_saved_at,inspection_deadline,rush,rush_fee_cents,delivered_at";

/** Note a sent lifecycle email so nothing sends it twice (migration 0018). Best effort: before 0018 the table is missing. */
export async function logEmail(db: Db, key: string, kind: string, o: { id: string; user_id: string; test_mode?: boolean | null }, providerId?: string) {
  const { error } = await db.from("email_log").insert({ key, kind, order_id: o.id, user_id: o.user_id, provider_id: providerId ?? null, test_mode: o.test_mode === true });
  if (error && error.code !== "23505") console.warn(`[email_log] ${key}: ${error.message}`);
}

/**
 * "We have started on your house" (scripts/report-order.ts start). Once per
 * order: a second start (after a pause) sends nothing.
 */
export async function notifyStarted(admin: SupabaseClient, orderId: string, opts: { site?: string; note?: string | null } = {}) {
  const { data: o } = await admin.from("report_orders").select(COLS).eq("id", orderId).maybeSingle<OrderRow>();
  if (!o) return;
  const by = promisedBy(todayEastern(new Date(o.card_saved_at ?? o.created_at)), promiseDays(o.rush));
  // through the outbox (W3): logged before sending, retried by the crons if Resend fails
  await sendOnce(supabaseOutbox(admin), {
    key: keyFor("in_progress", o.id),
    kind: "in_progress",
    order: o,
    email: {
      template: "report-in-progress",
      props: {
        address: o.address,
        readyBy: formatDay(by),
        rush: o.rush === true,
        accountUrl: `${opts.site ?? SITE_URL}/account/reports`,
        steps: STEPS.map((s) => ({ label: s.label, what: s.what })),
        note: opts.note ?? undefined,
        testMode: o.test_mode === true,
      },
    },
  });
}

const NEXT: Record<Notice, (id: string) => string | null> = {
  card_saved: (id) => `Next: npx tsx scripts/report-order.ts start ${id}`,
  delivered: () => null,
  payment_failed: () => "The buyer has been asked to pay from their account. Nothing to do unless they write.",
  refunded: () => null,
  cancelled: () => "The buyer canceled from their account: stop work on it. Nothing is charged. The site removes the saved card; if it is still on the Stripe customer, remove it there.",
};

/**
 * A buyer's bank opened a dispute. It needs a person within Stripe's
 * deadline, so the inbox hears at once. The order itself does not move:
 * disputes are answered in the Stripe Dashboard.
 */
export async function notifyDispute(d: { id: string; amountCents: number | null; currency: string | null; reason: string | null; dueBy: number | null; paymentId: string | null; testMode: boolean }) {
  const inbox = process.env.WAITLIST_NOTIFY_EMAIL;
  const key = process.env.RESEND_API_KEY;
  if (!inbox || !key) return;
  const amount = d.amountCents !== null ? formatPrice(d.amountCents, (d.currency ?? "USD").toUpperCase()) : "(amount unknown)";
  const due = d.dueBy ? new Date(d.dueBy * 1000).toISOString().slice(0, 10) : "see the Dashboard";
  const lines = [
    `A buyer's bank disputed a house report charge${d.testMode ? " (TEST MODE, no money moved)" : ""}.`,
    `Dispute: ${d.id}`,
    `Amount: ${amount}`,
    `Reason given: ${d.reason ?? "not given"}`,
    `Evidence due by: ${due}`,
    d.paymentId ? `Payment: ${d.paymentId}` : null,
    "Answer it in the Stripe Dashboard (Payments, Disputes) before the date above, with the order, the saved-card agreement and the delivered report.",
  ].filter(Boolean);
  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: process.env.RESEND_FROM ?? "SPARC Labs <hello@sparclabs.co>",
      to: [inbox],
      subject: `${d.testMode ? "[TEST] " : ""}Dispute opened: ${amount}, evidence due ${due}`,
      text: lines.join("\n"),
    }),
  });
}

export async function notifyReportEvent(admin: SupabaseClient, orderId: string, what: Notice, opts: { site?: string } = {}) {
  const { data: o } = await admin
    .from("report_orders")
    .select(COLS)
    .eq("id", orderId)
    .maybeSingle<OrderRow>();
  if (!o) return;
  const { data: u } = await admin.auth.admin.getUserById(o.user_id);
  const email = u?.user?.email;
  const price = formatPrice(o.price_cents, o.currency);
  const paid = o.amount_paid_cents !== null ? formatPrice(o.amount_paid_cents, o.currency) : null;
  const accountUrl = `${opts.site ?? SITE_URL}/account/reports`;
  const testMode = o.test_mode === true;

  // The buyer's email goes through the outbox (W3): logged before it is sent, retried by the crons if Resend
  // fails, and never sent twice for one key. A declined card can happen more than once, so its key has the day.
  let buyerEmail: { key: string; kind: string; email: EmailTemplate } | null = null;
  if (what === "card_saved") {
    // The promise counts from the day the card was saved, in US Eastern, as in scripts/report-order.ts list.
    const by = promisedBy(todayEastern(new Date(o.card_saved_at ?? o.created_at)), promiseDays(o.rush));
    const dl = o.inspection_deadline && isDay(o.inspection_deadline.slice(0, 10)) ? o.inspection_deadline.slice(0, 10) : null;
    buyerEmail = { key: keyFor("order_received", o.id), kind: "order_received", email: {
      template: "report-order-received",
      props: {
        address: o.address,
        amount: price,
        deliveryDays: promiseDays(o.rush),
        rushFee: o.rush ? formatPrice(RUSH.priceCents, o.currency) : undefined,
        accountUrl,
        testMode,
        readyBy: formatDay(by),
        deadline: dl ? formatDay(dl) : undefined,
        tight: dl !== null && dl < by,
      },
    } };
  } else if (what === "delivered") {
    buyerEmail = { key: keyFor("delivered", o.id), kind: "delivered", email: {
      template: "report-delivered",
      props: {
        address: o.address,
        accountUrl,
        note: o.status_note ?? undefined,
        amount: paid ?? undefined,
        receiptUrl: o.receipt_url ?? undefined,
        testMode,
        // A rush we were late on: say plainly that the fee was dropped.
        rushDropped: o.rush === true && o.rush_fee_cents === 0 ? formatPrice(RUSH.priceCents, o.currency) : undefined,
        updatesUntil: o.delivered_at ? new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "long", day: "numeric", year: "numeric" }).format(new Date(new Date(o.delivered_at).getTime() + 365 * 86_400_000)) : undefined,
      },
    } };
  } else if (what === "payment_failed") {
    buyerEmail = { key: keyFor("payment_needed", o.id, todayEastern(new Date())), kind: "payment_needed", email: {
      template: "report-payment-needed",
      props: { address: o.address, amount: price, reason: o.charge_error ?? "The card was declined.", accountUrl, testMode },
    } };
  } else if (what === "refunded" && paid) {
    // The test order of 1 December 2026: a refund reached only our inbox. The buyer hears it from us too, once.
    buyerEmail = { key: keyFor("refunded", o.id), kind: "refunded", email: {
      template: "report-refunded",
      props: { address: o.address, amount: paid, testMode },
    } };
  }
  if (buyerEmail) await sendOnce(supabaseOutbox(admin), { ...buyerEmail, order: o });

  const inbox = process.env.WAITLIST_NOTIFY_EMAIL;
  const key = process.env.RESEND_API_KEY;
  if (inbox && key) {
    const label = { card_saved: "ordered (card saved, nothing charged)", delivered: "paid and delivered", payment_failed: "ready but the card failed", refunded: "refunded", cancelled: "canceled by the buyer" }[what];
    const lines = [
      `House report ${label}${testMode ? " (TEST MODE, no money moved)" : ""}`,
      `Order: ${o.id}`,
      `Buyer: ${email ?? "(unknown)"}`,
      `Address: ${o.address}`,
      `Block: ${o.place_slug ?? "not given"}`,
      o.rush ? `RUSH: promised by ${promisedBy(todayEastern(new Date(o.card_saved_at ?? o.created_at)), promiseDays(true))}${o.rush_fee_cents === 0 ? " (late: fee dropped)" : ""}` : null,
      o.inspection_deadline ? `Inspection deadline: ${o.inspection_deadline.slice(0, 10)}` : null,
      paid ? `Charged: ${paid}` : `Price: ${price} plus tax`,
      o.charge_error && what === "payment_failed" ? `Card said: ${o.charge_error}` : null,
      o.needs_review ? `REVIEW: ${o.needs_review}` : null,
      NEXT[what](o.id),
    ].filter(Boolean);
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: process.env.RESEND_FROM ?? "SPARC Labs <hello@sparclabs.co>",
        to: [inbox],
        subject: `${testMode ? "[TEST] " : ""}House report ${label}: ${o.address}`,
        text: lines.join("\n"),
      }),
    });
  }
}
