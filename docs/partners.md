# The partner program

Thread "Build a referral partner program", 29 Nov 2026. Plan page and outreach kit: project files `partners/` (library section 02).

## The rule

We pay partners nothing, in money or in kind, and a partner's link changes nothing about a buyer's price or report. RESPA (12 CFR 1024.14) bans any thing of value for referring settlement-service business and lists inspections; Pennsylvania makes an inspector's referral fee to an agent an unfair trade practice (68 Pa.C.S. § 7505). Legal research (project files `legal/08`, question 7) found paying nothing is the safe structure. Open questions for the attorney: project files `partners/kit/04-lawyer-questions.md`.

So: no fees, credits, gifts, free reports, lunches, contests, leaderboards, discount codes or co-op advertising. Not for agents, inspectors, lenders, insurance agents, community groups or past buyers.

## How it works

| Piece | Where |
|---|---|
| Public page and application form (plain HTML form, honeypot, rate limit) | `src/app/partners/page.tsx`, `src/app/api/partners/apply/route.ts` |
| Rules, pledge, approved description, do-not-say list, codes, what partners see | `src/lib/partners/rules.ts` (tests `rules.test.ts`) |
| Tables: `partners`, `partner_visits`, `record_partner_visit()`, `report_orders.partner_id`, `.share_status_with_partner` | `supabase/migrations/0016_partners.sql` (tests `partners-sql.test.ts`) |
| Partner link `/r/<code>[?to=/report/sample]`: lands on /check by default, counts a visit, sets `sparc_ref` (httpOnly, Lax, 60 days), adds `utm_source=partner&utm_medium=referral&utm_campaign=<code>` | `src/app/r/[code]/route.ts` |
| Order page: "Suggested by" (plain text, only if the partner asked) and an unticked box to tell the partner the buyer's first name and ready date; the buyer turns it off from /account/reports | `src/components/partners/PartnerShare.tsx`, `src/app/report/buy/page.tsx`, `src/app/api/reports/[id]/partner-off/route.ts` |
| Order: partner read from the cookie (never the form), stored on the order | `src/app/api/reports/order/route.ts` |
| Partner's own page: link and consented first names and ready dates only. No counts, charts or exports (visits are counted for Kyle's `stats` only) | `src/app/account/partner/page.tsx`, `src/components/partners/PartnerDashboard.tsx` |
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

## 30 Nov 2026: checked against the legal research

Project files `legal/research2/C2-realestate.md`. Changes:

- Q7: the page leads with what partners may lawfully get (samples, a talk for any office, our handout with their QR, status with the buyer's tick, a named contact, early notice of new places) and one calm line: "Nobody is paid for recommending us, so your recommendation is yours." No "because the law says so". A buyer-only discount and list-price closing-gift purchases are allowed by the research but not built; the FAQ says "not today" and "planned once the attorney confirms".
- P2: the partner's name stays plain text on the buyer's own order page. No logo, link or public directory.
- P3: consent line is now "Tell [partner] when my report is ready. They will see my first name and the date only, not the report. I can turn this off at any time." Unticked; turned off with one button on /account/reports. The partner page has no counts, rankings, charts or exports.
- P4: talks offered to any office on the same terms; light refreshments at our own talk only (kit 02).
- P5: handouts stay SPARC-only.
- P7: "Because nobody is paid, there is no referral fee for you to disclose." Partners tell clients it is optional.
- P11: pledge version 2026-12-01 adds: nothing of value, optional, tell clients I am not paid, approved words only, we may end it, independent not our agent.
- P12: `DO_NOT_SAY` and `APPROVED_DESCRIPTION` in `rules.ts`, shown on /partners next to the pledge, and the approved description is in the handout footer and the office talk.
