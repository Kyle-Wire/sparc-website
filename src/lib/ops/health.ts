/**
 * What /api/health reports (back-end review W4): whether the parts the order
 * book needs are there. Booleans and modes only, never a key or an id, so it
 * can be public: an uptime checker (any free one) watches the status code.
 *
 * Since 8 December 2026 it also says whether the launch-day switches are set
 * (docs/operations.md, "Launch day switches"). While checkout is on, any of
 * them false makes the page read not ok (503), like a database that does not
 * answer: buyers would be ordering with late notices, the crons or the
 * sender address not ready, or with a test key in production. With checkout
 * off they are reported and change nothing.
 *
 * Not here: whether the Stripe Price equals the catalogue. That needs a call
 * to Stripe on every request to a public page with nowhere to cache it; the
 * deliver step checks it before every charge (stripe.ts chargeSavedCard).
 */

import { isTestKey, testKeyInProduction } from "@/lib/payments/catalog";

export interface Health {
  ok: boolean;
  database: boolean;
  migration0022: boolean;
  stripe: { configured: boolean; mode: "test" | "live" | "none" };
  email: boolean;
  checkout: boolean;
  /** RESEND_FROM is set, and is not Resend's sandbox sender. */
  emailFrom: boolean;
  /** CRON_SECRET is set (16+ characters), so Vercel's crons (housekeeping, lifecycle) are let in. */
  cronSecret: boolean;
  /** LIFECYCLE_SEND is "true": buyers are told when a report runs late. */
  lifecycleSend: boolean;
  /** False only in production with a Stripe test key (catalog.ts testKeyInProduction): orders are then closed to the public. */
  keyFitsEnvironment: boolean;
  environment: string;
}

export function healthFrom(env: Record<string, string | undefined>, db: { reachable: boolean; marks: string[] }): Health {
  const key = env.STRIPE_SECRET_KEY;
  const checkout = env.CHECKOUT_ENABLED === "true";
  const from = (env.RESEND_FROM ?? "").trim();
  const launch = {
    emailFrom: from.length > 0 && !/@resend\.dev\b/i.test(from),
    cronSecret: (env.CRON_SECRET ?? "").length >= 16, // what cronAuthorised() accepts (cron-auth.ts)
    lifecycleSend: env.LIFECYCLE_SEND === "true",
    keyFitsEnvironment: !testKeyInProduction(env),
  };
  return {
    ok: db.reachable && (!checkout || Object.values(launch).every(Boolean)),
    database: db.reachable,
    migration0022: db.marks.includes("0022_ops_hardening"),
    stripe: { configured: Boolean(key && env.STRIPE_WEBHOOK_SECRET && env.STRIPE_PRICE_REPORT), mode: !key ? "none" : isTestKey(key) ? "test" : "live" },
    email: Boolean(env.RESEND_API_KEY),
    checkout,
    ...launch,
    environment: env.VERCEL_ENV ?? "local",
  };
}
