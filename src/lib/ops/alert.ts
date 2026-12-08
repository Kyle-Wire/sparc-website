/**
 * Alerts to the person running the order book (back-end review W4, 29
 * November 2026). No paid error tracker: an email through the Resend account
 * the site already uses, to OPS_ALERT_EMAIL (falling back to the order inbox,
 * WAITLIST_NOTIFY_EMAIL), at most once per key per window so a resend storm
 * or a broken page sends one email, not hundreds. The window is kept in the
 * database (ops_alerts, migration 0022), so it holds across serverless
 * instances; before 0022 is applied every alert sends.
 *
 * Never throws: an alert is about something already wrong, and must not make
 * it worse. Order ids are ours (uuids); no buyer name, email or address goes
 * into an alert.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export const ALERT_WINDOW_HOURS = 12;

/** Outcomes of apply_payment_event that a person must look at. */
export const ALERT_OUTCOMES = new Set(["apply_failed", "review", "unknown_order", "wrong_user"]);

/** Whether a webhook or deliver outcome needs a person. Disputes do, unless won or closed as a warning. */
export function outcomeNeedsPerson(outcome: string): boolean {
  if (ALERT_OUTCOMES.has(outcome)) return true;
  return outcome.startsWith("dispute_") && !["dispute_won", "dispute_funds_reinstated", "dispute_warning_closed"].includes(outcome);
}

export interface OpsAlert {
  /** Groups repeats: the same key sends once per window. */
  key: string;
  subject: string;
  lines: (string | null | undefined | false)[];
}

export interface AlertDeps {
  admin?: Pick<SupabaseClient, "rpc"> | null;
  env?: Record<string, string | undefined>;
  fetchFn?: typeof fetch;
  hours?: number;
}

/**
 * A webhook request whose signature did not verify (Kyle, 8 December 2026).
 * One fixed key, so at most one email per window however many arrive, and
 * nothing from the request: it is unverified, and could be anyone's.
 */
export const BAD_SIGNATURE_ALERT: OpsAlert = {
  key: "webhook:bad-signature",
  subject: "Stripe webhook: a signature did not verify",
  lines: [
    "A request to /api/stripe/webhook failed the signature check and was refused (400).",
    "If this follows a change of keys, STRIPE_WEBHOOK_SECRET in Vercel is probably not the signing secret of this endpoint (Stripe Dashboard, Webhooks, the endpoint, Signing secret). Until it is, no card save or payment is recorded.",
    "A single one with no key change can be a stray request from the internet and needs nothing.",
  ],
};

export function alertBody(a: OpsAlert, env: Record<string, string | undefined>): { to: string; subject: string; text: string } | null {
  const to = env.OPS_ALERT_EMAIL || env.WAITLIST_NOTIFY_EMAIL;
  if (!to || !env.RESEND_API_KEY) return null;
  const where = env.VERCEL_ENV ? ` [${env.VERCEL_ENV}]` : "";
  return {
    to,
    subject: `[SPARC ops]${where} ${a.subject}`.slice(0, 200),
    text: [...a.lines.filter((l): l is string => typeof l === "string" && l.length > 0), "", `Alert key: ${a.key} (repeats are held back for ${ALERT_WINDOW_HOURS} h)`].join("\n"),
  };
}

/** Send one ops alert unless the same key went in the window. Resolves true when an email went. */
export async function opsAlert(a: OpsAlert, deps: AlertDeps = {}): Promise<boolean> {
  const env = deps.env ?? process.env;
  try {
    console.error(`[ops-alert] ${a.key}: ${a.subject}`);
    const body = alertBody(a, env);
    if (!body) return false;
    if (deps.admin) {
      const { data, error } = await deps.admin.rpc("ops_alert_due", { p_key: a.key.slice(0, 200), p_hours: deps.hours ?? ALERT_WINDOW_HOURS });
      // Before 0022 the function does not exist: send rather than stay silent.
      if (!error && data === false) return false;
    }
    const res = await (deps.fetchFn ?? fetch)("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from: env.RESEND_FROM ?? "SPARC Labs <hello@sparclabs.co>", to: [body.to], subject: body.subject, text: body.text }),
    });
    return res.ok;
  } catch (e) {
    console.error("[ops-alert] not sent:", e);
    return false;
  }
}
