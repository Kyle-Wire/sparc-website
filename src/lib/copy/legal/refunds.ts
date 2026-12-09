import { FIELD_STATION_MONTH, FIELD_STATION_YEAR, type LegalContext } from "./context";

// Refund and Correction Policy. From the legal pack's draft (project files
// legal/04-refund-and-correction-policy.md), on Kyle's decisions of 25
// November 2026: full refund when a report is materially wrong, a refund when
// we are unsure, corrections forever, updates for 12 months, Field Station free
// for a year and then only by choice. The internal steps and attorney notes
// are not published. The draft's 30-day "changed your mind" refund for a paid
// Field Station year is a proposal Kyle has not approved, so it is left out
// (legal/15); no paid Field Station year can be bought before late 2027.

export function refundsText(c: LegalContext): string {
  return `
This policy is part of the [Report Purchase Agreement](/terms/report). In short: you pay nothing until the report is ready, a report that is materially wrong is refunded in full, and when we are unsure, you get the refund.

## Before your report is delivered {#before}

You are not charged until your report is ready. Cancel at any time before delivery and you pay nothing. If we are late, you can cancel and pay nothing. If we cannot make the report for your property, you pay nothing.

## After delivery: when you get a full refund {#full-refund}

You get a full refund of the price (${c.price}) and tax if your report is **materially wrong about what it says it describes**. That includes:

- the wrong property, or your address confused with another;
- a number that does not match our own record for that number;
- a map, storm or condition that is mislabeled;
- a section the order page promised that is missing with no reason given;
- a finding that changes in a way that matters once we correct a mistake of ours.

**If we are unsure whether a report is materially wrong, we refund you.**

You keep the report. We also send you the corrected version.

## What is not, by itself, a reason for a refund {#not-a-reason}

- You dislike a finding, or it complicates a purchase.
- A later storm or summer turned out differently from a modeled one. The report is not a forecast.
- A finding moved within the range the report printed for it.
- An answer you gave on the order form was wrong. Tell us and we redo the affected findings free. If you think our form or report led you to the wrong answer, say so, and if we are unsure, we refund.

We will still talk it through with you, and explain the finding and its range.

## How to ask {#how-to-ask}

Write to [${c.email}](mailto:${c.email}) with your order email and what you think is wrong. There is no form and no deadline.

- A person answers within 2 working days.
- We decide within 5 working days of your message.
- Refunds go back to the card you paid with. Banks usually show them in 5 to 10 business days.

We never ask you to return anything, and we never argue you out of asking.

If you ordered a Spanish copy and a difference between it and the English report is material, that counts as materially wrong.

## Corrections: free, forever {#corrections}

When we find a mistake in a report we delivered, whoever finds it, we email you. The first line says what was wrong. A corrected version goes in your account, and the first page says what changed. This has no time limit.

## Updates: free for 12 months {#updates}

For 12 months after delivery, you get a new version at no charge when any of these changes a finding in your report:

- a new version of one of our models;
- a new test of a model against measurements that raises or lowers a finding's evidence level;
- a hazard we add to reports;
- a major storm that changes what is on public record for your block.

After 12 months, corrections continue. Updates may be offered as a paid option that you would have to choose. Nothing renews or converts on its own.

## Field Station: free for 3 months, then your choice {#storm-ahead}

Field Station is the home hub that follows your report. It watches the hazards we cover for that home: storms and flooding, heat, winter weather, wildfire and ground movement. The full terms are in [section 4A of the Terms of Service](/terms/full#storm-ahead).

- **The first 3 months are free** with your report. We take no card for them, so there is nothing to refund and nothing to cancel.
- **After that it is ${FIELD_STATION_MONTH} a month or ${FIELD_STATION_YEAR} a year, plus any sales tax, only if you choose it.** We email you before the free months end. If you do nothing, it stops and you owe nothing.
- **A plan you choose renews until you cancel, and you can cancel in one click** in your account at any time. It then runs to the end of the period you paid for.
- **Changed your mind on a yearly plan?** Cancel within 30 days of a yearly charge and we refund it in full. After that, we refund the full months you have not used.
- **If we let you down.** If Field Station missed a storm, a fire or another event it should have told you about, or we cannot tell whether it did, we refund what you paid for that period in full. The same rule as reports: when we are unsure, you get the refund.
- **Refunding your report does not end your free months**, unless you ask us to close your account.

Field Station is separate from report updates above. Updates change your report. Field Station keeps watch after the report and sends you messages when something is on the way.

## Versions {#versions}

Reports are numbered: v1.0 at delivery, v1.1 for a correction or changed finding, v2.0 when a hazard is added. Every version stays in your account.

## Card disputes {#disputes}

If something is wrong, please write to us first. We refund faster than a bank dispute can, and we would rather fix it with you.
`;
}
