/**
 * What /api/health reports (back-end review W4): whether the parts the order
 * book needs are there. Booleans and modes only, never a key or an id, so it
 * can be public: an uptime checker (any free one) watches the status code.
 */

import { isTestKey } from "@/lib/payments/stripe";

export interface Health {
  ok: boolean;
  database: boolean;
  migration0022: boolean;
  stripe: { configured: boolean; mode: "test" | "live" | "none" };
  email: boolean;
  checkout: boolean;
  environment: string;
}

export function healthFrom(env: Record<string, string | undefined>, db: { reachable: boolean; marks: string[] }): Health {
  const key = env.STRIPE_SECRET_KEY;
  return {
    ok: db.reachable,
    database: db.reachable,
    migration0022: db.marks.includes("0022_ops_hardening"),
    stripe: { configured: Boolean(key && env.STRIPE_WEBHOOK_SECRET && env.STRIPE_PRICE_REPORT), mode: !key ? "none" : isTestKey(key) ? "test" : "live" },
    email: Boolean(env.RESEND_API_KEY),
    checkout: env.CHECKOUT_ENABLED === "true",
    environment: env.VERCEL_ENV ?? "local",
  };
}
