# Turnaround promise and buyer emails

Decided by Kyle on 29 November 2026 (decision card, thread "Set turnaround promise and buyer emails"):

- **Standard:** the report within **5 working days** of the card being saved (was 10). Buyers usually have 7 to 10 calendar days to inspect; Pennsylvania's standard form gives 10 when the box is blank. 10 working days is two calendar weeks.
- **Rush:** within **2 working days** for **$99** more, at most **2 rush orders in any seven days**. The fee is charged only if the report is ready on or before the rush date. Late, it is dropped without the buyer asking, and the delivered email says so.
- Working days: Monday to Friday, US Eastern, without US federal holidays (`src/lib/payments/turnaround.ts`).
- Every number lives in `src/lib/payments/catalog.ts` (`REPORT.deliveryDays`, `RUSH`). Pages, Terms, Stripe's card page and emails read it; never type a number of days.

Why 5 and 2 are safe: the launch rehearsal built a modelled block's readings in about 5 minutes plus a 2.3 h what-if study on THE-COW, and a new place adds about 4.5 h of flood runs (thread "Run reports on cloud GPUs automatically", 29 Nov estimate). The real limit is the person reading every report, which the weekly cap (10) and the rush cap (2) protect.

## Switching rush on

1. In Stripe (test first): add a Price of **$99.00 USD** on the report's product (same tax code), tax behaviour exclusive.
2. Set `STRIPE_PRICE_RUSH` to its id and `RUSH_ENABLED=true` in Vercel. Without both, no page offers rush and the order route refuses it.
3. `deliver` checks the Stripe Price equals `RUSH.priceCents` before charging, as it does for the report.

## The emails

| # | Email | When | Sent by | Unsubscribe stops it? |
|---|---|---|---|---|
| 1 | Order received (`report-order-received`) | card saved | webhook (`notify.ts`) | no |
| 2 | We have started (`report-in-progress`) | `report-order.ts start` (the order runner calls it) | `notifyStarted` | no |
| 3 | We are late (`report-running-late`) | working day after a missed promise, or by hand with a new date | lifecycle | no |
| 4 | Ready (`report-delivered`) | charge goes through | webhook / `deliver` | no |
| 5 | Payment needed (`report-payment-needed`) | declined card | `deliver` | no |
| 6 | Was it useful? (`report-feedback`) | delivered + 7 days | lifecycle (or `report-order.ts feedback`) | no (one ask) |
| 7 | A month with your report (`report-checkin`) | delivered + 30 days | lifecycle | yes |
| 8 | Know someone buying? (`report-referral`) | delivered + 45 days, not refunded | lifecycle | yes |
| 9 | Storm alert (`report-storm-alert`) | Storm Ahead rise to Watching or Preparing, per the buyer's alert choice | automatic: CHI `watch.py once --dispatch` -> `lifecycle.ts storm-place` (or `storm` by hand) | profile alert settings; also needs `STORM_ALERTS_SEND` |
| 10 | Report updated (`report-updated`) | by hand | `report-order.ts update` | corrections always go |
| 11 | Free updates end in a month (`report-updates-ending`) | delivered + 335 days | lifecycle | yes, and "no more updates" |

Rules the code enforces (`src/lib/lifecycle/schedule.ts`, tested in `schedule.test.ts`):

- Each email goes **once**: its key is written to `email_log` (migration 0018) and the sender skips logged keys.
- Each timed email has a **window** (feedback 7-21 days, check-in 30-44, referral 45-60, updates ending 335-350, late notice up to 14 days). Past it, it is never sent, so turning the sender on never floods old buyers.
- A late notice waits for a working day, when a person can answer.
- The referral ask carries **no reward and no per-buyer code** (RESPA treats an inspection as a settlement service; referral thread, legal/08 Q7) and no review ask (FTC 16 CFR 465). It links the plain sample page with campaign tags.
- Check-in, referral and updates-ending carry an unsubscribe link and RFC 8058 one-click headers (`/api/email/unsubscribe`, signed with `EMAIL_LINK_SECRET`; `profiles.email_lifecycle_opt_out`).

## Running it

```bash
npx tsx scripts/lifecycle.ts due                       # dry run: what is due today
npx tsx scripts/lifecycle.ts due --send                # sends only if LIFECYCLE_SEND=true and RESEND_API_KEY are set
npx tsx scripts/lifecycle.ts late <order> "Thursday, December 3" "why, one sentence" [--send]
npx tsx scripts/lifecycle.ts storm <order> watching flood "Flash Flood Watch until 8 PM EST Tuesday" "NWS Mount Holly" <weather.gov url> <product-id> ["what the report shows"] [--send]
npx tsx scripts/render-lifecycle.ts [out-dir]          # every email with sample content, to HTML and text
```

**Storm alerts are automatic but closed** (CHI D72). Storm Ahead's watcher, run with `--dispatch`, hands every rise for a modelled place to `lifecycle.ts storm-place <w,s,e,n> ...`, which alerts each delivered order whose house lies in that box. They send only when `LIFECYCLE_SEND=true` **and** `STORM_ALERTS_SEND=true`. CHI D59 keeps `STORM_ALERTS_SEND` off until a season of the silent log is read, the lawyer has answered the Storm Ahead questions, and Kyle says so. The email opens with the official line and keeps Storm Ahead's word rules (`storm-words.test.ts`).

The daily cron (`vercel.json`, 14:00 UTC = 9 AM Eastern) calls `/api/cron/lifecycle` with `Authorization: Bearer $CRON_SECRET`. It is a dry run until `LIFECYCLE_SEND=true`, and mails the inbox (`WAITLIST_NOTIFY_EMAIL`) a summary of what was due.

New settings: `EMAIL_LINK_SECRET` (32+ random characters), `CRON_SECRET`, `LIFECYCLE_SEND`, `STORM_ALERTS_SEND`, `RUSH_ENABLED`, `STRIPE_PRICE_RUSH`. On THE-COW, the same switches go in CHI `private/runner.env` for the watcher's dispatch. Apply migration **0018** before or with the merge: the account page, order route and order emails read its columns.
