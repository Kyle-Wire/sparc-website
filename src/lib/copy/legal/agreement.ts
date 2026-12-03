import { STORM_AHEAD_YEAR, type LegalContext } from "./context";
import { LIABILITY_CAP } from "./terms";
import { AGREE_STATEMENT } from "@/lib/payments";

// Report Purchase Agreement: what a buyer accepts with the tick box on
// /report/buy. From the legal pack's draft v0.3 (project files
// legal/02-report-purchase-agreement.md, 2 December 2026), attorney notes
// taken out. Price, days, rush and lot fees come from the catalog. The box is
// written as "if your order includes a box", because the order page does not
// sell one today; its ship time (5 working days after the report) is on Kyle's
// approve list (legal/15).

export const BOX_SHIP_DAYS = 5;

export function agreementText(c: LegalContext): string {
  const extras: string[] = [];
  if (c.lots) extras.push(`A lot over 2 acres costs more, because it gets a flood and wind model of its own: ${c.lots}, plus any sales tax on it, charged with the report. We do not offer reports for lots over 100 acres. If we find the lot is smaller than you told us, we charge the smaller lot's price, and we never charge a larger one without asking you first.`);
  if (c.rush) extras.push(`When rush is offered on the order page, you may choose it: we aim to deliver within ${c.rush.days} working days, for ${c.rush.fee} more plus any sales tax, charged with the report. If we miss the rush date, we do not charge the rush fee.`);
  return `
This is the agreement you accept with the tick box when you order a report. The [Terms of Service](/terms) also apply; this agreement wins where the two differ.

## The short version {#short}

- You order a SPARC Labs Field Kit report for one property. It costs ${c.price} plus any sales tax.
- We save your card when you order and charge it once, when your report is ready. Nothing renews.
- We deliver within ${c.days} working days. If we are late, you can cancel and pay nothing.
- You can cancel free at any time before delivery.
- If the report is materially wrong, you get a full refund. If we are unsure, you get the refund.
- Mistakes are corrected free, forever. For 12 months you also get free updates when our models or evidence change a finding in your report.
- Storm Ahead, our storm watch for the home, is free for your first year. After that it is ${STORM_AHEAD_YEAR} a year, only if you choose it.
- The report is environmental screening made for you and your decision. Nobody visits the house. It is not engineering, geology, surveying or a design, and no one signs it as a licensed professional. It does not replace a home inspection, an engineer, a geologist, a surveyor, an insurer or an official flood determination.

## 1. The order {#order}

This agreement is between you and SPARC Labs LLC. You order a report for the property address you give us. You do not need to own the property. We make the report from open public data, our models, and the answers you give on the order form. We do not visit the property and we do not need the owner's permission to study public data about it.

## 2. What you get {#what-you-get}

For the property you name:

- **The report**, a PDF in your account, covering the hazards listed on the order page for your address. Each finding gives the modeled result, its range, the storm or conditions it applies to, and its evidence level.
- **Your house marked on your maps.** Sample reports never mark a house. Yours does.
- **The package:** print-ready maps, an offline atlas you can open without the internet, and the data files, in your account. If your order includes a box, it holds a drive with the same files and is shipped to the US address you give.
- **A list of what to check at the house and who can check it.**
- **Corrections and updates** as set out in section 10.
- **Storm Ahead for 12 months**, at no charge, as set out in [section 4A of the Terms of Service](/terms#storm-ahead).

Before we start, we check what our models can cover at your address. If a section cannot be made there, we tell you before you are charged, the report says so, and you may cancel.

## 3. What the report is {#what-it-is}

It is environmental screening: our models, run on open data, showing how water, heat, ground and wind behave around this home under the conditions the report states. Our methods and our test results are published on our site for anyone who wants them.

Every finding carries an evidence level. The first page says in plain words what the report is and is not. The back pages explain the levels and list the level of each finding. Unless a finding says it was compared with a measurement at your property, it was not. A note appears beside a number only when something about that number is unusual.

## 4. What the report is not {#what-it-is-not}

- **Not a home inspection.** We do not examine the building, its structure, roof, or its plumbing, electrical, heating or other systems. It is not a home inspection under Pennsylvania's Home Inspection Law and does not meet an inspection clause in your agreement of sale. Get a home inspection as well.
- **Not engineering, geology or surveying.** It is not an engineering study, a geotechnical or sinkhole investigation, a land survey or an elevation certificate. Where the report gives a satellite reading of ground movement, it gives the measurement. A licensed geologist or geotechnical engineer is the person to say what causes it and what it means for the building. SPARC Labs does not offer or practice engineering, geology, land surveying or landscape architecture, and nothing in the report is signed or sealed by a licensed professional.
- **Not an official flood determination.** It does not say whether a lender will require flood insurance.
- **Not an appraisal or an insurance quote.** It does not value the home or price a policy.
- **Not a forecast.** It shows what our models show in stated storms and conditions, not what will happen or when.
- **Not a design.** The What If page in your package lets you sketch projects on your lot and compare what our models show. A sketch, or anything you download from it, is not a design, a plan or a drainage design, and is not enough to build from ([Terms of Service, section 4B](/terms#what-if)).
- **Not advice to buy or not to buy.** That decision is yours.

## 4A. What you acknowledge {#acknowledge}

By ordering, you confirm that you understand sections 3 and 4: the report is environmental screening from our models and public data, nobody visits the house, and no result was measured at the house unless the report says so. You agree not to use the report, or present it to anyone, as a home inspection, an engineering, geology or survey report, an appraisal or a design. Where the report says a licensed professional should look at something, ask one before you act on it.

## 5. Your part {#your-part}

- Give us the correct address and check it on the confirmation screen.
- Answer the order form's questions about the house (for example first-floor height and whether the basement is finished) as well as you can, or choose "I don't know". We do not check these answers. The report prints them as yours, beside the findings that use them. If an answer is wrong, those findings may be wrong too. Tell us at any time and we redo them at no charge.
- Tell us your inspection or decision deadline. We tell you before your card is saved whether we expect to meet it.

## 6. Price and payment {#price}

The price is ${c.price} for one report on one property, plus any sales tax, shown before you confirm. The report is a single purchase and nothing renews.${extras.length ? "\n\n" + extras.join("\n\n") + "\n\n" : " "}Storm Ahead is free for your first year and we take no payment for it with this order. After that year it costs ${STORM_AHEAD_YEAR} a year plus any sales tax, only if you choose it then. Your saved card is never charged for Storm Ahead unless you choose it.

**Card authorization.** When you order, our payment processor, Stripe, saves your card. By placing the order you authorize SPARC Labs LLC to charge that card once, for the price and tax shown, when your report is ready. We email you when we charge it. If the charge fails, we email you a link to pay, and the report is released when payment goes through. We never see or store your full card number.

## 7. Timing {#timing}

We deliver the report to your account within ${c.days} working days of your order. Working days are Monday to Friday, US Eastern time, except US federal holidays. If your order includes a box, it ships within ${BOX_SHIP_DAYS} working days after the report. If we cannot meet the report date, we email you before it runs out with a new date, and you may cancel and pay nothing or tell us to keep going. If the box will be late, we tell you before its date passes. You may wait, or cancel and get a full refund. You keep the report in your account.

If you told us a deadline and we said we expected to meet it, and we then miss it, you may cancel and pay nothing.

## 8. Canceling {#canceling}

You may cancel at any time before the report is delivered, from your account or by email. You pay nothing. We then delete the saved card authorization.

## 9. Refunds {#refunds}

After delivery, the [Refund and Correction Policy](/refunds) applies. In summary:

- You get a **full refund** if the report is materially wrong about what it says it describes.
- **If we are unsure whether it is, you get the refund.**
- We decide within 5 working days of your message.
- You keep the report, and we send the corrected version as well.

A finding you dislike, or a later storm that turns out differently from a modeled storm, is not by itself a material error. Nor is a finding that is off only because an answer you gave us was wrong. But if you think our form or our report misled you, tell us. When we are unsure, we refund.

## 10. Corrections and updates {#updates}

- **Corrections are free, forever.** When we find a mistake in a report we delivered, we tell you in the first line of an email and put a corrected version in your account.
- **Updates are free for 12 months after delivery.** If a change to our models, a new test against measurements, a new hazard we add, or a major storm on public record changes a finding in your report within those 12 months, we send you an updated version.
- **Versions.** Every report has a version number. The first page of a new version says what changed and why. Older versions stay in your account. Nothing is replaced silently.
- **Email.** Correction notices are about something you bought, so we send them even if you unsubscribe from other email. You can turn off update emails at any time.

After 12 months we still send corrections. We may offer continued updates as a paid option, which you would have to choose. Nothing converts on its own.

Storm Ahead is separate from updates. It is free for your first year, then ${STORM_AHEAD_YEAR} a year if you choose it, and it stops by itself if you do not ([Terms of Service, section 4A](/terms#storm-ahead)).

## 11. Using and sharing your report {#sharing}

The report is yours to keep and print. You may show it to people helping you decide, such as your agent, your home inspector and your family.

It is prepared for you, and anyone buying the home with you, for your own decision about this one property, and your copy says so. It is not written for a lender, insurer, seller, agent, appraiser, later buyer or anyone else. They may read it, but they may not rely on it, and sharing it does not make us responsible to them. If you share it, share the whole report, including the back pages. If someone else needs to rely on a report, they can ask us, and we may agree in writing, or they can order their own.

You may not resell the report, post it on a public website, use it to build a competing product or dataset, or remove its credits, labels or footers. The open data behind it stays under its own licenses, listed on the [data sources](/data) page, and nothing here limits rights those licenses give you.

## 12. What we stand behind, and the limits {#limits}

We stand behind our work as set out in [section 9 of the Terms of Service](/terms#promises): reasonable care, published methods, numbers that match our records, and mistakes fixed free.

The limits in [section 10 of the Terms of Service](/terms#liability) apply to this agreement. In particular, as far as the law allows, our total liability for a report is limited to ${LIABILITY_CAP} or the amount you paid if that is more, and we are not liable for a lost purchase, a change in price, or work done on a home. Those limits do not apply to fraud, deliberate wrongdoing, gross negligence or recklessness, bodily injury, or rights the law says cannot be limited.

## 13. The box {#box}

If your order includes a box, the drive and prints are goods we ship to the US address you give. If the box arrives damaged or the drive does not work, tell us within 30 days of arrival and we replace it free. If a box is lost in the post, we send another once. Every file on the drive is also in your account.

## 14. The costs section {#costs}

Where a report includes a costs section, the repair figures are ranges for one modeled storm, read from published federal damage curves and your answers on the order form. They are not a contractor's estimate, an adjuster's estimate, or an appraisal. The insurance figures are what other homes paid according to federal records. They are not a quote, and only a licensed insurance agent can quote a policy. A program or price range we name is correct as of the date printed beside it. We have no connection with any program, insurer or contractor we name, and we cannot say whether you would qualify.

## 15. Your acceptance {#acceptance}

By ticking the box on the order page and placing your order, you accept this agreement. The box reads: "${AGREE_STATEMENT}" We store the time, the version of this agreement, and the sentence you ticked.
`;
}
