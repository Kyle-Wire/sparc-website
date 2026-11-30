# The partner program

Thread "Build a referral partner program", 29 Nov 2026. Plan page and outreach kit: project files `partners/` (library section 02).

## The rule

We pay partners nothing, in money or in kind, and a partner's link changes nothing about a buyer's price or report. RESPA (12 CFR 1024.14) bans any thing of value for referring settlement-service business and lists inspections; Pennsylvania makes an inspector's referral fee to an agent an unfair trade practice (68 Pa.C.S. § 7505). Legal research (project files `legal/08`, question 7) found paying nothing is the safe structure. Open questions for the attorney: project files `partners/kit/04-lawyer-questions.md`.

So: no fees, credits, gifts, free reports, lunches, contests, leaderboards, discount codes or co-op advertising. Not for agents, inspectors, lenders, insurance agents, community groups or past buyers.

## How it works

| Piece | Where |
|---|---|
| Public page and application form (plain HTML form, honeypot, rate limit) | `src/app/partners/page.tsx`, `src/app/api/partners/apply/route.ts` |
| Rules, pledge, codes, what partners see | `src/lib/partners/rules.ts` (tests `rules.test.ts`) |
| Tables: `partners`, `partner_visits`, `record_partner_visit()`, `report_orders.partner_id`, `.share_status_with_partner` | `supabase/migrations/0016_partners.sql` (tests `partners-sql.test.ts`) |
| Partner link `/r/<code>[?to=/report/sample]`: lands on /check by default, counts a visit, sets `sparc_ref` (httpOnly, Lax, 60 days), adds `utm_source=partner&utm_medium=referral&utm_campaign=<code>` | `src/app/r/[code]/route.ts` |
| Order page: "Suggested by" (only if the partner asked) and an unticked box to let the partner see the buyer's first name and ready date | `src/components/partners/PartnerShare.tsx`, `src/app/report/buy/page.tsx` |
| Order: partner read from the cookie (never the form), stored on the order | `src/app/api/reports/order/route.ts` |
| Partner's own page: link, visits by day, delivered count, consented first names and ready dates | `src/app/account/partner/page.tsx`, `src/components/partners/PartnerDashboard.tsx` |
| Admin: list, approve (prints the note to send), decline, pause, resume, close, stats | `scripts/partners.ts` |
| Handout with the partner's QR | `marketing/src/partner.py` |
| Privacy wording (`#partners`, cookie) | `src/app/privacy/page.tsx` |

A paused or closed code still lands on the site but counts nothing and sets no cookie. Codes are never reused.

## Kyle's steps

1. Run migration 0016 in Supabase (after 0015: merge order is 93, 94, 96, 97, 99, 100, 101, migrations 0014 to 0020).
2. Optional: set `PARTNER_NOTIFY_EMAIL` (falls back to `WAITLIST_NOTIFY_EMAIL`) to get a note per application.
3. Approve with `npx tsx scripts/partners.ts approve <id>`, send the printed note yourself, then `python3 marketing/src/partner.py <code> && node marketing/src/render_partner.cjs` for their handout.

## Not built yet

- An email to the partner when a consenting client's report is delivered (the lifecycle email thread can add it; the data is `share_status_with_partner`).
- A professional pack (partners buying reports for clients or listings): waits on the attorney.
- A "Partner link" item in the account menu; the page is reached from the approval note.

## 30 Nov 2026: reframed

Kyle: leading with "we pay you nothing because the law says so" felt uninviting. The page now leads with what it does for clients (free address check, report inside the inspection window, forwardable summary) and for the professional (an answer for questions outside their job, being the one who raised it, disclosure questions, advice that is clearly theirs), then their workflow. The no-payment rule is unchanged: pledge line 5, the FAQ and the small print. Pledge version 2026-11-30. Links now land on /check.
