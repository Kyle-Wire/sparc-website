/**
 * The lifecycle sender. Reads orders, asks schedule.ts what each is due,
 * builds each email and either lists it (dry run, the default) or sends it and
 * writes its key to email_log (migration 0018) so it never goes twice.
 *
 * Run from scripts/lifecycle.ts (by hand, or by the order runner) or the
 * daily cron route (src/app/api/cron/lifecycle). Sending needs
 * LIFECYCLE_SEND=true as well as the caller asking for it, so a deploy alone
 * never starts mailing buyers. Server only: it uses the service role.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { renderEmail, sendEmail, type EmailTemplate } from "@/lib/email";
import { SITE_URL } from "@/lib/brand";
import { formatDay } from "@/lib/payments/turnaround";
import { versionsByOrder, UPDATE_WINDOW_DAYS } from "@/lib/payments/versions";
import { logEmail } from "@/lib/payments/notify";
import { dueFor, keyFor, longDate, promiseFor, shortDate, stormAllowed, stormKey, type AlertStage, type LifecycleOrder, type TimedKind } from "./schedule";
import { oneClickUrl, referralShareUrl, unsubscribeUrl } from "./links";
import type { StormHazard } from "@/emails/report-storm-alert";
import { parsePlaceSlug } from "@/lib/place/coords";
import { convertText, type UnitSystem } from "@/lib/units";

export interface RunOpts {
  now?: Date;
  /** Ask to send. Still a dry run unless LIFECYCLE_SEND is "true". */
  send?: boolean;
  site?: string;
  env?: Record<string, string | undefined>;
  /** The post-report survey link, once the survey route exists (thread "Add funnel analytics and buyer survey"). */
  surveyUrl?: (orderId: string) => string | undefined;
  /** Only this order. */
  orderId?: string;
}

export interface Planned {
  orderId: string;
  kind: TimedKind | "storm";
  key: string;
  to: string;
  subject: string;
  test: boolean;
  sent: boolean;
  error?: string;
}

interface Row extends LifecycleOrder {
  user_id: string;
  address: string;
  test_mode: boolean | null;
  inspection_deadline: string | null;
}

const COLS = "id,user_id,address,status,rush,card_saved_at,created_at,delivered_at,test_mode,inspection_deadline";
const TEMPLATE: Record<TimedKind, EmailTemplate["template"]> = {
  running_late: "report-running-late",
  feedback: "report-feedback",
  checkin: "report-checkin",
  referral: "report-referral",
  updates_ending: "report-updates-ending",
};

/**
 * Storm alerts have a second switch. CHI D59 (Kyle, 24 Nov 2026): nothing from
 * Field Station goes to a buyer until a season of the silent log has been read,
 * the lawyer has answered the Field Station questions, and Kyle says so. So the
 * buyer emails (LIFECYCLE_SEND) can go live without storm alerts going live.
 */
export function stormSendingOn(opts: RunOpts): boolean {
  const env = opts.env ?? process.env;
  return sendingOn(opts) && env.STORM_ALERTS_SEND === "true";
}

export function sendingOn(opts: RunOpts): boolean {
  const env = opts.env ?? process.env;
  return opts.send === true && env.LIFECYCLE_SEND === "true" && Boolean(env.RESEND_API_KEY);
}

interface Buyer {
  email: string | null;
  firstName?: string;
  unsubscribed: boolean;
  updatesStopped: boolean;
  /** profiles.units (migration 0013): how numbers read in this buyer's emails. */
  units: UnitSystem;
  alerts: { alert_watching?: string | null; alert_preparing?: string | null } | null;
}

async function buyer(db: SupabaseClient, userId: string): Promise<Buyer> {
  const [{ data: u }, { data: prof }] = await Promise.all([
    db.auth.admin.getUserById(userId),
    db.from("profiles").select("display_name,email_lifecycle_opt_out,alert_watching,alert_preparing,units").eq("id", userId).maybeSingle<{ display_name: string | null; email_lifecycle_opt_out: boolean | null; alert_watching: string | null; alert_preparing: string | null; units?: string | null }>(),
  ]);
  const name = String(prof?.display_name ?? (u?.user?.user_metadata as { full_name?: string } | undefined)?.full_name ?? "").trim();
  return {
    email: u?.user?.email ?? null,
    firstName: name.split(/\s+/)[0] || undefined,
    unsubscribed: prof?.email_lifecycle_opt_out === true,
    updatesStopped: (u?.user?.app_metadata as { updates_opt_out?: boolean } | undefined)?.updates_opt_out === true,
    alerts: prof ?? null,
    units: prof?.units === "metric" ? "metric" : "us",
  };
}

async function updatesSent(db: SupabaseClient, o: Row): Promise<number> {
  const { data } = await db.storage.from("reports").list(o.user_id, { limit: 200 });
  const v = versionsByOrder((data ?? []).map((f) => f.name)).get(o.id) ?? [];
  return Math.max(0, v.length - 1);
}

async function build(db: SupabaseClient, kind: TimedKind, o: Row, b: Buyer, opts: RunOpts): Promise<{ email: EmailTemplate; unsub?: string }> {
  const site = opts.site ?? SITE_URL;
  const env = opts.env ?? process.env;
  const accountUrl = `${site}/account/reports`;
  const delivered = o.delivered_at ? new Date(o.delivered_at) : null;
  const yearOn = delivered ? new Date(delivered.getTime() + UPDATE_WINDOW_DAYS * 86_400_000) : null;
  const unsub = () => unsubscribeUrl(site, o.user_id, env);
  switch (kind) {
    case "running_late":
      return {
        email: {
          template: "report-running-late",
          props: {
            address: o.address,
            promisedBy: formatDay(promiseFor(o)),
            rush: o.rush === true,
            deadline: o.inspection_deadline ? formatDay(o.inspection_deadline.slice(0, 10)) : undefined,
            accountUrl,
            testMode: o.test_mode === true,
          },
        },
      };
    case "feedback":
      return { email: { template: "report-feedback", props: { firstName: b.firstName, deliveredOn: shortDate(delivered!) } } };
    case "checkin": {
      const u = unsub();
      return {
        unsub: u,
        email: {
          template: "report-checkin",
          props: { firstName: b.firstName, address: o.address, deliveredOn: shortDate(delivered!), updatesUntil: longDate(yearOn!), accountUrl, surveyUrl: opts.surveyUrl?.(o.id), unsubscribeUrl: u },
        },
      };
    }
    case "referral": {
      const u = unsub();
      return { unsub: u, email: { template: "report-referral", props: { firstName: b.firstName, shareUrl: referralShareUrl(site), unsubscribeUrl: u } } };
    }
    case "updates_ending": {
      const u = unsub();
      return {
        unsub: u,
        email: { template: "report-updates-ending", props: { address: o.address, endsOn: longDate(yearOn!), versionsSent: await updatesSent(db, o), accountUrl, unsubscribeUrl: u } },
      };
    }
  }
}

async function deliverOne(db: SupabaseClient, o: Row, kind: Planned["kind"], key: string, to: string, email: EmailTemplate, unsub: string | undefined, live: boolean, opts: RunOpts = {}): Promise<Planned> {
  const { subject } = await renderEmail(email);
  const p: Planned = { orderId: o.id, kind, key, to, subject, test: o.test_mode === true, sent: false };
  if (!live) return p;
  const oneClick = unsub ? oneClickUrl(opts.site ?? SITE_URL, o.user_id, opts.env ?? process.env) : undefined;
  const r = await sendEmail({ to, ...email, refId: key, unsubscribeUrl: oneClick, replyTo: process.env.WAITLIST_NOTIFY_EMAIL ?? undefined } as Parameters<typeof sendEmail>[0]);
  if (!r.ok) return { ...p, error: r.error };
  await logEmail(db, key, kind, o, r.id);
  return { ...p, sent: true };
}

/** Every timed email due now, sent or listed. */
export async function runLifecycle(db: SupabaseClient, opts: RunOpts = {}): Promise<Planned[]> {
  const now = opts.now ?? new Date();
  const live = sendingOn(opts);
  const since = new Date(now.getTime() - 400 * 86_400_000).toISOString();
  let q = db.from("report_orders").select(COLS).in("status", ["card_saved", "in_progress", "delivered"]).gte("created_at", since);
  if (opts.orderId) q = q.eq("id", opts.orderId);
  const { data: orders, error } = await q.returns<Row[]>();
  if (error) throw error;
  if (!orders?.length) return [];

  const { data: logged, error: logError } = await db.from("email_log").select("key").in("order_id", orders.map((o) => o.id));
  if (logError) throw new Error(`email_log unreadable (is migration 0018 applied?): ${logError.message}`);
  const sent = new Set((logged ?? []).map((r: { key: string }) => r.key));

  const out: Planned[] = [];
  const buyers = new Map<string, Buyer>();
  for (const o of orders) {
    let b = buyers.get(o.user_id);
    const peek = dueFor(o, { now, sent, unsubscribed: false, updatesStopped: false });
    if (!peek.length) continue;
    if (!b) {
      b = await buyer(db, o.user_id);
      buyers.set(o.user_id, b);
    }
    if (!b.email) continue;
    for (const d of dueFor(o, { now, sent, unsubscribed: b.unsubscribed, updatesStopped: b.updatesStopped })) {
      try {
        const { email, unsub } = await build(db, d.kind, o, b, opts);
        out.push(await deliverOne(db, o, d.kind, d.key, b.email, email, unsub, live, opts));
      } catch (e) {
        out.push({ orderId: o.id, kind: d.kind, key: d.key, to: b.email, subject: TEMPLATE[d.kind], test: o.test_mode === true, sent: false, error: (e as Error).message });
      }
    }
  }
  return out;
}

/** By hand, before the promise is missed: "we will be late", with an honest new date. Same key as the automatic notice. */
export async function sendLate(db: SupabaseClient, orderId: string, newDate: string | undefined, reason: string | undefined, opts: RunOpts = {}): Promise<Planned> {
  const { data: o, error } = await db.from("report_orders").select(COLS).eq("id", orderId).maybeSingle<Row>();
  if (error || !o) throw new Error(`No order ${orderId}.`);
  const b = await buyer(db, o.user_id);
  if (!b.email) throw new Error("The buyer's account has no email.");
  const key = keyFor("running_late", o.id);
  const { data: seen } = await db.from("email_log").select("key").eq("key", key).maybeSingle();
  if (seen) throw new Error("The late notice already went to this buyer.");
  const { email } = await build(db, "running_late", o, b, opts);
  if (email.template === "report-running-late") email.props = { ...email.props, newDate, reason };
  return deliverOne(db, o, "running_late", key, b.email, email, undefined, sendingOn(opts));
}

export interface StormInput {
  orderId: string;
  /** The NWS product id (its URN or VTEC), so each product alerts once per stage. */
  productId: string;
  stage: AlertStage;
  hazard: StormHazard;
  headline: string;
  issuedBy: string;
  officialUrl: string;
  /** One line from the order's evidence records for this hazard. */
  reportLine?: string;
}

/** A Field Station alert for one delivered order, if the buyer's profile allows that stage. */
export async function sendStorm(db: SupabaseClient, s: StormInput, opts: RunOpts = {}): Promise<Planned | { skipped: string }> {
  const { data: o } = await db.from("report_orders").select(COLS).eq("id", s.orderId).maybeSingle<Row>();
  if (!o) return { skipped: `no order ${s.orderId}` };
  if (o.status !== "delivered") return { skipped: `order is ${o.status}; alerts go to delivered reports` };
  const b = await buyer(db, o.user_id);
  if (!b.email) return { skipped: "no email on the account" };
  if (!stormAllowed(s.stage, b.alerts)) return { skipped: `the buyer turned ${s.stage} alerts off` };
  const key = stormKey(o.id, s.productId, s.stage);
  const { data: seen } = await db.from("email_log").select("key").eq("key", key).maybeSingle();
  if (seen) return { skipped: "already sent for this product and stage" };
  const site = opts.site ?? SITE_URL;
  const email: EmailTemplate = {
    template: "report-storm-alert",
    props: {
      address: o.address,
      stage: s.stage,
      hazard: s.hazard,
      headline: s.headline,
      issuedBy: s.issuedBy,
      officialUrl: s.officialUrl,
      // the record's line is metric; the email reads in the buyer's units (US unless their profile says metric)
      reportLine: s.reportLine ? convertText(s.reportLine, b.units) : undefined,
      sectionUrl: `${site}/account/reports`,
      preferencesUrl: `${site}/account/profile`,
      testMode: o.test_mode === true,
    },
  };
  return deliverOne(db, o, "storm", key, b.email, email, undefined, stormSendingOn(opts));
}

/** [west, south, east, north], as in CHI configs/places/<block>.json "box". */
export type Box = [number, number, number, number];

/** Whether an order's place ("lat,lon", src/lib/place/coords.ts) lies in a box. */
export function inBox(placeSlug: string | null, box: Box): boolean {
  const p = placeSlug ? parsePlaceSlug(placeSlug) : null;
  if (!p) return false;
  const [w, s, e, n] = box;
  return p.lon >= w && p.lon <= e && p.lat >= s && p.lat <= n;
}

/**
 * Field Station, automatic: a stage rose for a modelled place (CHI
 * tools/stormahead/watch.py once --dispatch). Alert every delivered order
 * whose house lies in that place's box, each once per product and stage, each
 * only if their profile allows that stage.
 */
export async function sendStormForPlace(db: SupabaseClient, box: Box, s: Omit<StormInput, "orderId">, opts: RunOpts = {}): Promise<(Planned | { orderId: string; skipped: string })[]> {
  const { data, error } = await db.from("report_orders").select("id,place_slug").eq("status", "delivered").not("place_slug", "is", null).returns<{ id: string; place_slug: string | null }[]>();
  if (error) throw error;
  const out: (Planned | { orderId: string; skipped: string })[] = [];
  for (const o of (data ?? []).filter((r) => inBox(r.place_slug, box))) {
    const r = await sendStorm(db, { ...s, orderId: o.id }, opts);
    out.push("skipped" in r ? { orderId: o.id, skipped: r.skipped } : r);
  }
  return out;
}

/** One plain-text summary for the inbox after a run that sent something. */
export function summary(rows: Planned[]): string {
  const lines = rows.map((r) => `${r.sent ? "SENT" : r.error ? "FAILED" : "would send"}  ${r.kind.padEnd(14)} ${r.test ? "[TEST] " : ""}${r.to}  ${r.subject}${r.error ? `  (${r.error})` : ""}`);
  return lines.length ? lines.join("\n") : "Nothing due.";
}

