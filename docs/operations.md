# Running the order book

**29 November 2026** (back-end review, sparc-website W2 to W21). What keeps watch on orders and money without a person looking, what it costs (nothing: no new paid service), and what Kyle sets up once. Read with [`payments.md`](payments.md) (how money moves) and [`report-ops.md`](report-ops.md) (making a report).

## Set up once

1. **Supabase:** paste `supabase/migrations/0022_ops_hardening.sql` into the SQL editor (after 0021 if the other branches are in; it is safe in any order and safe twice). Then `npm run db:status` with the service key: every migration with a check should read `applied`.
2. **Vercel → Environment Variables (Production, and Preview with test keys):**

   | Name | Value |
   |---|---|
   | `OPS_ALERT_EMAIL` | where alerts go (falls back to `WAITLIST_NOTIFY_EMAIL`) |
   | `CRON_SECRET` | 16+ random characters; Vercel sends it to the cron routes |
   | `RATE_LIMIT_SECRET` | 32+ random characters; hashes visitor IPs (falls back to the service key) |

3. **Stripe → Webhooks:** tick the dispute events listed in `payments.md`.
4. **Uptime:** point any free uptime checker at `https://sparclabs.co/api/health` (200 healthy; 503 when the database is not answering or, while checkout is on, when a launch-day switch below is not set).

## Launch day switches

Kyle, 8 December 2026. Before orders open to the public, in this order:

1. `LIFECYCLE_SEND=true` in Vercel (Production): buyers are told when a report runs late. Without it the late notice is only listed, never sent.
2. `CRON_SECRET` set in Vercel (16+ characters): without it the daily housekeeping and lifecycle crons are refused.
3. `RESEND_FROM` set to `SPARC Labs <hello@sparclabs.co>`, with sparclabs.co verified as a sending domain in Resend.
4. The weekly cap is the pause switch: `npx tsx scripts/waitlist.ts cap 0` stops new orders at once (the order page shows the waitlist; open invites can still order), `cap 10` opens them again. No deploy. Needs `supabase/migrations/0028_order_pause.sql` applied.
5. Place one live test order with your own card and confirm the webhook: the order reads **Ordered** in your account, and Stripe's Dashboard shows the event delivered (200) to `/api/stripe/webhook`. A wrong `STRIPE_WEBHOOK_SECRET` sends one ops email ("a signature did not verify").
6. Open `/api/health`: `ok`, `database`, `email`, `checkout`, `emailFrom`, `cronSecret`, `lifecycleSend` and `keyFitsEnvironment` all read `true`, and `stripe` reads `configured: true, mode: "live"`.

With a Stripe test key in Production, `ORDERS_OPEN=true` is ignored: only `ORDER_INVITE_EMAILS` can order, and health reads `keyFitsEnvironment: false` (`testKeyInProduction` in `src/lib/payments/catalog.ts`). Previews with test keys are not affected. Health does not compare the Stripe Price with the catalogue (it would call Stripe on every request); `deliver` checks that before every charge.

## What watches

| What | Where | When | Tells whom |
|---|---|---|---|
| Server errors on any page or route | `src/instrumentation.ts` (`onRequestError`) | as they happen | one JSON line in Vercel's logs; one ops email per route and error per 12 h |
| Webhook outcomes a person must see (`review`, `unknown_order`, `wrong_user`, `apply_failed`, any dispute not won) | `api/stripe/webhook` | as they happen | ops email, once per order and outcome per 12 h |
| `deliver` ending in anything but delivered or a declined card | `scripts/report-order.ts` | when it runs | ops email |
| Housekeeping (below) | `api/cron/housekeeping`, `vercel.json` | daily, 8:30 AM Eastern | ops email only when something needs a person |
| Orders promised within one working day, or late | the same cron (step 6 below) | daily, 8:30 AM Eastern | ops email listing the order ids, once a day while any is on the list |
| A webhook request whose signature does not verify | `api/stripe/webhook` | as it happens | one ops email per 12 h |
| A buyer's report file that will not open | `api/reports/[id]/download` | as it happens | ops email, once per order per 12 h; the buyer sees a page with the support address |
| Health | `api/health` | on request | the uptime checker |

The once-per-window memory is the `ops_alerts` table, so it holds across Vercel's instances.

## Daily housekeeping

`src/lib/ops/housekeeping.ts`. Each step is safe twice and one failing step does not stop the others.

1. Card pages left open a day become `abandoned`. (The card page itself closes after an hour, which is how long it holds a place in the week.)
2. Orders that never became a sale (`abandoned`, `cancelled`, `cannot_model`), quiet for 7 days: the Stripe Customer is deleted (and with it any saved card), and the address, house facts, note and inspection deadline are cleared. The row stays, so the weekly count and the funnel still add up.
3. Paid orders of a closed account, 120 days after payment: their address, house facts and report files are erased.
4. Orders in `charging` or `payment_failed`: a payment Stripe holds is recorded; a charge stuck 15 minutes with no payment, or an order paid twice, is emailed.
5. Request counters older than two days are swept.
6. Orders in `card_saved` or `in_progress` whose promised date (5 working days from the saved card, 2 for a rush) is within one working day, or past, are listed in an ops email. It runs on Vercel, so it still arrives when the PC that makes the reports is off. Nothing is sent to the buyer by this step, and with live keys test orders are left out.

## Money guards (W2, W5, W18)

- **One open pay link.** Its session id is on the order (`pay_session_id`). A new click closes the last one first; `deliver`, `cancel` and `cannot-model` close it before they act. If it turns out paid, nothing charges again.
- **Ask Stripe first.** Before charging the saved card, `chargeSavedCard` searches Stripe for a succeeded payment carrying this order's id and, if there is one, records it instead (`alreadyPaid`). Stripe's search can lag a minute behind, so the idempotency key on the charge is still the first guard.
- **The last place in the week.** The order is written, then `claim_report_capacity` takes its place under a database lock; the second of two buyers at the last place is sent to the waitlist. A card page opened in the last hour counts. With live keys, test orders never count.

## Buyers' data

- **Account closing** is self-serve under Settings, Delete account (type "delete"). Refused while an order is under way. Unsold orders go with their Stripe customer; paid orders stay as a money record, detached, until the 120-day erase. `src/lib/account/close.ts`.
- **What the buyer's browser can read** of their orders excludes `needs_review` and the provider's ids (column grants in 0022). A later migration that adds a column the buyer's pages read ends with `select public.grant_buyer_order_columns();`.
- **Visitor IPs** are never stored: the per-IP counter on the waitlist and the map's point lookups (`src/lib/request-count.ts`) keeps an HMAC of the IP for two days.

## Migrations

Pasted by hand so far, so Supabase's own migration history is out of step with the files (`TIER1_HANDOFF.md` A). `npm run db:status` asks the database what is there (read-only probes, plus `schema_marks` from 0022 on) and flags a gap. Every new migration ends with `insert into public.schema_marks (migration) values ('<file name without .sql>') on conflict do nothing;`. Once the history is repaired, `supabase db push` replaces the pasting.

## Left for later

- **Turnstile** on the waitlist form needs a (free) Cloudflare Turnstile site key; `src/lib/turnstile.ts` is ready for it.
- **A nonce Content-Security-Policy** (in place of `'unsafe-inline'` scripts) makes every page render per request; not worth it before there is something to steal on a page.
- **An email outbox** (so an email after a state change is never lost) belongs with the lifecycle emails branch (`email_log`, migration 0018).
- **Narrow credentials for cloud workers** belong with the cloud run queue (Climate Home Inspection PR 110, `sparc_worker`).
