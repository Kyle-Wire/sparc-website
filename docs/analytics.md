# Funnel counts and the buyer survey

Kyle, 29 November 2026: count visits, address checks, purchases and refunds, and ask buyers a short survey after the report, "so we know what to fix". Built cookie-free and on our own database: no paid tool, no sign-up.

## What is counted

| Event | Where it is recorded | Kept with it |
|---|---|---|
| `visit` | `FunnelBeacon` in the layout → `POST /api/funnel` | page path (no query, ids folded to `:id`), source (`direct`, `search`, a referring host, or `utm_source`) |
| `address_check` | `/api/geocode` | `found`, `precision` |
| `coverage_check` | `/api/coverage` (address-check thread) | `covered`, `verdict` |
| `checkout_start` | `/api/reports/order`, just before the card page | `invited` |
| `waitlist_join` | `/api/reports/waitlist`, on a new join | `tight` (wait likely misses the deadline) |
| `survey_open` | `/report/survey/<order>` | `again` |

Every row also has a `visitor` code: HMAC-SHA256 of (New York day, IP, user agent) keyed with `FUNNEL_HASH_SECRET` (or the service-role key when that is unset), cut to 16 hex characters. Same person same day = same code; it changes daily and cannot be reversed. No cookie, no browser storage, no account id, no address, no IP.

Not counted: bots (user-agent list in `events.ts`), browsers sending Global Privacy Control or Do Not Track, automated browsers (`navigator.webdriver`), `/hq` and `/api` pages.

**Orders, cards saved, payments and refunds are not copied into the event table.** The dashboard reads them from `report_orders` (`card_saved_at`, `paid_at`, `refunded_at`, `status`), which is the record of truth. Test-mode orders are left out and counted on their own.

To count something new from a route: `trackServerEvent("<event>", { small: "facts" }, req)` from `@/lib/funnel/track`. Add the event name to `EVENTS` in `events.ts` and to the check list in the migration. It never throws and runs after the response.

## The survey

`/report/survey/<order-id>?t=<token>`, no sign-in. The token is an HMAC of the order id (`SURVEY_LINK_SECRET`, or the service-role key), made by `surveyUrl(orderId)` in `@/lib/survey/link`. Linked from the 7-day feedback email (`scripts/report-order.ts feedback`) and from each delivered order on `/account/reports`. Opens only for delivered or refunded orders. One row per order in `report_surveys`; answering again replaces it.

Questions: how useful (1 to 5, the only required one), did it change a question or decision, what was unclear, what would you have paid (bands), would you suggest us (0 to 10), who else should have one, anything else, and consent to quote with first name and city. Rules from `business/17-reviews-and-consent.md`: ask every buyer, no reward, quote only with consent and the exact words.

## The dashboard

`/hq`, phone first. Signed-in accounts whose email is in `HQ_EMAILS` (comma-separated, Vercel env) only; anyone else gets "not found". Windows of 7, 30 or 90 days, New York days. Shows the funnel (visit → address search → order page → checkout → card saved → paid), visitors and searches a day (days before counting began are dashed, and the page says so), sources, top pages, and the survey (average usefulness, would-suggest score, price bands, newest comments with their quote consent).

Opening `/hq` also deletes event rows older than 400 days (`prune_funnel_events`).

## To switch on (Kyle)

1. Run `supabase/migrations/0019_funnel_and_survey.sql` in Supabase, after 0018 (merge order 93, 94, 96, 97, 99, 100, 101). It depends only on 0007.
2. In Vercel, set `HQ_EMAILS` to your sign-in email. Optional: `FUNNEL_HASH_SECRET` and `SURVEY_LINK_SECRET` (any long random strings); without them the service-role key is used.
3. Merge. Open https://sparclabs.co/hq on your phone and sign in.

This is the site's only analytics. Vercel Web Analytics and Speed Insights were removed on 30 Nov 2026: the legal pack (second pass, P10) found that third-party analytics, pixels and session replay are the risk under Pennsylvania's wiretap act (*Popa v. Harriet Carter Gifts*, 3d Cir. 2022), and this first-party count already covers what they gave us. Do not add a script that sends page activity to another company without a consent notice that the attorney has checked.
