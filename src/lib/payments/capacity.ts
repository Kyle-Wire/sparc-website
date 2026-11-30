/**
 * How full this week is, and who may order past the cap. Server only: it
 * reads with the service role.
 *
 * The cap in force is order_settings.weekly_cap (migration 0012, default 10),
 * falling back to ORDERS_WEEKLY_CAP, then 10, when that row cannot be read.
 * A week is any seven days. Orders a card was saved for (or later) count, and
 * so do places held for open waitlist invites (report_capacity_used()).
 *
 * A count that fails is read as "not full", so a database hiccup never hides
 * the order form; the cap is a courtesy to buyers and to the person reading
 * every report, not a security control.
 *
 * Since migration 0022 (back-end review W8, W18): with live keys, test
 * orders do not count (Preview and Production may share one database); a
 * card page opened in the last hour holds its place; and the order route
 * takes the place with claimPlace(), under a lock, after writing the order.
 */

/** Test orders count only while the keys are test keys. */
export const countsTestOrders = (env: Record<string, string | undefined> = process.env) => isTestKey(env.STRIPE_SECRET_KEY);

import type { SupabaseClient } from "@supabase/supabase-js";
import { CAP_STATUSES, RUSH } from "./catalog";
import { capInForce, capacityFrom, type Capacity } from "./waitlist";
import { isTestKey } from "./stripe";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** The cap in force: the database setting, else the environment, else 10. */
export async function readCap(admin: SupabaseClient, env: Record<string, string | undefined> = process.env): Promise<number | null> {
  try {
    const { data, error } = await admin.from("order_settings").select("weekly_cap").eq("id", true).maybeSingle<{ weekly_cap: number | null }>();
    if (error || !data) return capInForce(undefined, env);
    return capInForce(data.weekly_cap, env);
  } catch {
    return capInForce(undefined, env);
  }
}

export async function capacity(admin: SupabaseClient, env: Record<string, string | undefined> = process.env, now: Date = new Date()): Promise<Capacity> {
  const cap = await readCap(admin, env);
  if (cap === null) return capacityFrom(null, 0, 0);
  const since = new Date(now.getTime() - WEEK_MS).toISOString();
  let used = await admin.rpc("report_capacity_used", { p_since: since, p_statuses: [...CAP_STATUSES], p_include_test: countsTestOrders(env) });
  // Before 0022: the two-argument form.
  if (used.error) used = await admin.rpc("report_capacity_used", { p_since: since, p_statuses: [...CAP_STATUSES] });
  if (!used.error && Array.isArray(used.data) && used.data[0]) {
    const row = used.data[0] as { orders: number; held: number };
    return capacityFrom(cap, Number(row.orders) || 0, Number(row.held) || 0);
  }
  // Before migration 0012 the function does not exist: count orders alone.
  const { count, error } = await admin
    .from("report_orders")
    .select("id", { count: "exact", head: true })
    .in("status", [...CAP_STATUSES])
    .gte("created_at", since);
  if (error || count === null) {
    console.error("[capacity] count failed:", used.error ?? error);
    return capacityFrom(null, 0, 0);
  }
  return capacityFrom(cap, count, 0);
}

/**
 * Take a place in the week for an order just written (W18). False means the
 * week filled between the page and the insert: the caller marks the order
 * abandoned and shows the waitlist. A database error (before 0022) reads as
 * true, as capacity() does.
 */
export async function claimPlace(admin: SupabaseClient, orderId: string, opts: { skipCap: boolean }, env: Record<string, string | undefined> = process.env, now: Date = new Date()): Promise<boolean> {
  const cap = await readCap(admin, env);
  const { data, error } = await admin.rpc("claim_report_capacity", {
    p_order_id: orderId,
    p_cap: cap,
    p_since: new Date(now.getTime() - WEEK_MS).toISOString(),
    p_statuses: [...CAP_STATUSES],
    p_include_test: countsTestOrders(env),
    p_skip_cap: opts.skipCap,
  });
  if (error) {
    console.error("[capacity] claim failed (is migration 0022 applied?):", error);
    return true;
  }
  return data !== false;
}

/** Kept for callers that only need yes or no. */
export async function atCapacity(admin: SupabaseClient, env: Record<string, string | undefined> = process.env, now: Date = new Date()): Promise<boolean> {
  return (await capacity(admin, env, now)).full;
}

export interface OpenInvite {
  id: string;
  expiresAt: string;
  address: string | null;
  placeSlug: string | null;
}

/**
 * The open waitlist invite for this email, if any. An open invite holds a
 * place: its holder may order when the week is full, and during the
 * invitation-only launch even when not in ORDER_INVITE_EMAILS.
 */
export async function openInvite(admin: SupabaseClient, email: string | null | undefined, now: Date = new Date()): Promise<OpenInvite | null> {
  if (!email) return null;
  try {
    const { data, error } = await admin
      .from("report_waitlist")
      .select("id, invite_expires_at, address, place_slug, order_id")
      .eq("email", email.trim().toLowerCase())
      .eq("status", "invited")
      .gt("invite_expires_at", now.toISOString())
      .maybeSingle<{ id: string; invite_expires_at: string; address: string | null; place_slug: string | null; order_id: string | null }>();
    if (error || !data) return null;
    // Used already: the order placed on it has a saved card.
    if (data.order_id) {
      const { data: o } = await admin.from("report_orders").select("status").eq("id", data.order_id).maybeSingle<{ status: string }>();
      if (o && (CAP_STATUSES as readonly string[]).includes(o.status)) return null;
    }
    return { id: data.id, expiresAt: data.invite_expires_at, address: data.address, placeSlug: data.place_slug };
  } catch {
    return null;
  }
}

/** The person's place in the queue (1 = next), counting only people still waiting. */
export async function queuePosition(admin: SupabaseClient, createdAt: string): Promise<number> {
  const { count } = await admin
    .from("report_waitlist")
    .select("id", { count: "exact", head: true })
    .eq("status", "waiting")
    .lte("created_at", createdAt);
  return Math.max(1, count ?? 1);
}

/** How many people are waiting now (not yet invited). */
export async function waitingCount(admin: SupabaseClient): Promise<number> {
  try {
    const { count, error } = await admin.from("report_waitlist").select("id", { count: "exact", head: true }).eq("status", "waiting");
    return error ? 0 : count ?? 0;
  } catch {
    return 0;
  }
}

/**
 * Whether a rush place is free: fewer than RUSH.weeklyCap rush orders in any
 * seven days, counting the same states as the weekly cap. A count that fails
 * reads as "no place free" (unlike the weekly cap): a rush is a promise of
 * two days, and we would rather not make one we cannot check.
 */
export async function rushPlaceFree(admin: SupabaseClient, now: Date = new Date()): Promise<boolean> {
  const since = new Date(now.getTime() - WEEK_MS).toISOString();
  const { count, error } = await admin
    .from("report_orders")
    .select("id", { count: "exact", head: true })
    .eq("rush", true)
    .in("status", [...CAP_STATUSES])
    .gte("created_at", since);
  if (error || count === null) return false;
  return count < RUSH.weeklyCap;
}
