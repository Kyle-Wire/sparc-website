/**
 * Which lifecycle emails an order is due, and when. Pure, so it is tested
 * without a clock or a database (schedule.test.ts). The sender
 * (src/lib/lifecycle/run.ts) reads orders and the email_log (migration 0018),
 * asks this file what is due, and sends each key at most once.
 *
 * The buyer's emails, in order (thread "Set turnaround promise and buyer
 * emails", 29 November 2026):
 *
 *   order received    on card saved             notify.ts (webhook)            always
 *   being built       on `start`                notify.ts (report-order.ts)    always
 *   running late      the working day after the promise, not delivered        always
 *   delivered         on charge                 notify.ts                      always
 *   payment needed    on a declined card        notify.ts                      always
 *   feedback ask      delivered + 7 days        here                           always (one ask)
 *   30-day check-in   delivered + 30 days       here                           unless unsubscribed
 *   referral ask      delivered + 45 days       here                           unless unsubscribed or refunded
 *   report updated    by hand (`update`)        report-order.ts                corrections always
 *   storm alert       Field Station stage         scripts/lifecycle.ts storm     per profile alert choice
 *   updates ending    delivered + 335 days      here                           unless unsubscribed or updates stopped
 *
 * Each timed email has a window. Past its end it is never sent, so switching
 * the sender on (or a sender that was down for a week) never floods old
 * buyers with stale mail.
 */

import { promisedBy, todayEastern, isWorkingDay, type Day } from "../payments/turnaround";
import { promiseDays } from "../payments/catalog";

export type TimedKind = "running_late" | "feedback" | "checkin" | "referral" | "updates_ending";

/** Days after delivery: [first day it may go, last day it may go]. */
export const WINDOWS: Record<Exclude<TimedKind, "running_late">, readonly [number, number]> = {
  feedback: [7, 21],
  checkin: [30, 44],
  referral: [45, 60],
  updates_ending: [335, 350],
};
/** A late notice goes the working day after the promise, and not more than this many days later. */
export const LATE_WINDOW_DAYS = 14;

export interface LifecycleOrder {
  id: string;
  status: string;
  rush: boolean | null;
  card_saved_at: string | null;
  created_at: string;
  delivered_at: string | null;
}

export interface LifecycleCtx {
  now: Date;
  /** Keys already in email_log. */
  sent: ReadonlySet<string>;
  /** profiles.email_lifecycle_opt_out: the unsubscribe link. */
  unsubscribed: boolean;
  /** app_metadata.updates_opt_out: the buyer replied "no more updates". */
  updatesStopped: boolean;
}

export interface Due {
  kind: TimedKind;
  key: string;
}

export const keyFor = (kind: string, orderId: string, extra?: string) => `${kind}:${orderId}${extra ? `:${extra}` : ""}`;

const DAY_MS = 86_400_000;
const WAITING = new Set(["card_saved", "in_progress"]);

function daysBetween(a: Day, b: Day): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);
}

/** The last day of an order's promise, in US Eastern. */
export function promiseFor(o: Pick<LifecycleOrder, "rush" | "card_saved_at" | "created_at">): Day {
  return promisedBy(todayEastern(new Date(o.card_saved_at ?? o.created_at)), promiseDays(o.rush));
}

/** Every timed email this order is due now, not yet sent. */
export function dueFor(o: LifecycleOrder, ctx: LifecycleCtx): Due[] {
  const out: Due[] = [];
  const add = (kind: TimedKind) => {
    const key = keyFor(kind, o.id);
    if (!ctx.sent.has(key)) out.push({ kind, key });
  };
  const today = todayEastern(ctx.now);

  if (WAITING.has(o.status) && o.card_saved_at) {
    const promise = promiseFor(o);
    const late = daysBetween(promise, today);
    // The working day after the promise: on a weekend, wait for Monday, when a person can answer.
    if (late >= 1 && late <= LATE_WINDOW_DAYS && isWorkingDay(today)) add("running_late");
  }

  if (o.status === "delivered" && o.delivered_at) {
    const age = (ctx.now.getTime() - new Date(o.delivered_at).getTime()) / DAY_MS;
    const inWindow = (k: keyof typeof WINDOWS) => age >= WINDOWS[k][0] && age < WINDOWS[k][1] + 1;
    if (inWindow("feedback")) add("feedback");
    if (inWindow("checkin") && !ctx.unsubscribed) add("checkin");
    if (inWindow("referral") && !ctx.unsubscribed) add("referral");
    if (inWindow("updates_ending") && !ctx.unsubscribed && !ctx.updatesStopped) add("updates_ending");
  }
  return out;
}

/** "Tuesday, December 1" style helpers for the emails, in US Eastern. */
export function longDate(d: Date): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "long", day: "numeric", year: "numeric" }).format(d);
}
export function shortDate(d: Date): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "long", day: "numeric" }).format(d);
}

/** Field Station stages and the profile choices that allow an email (migration 0013). */
export type AlertStage = "watching" | "preparing";
export function stormAllowed(stage: AlertStage, prefs: { alert_watching?: string | null; alert_preparing?: string | null } | null): boolean {
  const v = stage === "watching" ? prefs?.alert_watching : prefs?.alert_preparing;
  // Default 'email' (the column default) when no profile row was read.
  return (v ?? "email") !== "off";
}

/** One alert per order, per NWS product, per stage: a product upgraded from watching to preparing sends again. */
export const stormKey = (orderId: string, productId: string, stage: AlertStage) => keyFor("storm", orderId, `${productId}:${stage}`);
