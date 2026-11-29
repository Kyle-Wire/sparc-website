/**
 * Closing an account (back-end review W7, 29 November 2026). The buyer can
 * do it themselves from Settings; before, it was an email to us.
 *
 *   - Refused while an order is under way (card saved, being made, being
 *     charged, or waiting for payment): cancel it first, or wait for it.
 *   - Orders that never became a sale go entirely, with their Stripe
 *     customer and any files.
 *   - Paid orders stay as a money record (amounts, tax, payment ids: what
 *     sales-tax filings and refunds need), detached from the account. Their
 *     address, house facts and report files stay until 120 days after
 *     payment, the window in which a bank dispute can arrive and the report
 *     is our evidence, then the daily housekeeping erases them.
 *   - The waitlist row for the email is closed and its address cleared.
 *   - Then the login itself is deleted.
 */

import { DISPUTE_WINDOW_DAYS } from "@/lib/ops/housekeeping";

export const UNDER_WAY = ["card_saved", "in_progress", "charging", "payment_failed"] as const;
export const NEVER_SOLD = ["awaiting_card", "abandoned", "cancelled", "cannot_model"] as const;
export const PAID = ["delivered", "refunded"] as const;

export interface CloseOrder {
  id: string;
  status: string;
  provider_customer_id: string | null;
  paid_at: string | null;
  delivered_at: string | null;
}

export type ClosePlan =
  | { ok: true; remove: CloseOrder[]; detach: { order: CloseOrder; eraseAfter: string }[] }
  | { ok: false; underWay: string[] };

const KNOWN: readonly string[] = [...UNDER_WAY, ...NEVER_SOLD, ...PAID];

export function planClose(orders: CloseOrder[], now: Date = new Date()): ClosePlan {
  const underWay = orders.filter((o) => (UNDER_WAY as readonly string[]).includes(o.status)).map((o) => o.id);
  const unknown = orders.filter((o) => !KNOWN.includes(o.status)).map((o) => o.id);
  if (underWay.length || unknown.length) return { ok: false, underWay: [...underWay, ...unknown] };
  const remove = orders.filter((o) => (NEVER_SOLD as readonly string[]).includes(o.status));
  const detach = orders
    .filter((o) => (PAID as readonly string[]).includes(o.status))
    .map((order) => {
      const from = Date.parse(order.paid_at ?? order.delivered_at ?? "") || now.getTime();
      return { order, eraseAfter: new Date(Math.max(from + DISPUTE_WINDOW_DAYS * 86_400_000, now.getTime())).toISOString() };
    });
  return { ok: true, remove, detach };
}

/** The confirmation the buyer types, so a stray click closes nothing. */
export const CONFIRM_WORD = "delete";
export const confirmed = (v: unknown) => typeof v === "string" && v.trim().toLowerCase() === CONFIRM_WORD;
