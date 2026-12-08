/**
 * The daily housekeeping run (back-end review W5, W6, W7, W9; 29 November
 * 2026), behind /api/cron/housekeeping. Each step is small and safe to run
 * twice; a step that fails is reported and the others still run.
 *
 *   1. Card pages left open a day are `abandoned` (the page itself closes
 *      after an hour, stripe.ts SETUP_TTL_SEC).
 *   2. Orders that never became a sale (abandoned, cancelled, cannot_model)
 *      and have been quiet 7 days lose the buyer's details: the Stripe
 *      Customer (and with it any saved card) is deleted, and the address,
 *      house facts, note and inspection deadline are cleared. What stays is
 *      what we need to count orders: id, status, price, dates, test flag.
 *   3. Paid orders whose account was closed keep their details until
 *      erase_after (120 days: Stripe's dispute window), then lose them the
 *      same way, with their report files.
 *   4. Orders stuck in `charging` over 15 minutes, or waiting in
 *      `payment_failed`: if Stripe holds a payment for the order, it is
 *      recorded (the same state machine as the webhook); if not, a stuck
 *      charge is reported.
 *   5. Request counters older than two days are swept.
 *   6. Orders waiting on us (card saved, in progress) whose promised date is
 *      within one working day, or past, are listed for an ops alert (Kyle,
 *      8 December 2026): the deadline watch on Kyle's PC is silent when the
 *      PC is. Read only; the buyer hears nothing from this step.
 *
 * Paid and delivered orders are never purged here while the account is open:
 * the buyer's report and our tax and refund records need them.
 */

import type { OpsAlert } from "./alert";
import { promiseFor } from "../lifecycle/schedule";
import { addWorkingDays, formatDay, todayEastern, type Day } from "../payments/turnaround";

export const ABANDON_AFTER_H = 24;
/** An order is listed when its promise is this many working days away, or nearer, or past. */
export const DUE_SOON_WORKING_DAYS = 1;
/** The states in which we owe the buyer a report (schedule.ts WAITING). */
export const OWED = ["card_saved", "in_progress"] as const;
export const PURGE_AFTER_DAYS = 7;
export const STUCK_CHARGING_MIN = 15;
export const DISPUTE_WINDOW_DAYS = 120;
export const UNSOLD = ["abandoned", "cancelled", "cannot_model"] as const;
export const REMOVED_ADDRESS = "Removed (no report was bought)";
export const ERASED_ADDRESS = "Removed (account closed)";

export interface HkOrder {
  id: string;
  status: string;
  user_id: string | null;
  former_user_id: string | null;
  provider_customer_id: string | null;
  test_mode: boolean | null;
  charge_attempted_at: string | null;
}

/** An order we owe a report on, as the deadline step reads it. */
export interface HkOwed {
  id: string;
  status: string;
  rush: boolean | null;
  card_saved_at: string | null;
  created_at: string;
  test_mode: boolean | null;
}

export interface DueOrder {
  id: string;
  status: string;
  /** The last day of the promise, US Eastern. */
  promisedBy: Day;
  late: boolean;
  test: boolean;
}

export interface PaidFound {
  paymentId: string;
  amountCents: number;
  currency: string;
  receiptUrl: string | null;
  count: number;
}

/** Everything housekeeping touches, so the run is tested without Supabase or Stripe. */
export interface HkStore {
  abandonOpenCardPages(olderThan: Date): Promise<number>;
  unsoldToPurge(quietSince: Date): Promise<HkOrder[]>;
  detachedToErase(now: Date): Promise<HkOrder[]>;
  purge(id: string, address: string, customerDeleted: boolean): Promise<void>;
  removeFiles(userId: string, orderId: string): Promise<number>;
  waitingOnPayment(): Promise<HkOrder[]>;
  recordPaid(o: HkOrder, p: PaidFound): Promise<string>;
  notifyPaid(orderId: string): Promise<void>;
  sweepCounts(olderThan: Date): Promise<number>;
  owed(): Promise<HkOwed[]>;
}
export interface HkStripe {
  deleteCustomer(customerId: string | null, orderId?: string): Promise<boolean>;
  findPaidPayment(orderId: string): Promise<PaidFound | null>;
  forgetCardFor(o: HkOrder): Promise<void>;
}

export interface HkReport {
  abandoned: number;
  purged: string[];
  erased: string[];
  recorded: { id: string; outcome: string }[];
  stuck: string[];
  doublePaid: string[];
  swept: number;
  due: DueOrder[];
  errors: string[];
}

const hours = (n: number) => n * 3_600_000;

export async function housekeeping(store: HkStore, stripe: HkStripe | null, now: Date = new Date()): Promise<HkReport> {
  const out: HkReport = { abandoned: 0, purged: [], erased: [], recorded: [], stuck: [], doublePaid: [], swept: 0, due: [], errors: [] };
  const step = async (name: string, f: () => Promise<void>) => {
    try {
      await f();
    } catch (e) {
      out.errors.push(`${name}: ${(e as Error).message}`);
    }
  };

  await step("abandon", async () => {
    out.abandoned = await store.abandonOpenCardPages(new Date(now.getTime() - hours(ABANDON_AFTER_H)));
  });

  await step("purge", async () => {
    // Needs Stripe: the customer goes with the details, or it would be left behind for good.
    if (!stripe) return;
    for (const o of await store.unsoldToPurge(new Date(now.getTime() - hours(24 * PURGE_AFTER_DAYS)))) {
      if (!(UNSOLD as readonly string[]).includes(o.status)) continue; // never a sale in flight or a paid order
      try {
        const deleted = await stripe.deleteCustomer(o.provider_customer_id, o.id);
        await store.purge(o.id, REMOVED_ADDRESS, deleted || !o.provider_customer_id);
        out.purged.push(o.id);
      } catch (e) {
        out.errors.push(`purge ${o.id}: ${(e as Error).message}`);
      }
    }
  });

  await step("erase", async () => {
    if (!stripe) return;
    for (const o of await store.detachedToErase(now)) {
      if (o.user_id !== null || !o.former_user_id) continue;
      try {
        await store.removeFiles(o.former_user_id, o.id);
        const deleted = await stripe.deleteCustomer(o.provider_customer_id, o.id);
        await store.purge(o.id, ERASED_ADDRESS, deleted);
        out.erased.push(o.id);
      } catch (e) {
        out.errors.push(`erase ${o.id}: ${(e as Error).message}`);
      }
    }
  });

  await step("reconcile", async () => {
    if (!stripe) return;
    for (const o of await store.waitingOnPayment()) {
      const paid = await stripe.findPaidPayment(o.id);
      if (paid && paid.count > 1) {
        out.doublePaid.push(o.id);
      } else if (paid) {
        const outcome = await store.recordPaid(o, paid);
        out.recorded.push({ id: o.id, outcome });
        if (outcome === "delivered") {
          await store.notifyPaid(o.id).catch(() => undefined);
          await stripe.forgetCardFor(o).catch(() => undefined);
        }
      } else if (o.status === "charging" && (!o.charge_attempted_at || now.getTime() - Date.parse(o.charge_attempted_at) > STUCK_CHARGING_MIN * 60_000)) {
        out.stuck.push(o.id);
      }
    }
  });

  await step("sweep", async () => {
    out.swept = await store.sweepCounts(new Date(now.getTime() - hours(48)));
  });

  await step("deadlines", async () => {
    const today = todayEastern(now);
    const soon = addWorkingDays(today, DUE_SOON_WORKING_DAYS);
    for (const o of await store.owed()) {
      if (!(OWED as readonly string[]).includes(o.status)) continue;
      const promisedBy = promiseFor(o);
      if (promisedBy <= soon) out.due.push({ id: o.id, status: o.status, promisedBy, late: promisedBy < today, test: o.test_mode === true });
    }
    out.due.sort((a, b) => a.promisedBy.localeCompare(b.promisedBy));
  });

  return out;
}

/**
 * The ops alert for orders due or late, or null when there are none. Its key
 * carries the day, so it goes once a day while an order stays on the list.
 * With live keys test orders are left out, as the weekly cap leaves them out
 * (capacity.ts countsTestOrders). Order ids only: no name, email or address.
 */
export function dueAlert(r: Pick<HkReport, "due">, now: Date = new Date(), opts: { includeTest?: boolean } = {}): OpsAlert | null {
  const due = r.due.filter((d) => opts.includeTest || !d.test);
  if (!due.length) return null;
  const late = due.filter((d) => d.late).length;
  return {
    key: `orders-due:${todayEastern(now)}`,
    subject: late ? `${late} order${late === 1 ? "" : "s"} past the promised date${due.length > late ? `, ${due.length - late} due` : ""}` : `${due.length} order${due.length === 1 ? "" : "s"} due within a working day`,
    lines: [
      ...due.map((d) => `${d.late ? "LATE" : "due "}  ${d.id}  ${d.status}${d.test ? " (test)" : ""}  promised ${formatDay(d.promisedBy)}`),
      "",
      "Each is charged only on delivery. See one with: npx tsx scripts/report-order.ts show <order>",
    ],
  };
}

/** Whether the run found something a person must act on. */
export const needsPerson = (r: HkReport) => r.stuck.length > 0 || r.doublePaid.length > 0 || r.errors.length > 0 || r.recorded.some((x) => x.outcome !== "delivered" && x.outcome !== "duplicate");

export function summary(r: HkReport): string[] {
  return [
    `Card pages abandoned: ${r.abandoned}`,
    `Unsold orders purged: ${r.purged.length}`,
    `Closed-account orders erased: ${r.erased.length}`,
    `Payments found and recorded: ${r.recorded.map((x) => `${x.id} (${x.outcome})`).join(", ") || "none"}`,
    r.stuck.length ? `STUCK IN CHARGING, no payment at Stripe (run deliver again): ${r.stuck.join(", ")}` : "",
    r.doublePaid.length ? `PAID MORE THAN ONCE (refund the extra in the Dashboard): ${r.doublePaid.join(", ")}` : "",
    `Request counters swept: ${r.swept}`,
    r.due.length ? `Orders due within a working day or late: ${r.due.map((d) => `${d.id} (${d.late ? "late, " : ""}promised ${d.promisedBy}${d.test ? ", test" : ""})`).join(", ")}` : "",
    r.errors.length ? `Errors: ${r.errors.join("; ")}` : "",
  ].filter(Boolean);
}
