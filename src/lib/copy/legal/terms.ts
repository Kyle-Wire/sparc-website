import { FIELD_STATION_MONTH, FIELD_STATION_YEAR, type LegalContext } from "./context";

// Terms of Service. From the legal pack's draft v0.3 (project files
// legal/01-terms-of-service.md, 2 December 2026), with the attorney notes and
// bracketed options taken out. Choices made for publishing, each on Kyle's
// approve list (legal/15): the liability cap is $1,500 or the price paid if
// more (about ten times the report price); the postal address is the city and
// the email until the LLC's mailing address is confirmed; Field Station has no
// separate, lower limit. A licensed Pennsylvania attorney has not yet read
// this text; the site does not say otherwise.

export const LIABILITY_CAP = "$1,500";

export function termsText(c: LegalContext): string {
  return `
These terms cover sparclabs.co and everything SPARC Labs LLC ("SPARC Labs", "we") offers through it. When you order a report, the [Report Purchase Agreement](/terms/report) also applies, and it wins where the two differ.

## 1. Who we are {#who}

SPARC Labs LLC, a Pennsylvania limited liability company, is an environmental screening company in Philadelphia, Pennsylvania. "SPARC Labs" on this site means SPARC Labs LLC. We build our own models of flood, heat, ground movement and wind, run them on open public data, and report what they show around a home. Contact: [${c.email}](mailto:${c.email}).

## 2. Using the site {#using}

You may use the site if you are 18 or older and able to make a contract. If you make an account, give us a real email address and keep your sign-in to yourself. Tell us if you think someone else has used your account.

## 3. The free tools {#free}

The place lookup and block maps on the site are free. They show public records and model results for a neighborhood. They are general information about a place. They are not a report on any one home, and we make no promises about them beyond taking reasonable care. We may change or withdraw a free tool at any time.

## 4. Reports {#reports}

A SPARC Labs Field Kit report is made to order for one property and costs ${c.price} plus any sales tax. The price, what you get, timing, cancellation, refunds, corrections and updates are in the [Report Purchase Agreement](/terms/report) and the [Refund and Correction Policy](/refunds). You accept that agreement when you tick the box and place an order, and we keep a record of the version you accepted and when.

## 4A. Field Station {#storm-ahead}

Field Station is the home hub that follows your report. It keeps the report's readings for your home in one place and watches the hazards we cover for that home: storms and flooding, heat, winter weather, wildfire and ground movement. It reads official feeds (the National Weather Service, the National Hurricane Center, river gauges, and the public wildfire and smoke feeds) and sends you a message when our system judges that something on the way may matter for the home in your report. It is extra information. It can miss an event, and it can be late. Which hazards it watches for your area is listed on the [Field Station page](/field-station), and a hazard is added there only when it is running. We run the service with reasonable care, and we will publish how it does, misses and false alarms included.

- **Free for the first 3 months.** Every report comes with Field Station for 3 months from the day your report is delivered, or from the day Field Station starts for your area, if that is later. We do not ask for a card for it.
- **After that, only if you choose it.** About 14 days before your free months end we email you. To continue, you pick a plan and enter a card: ${FIELD_STATION_MONTH} a month, or ${FIELD_STATION_YEAR} a year (20% less than monthly), plus any sales tax. If you do nothing, Field Station stops and you owe nothing. The free months never turn into a charge on their own.
- **A plan you choose renews until you cancel.** A monthly plan renews each month and a yearly plan each year, on the same card, until you cancel. We show the price and the renewal date before you confirm, email you a receipt each time, and email you about 30 days before each yearly renewal.
- **Cancel in one click.** You can cancel at any time from your account, online, with no call needed. Field Station then runs to the end of the period you paid for and stops, and nothing more is charged. Refunds are in the [Refund and Correction Policy](/refunds#storm-ahead).
- **The price.** If the price changes, we email you at least 30 days before it applies, and it applies only from your next renewal after that notice.
- **Text messages.** We send texts only if you give us a mobile number and tick a separate box for them. Reply STOP to end them at any time. Texts are about hazards near your home. We do not sell by text.
- **Outages.** If Field Station stops working for your area, or a feed it reads goes quiet, we say so on the Field Station page and email you as soon as we know, so you do not take silence for calm. We email you again when it is back.
- **The free months are covered too.** These terms apply to Field Station whether you paid for it or got it free with a report.
- **Official orders come first.** Every message opens with the official status and a link to it. When an evacuation order or warning from an official source covers your home, we show that order in the official's own words and add nothing of our own. We never tell you to stay, to leave later, or that an order does not apply to you. We do not carry every county's evacuation zones, so check your county's emergency page and sign up for its alerts; do not wait for us.
- **Wildfire.** Field Station shows where public feeds place a fire or satellite heat detections near your home, and the official fire weather products for your area. Those feeds can be hours old, a fire can move faster than any feed, and smoke or cloud can hide it from a satellite. Distance on our map is not safety. Any figure for the chance of a fire spreading is shown only after the model that makes it has passed its test, and it is labelled as our model's estimate.
- **What it is not.** Field Station is not an emergency warning service or an emergency alert service and does not replace the National Weather Service, your local emergency managers or an evacuation order. Follow official warnings first, always. Messages can be late or fail to arrive because of phone networks, email filters or outages, and a storm, a flood or a fire can do harm without our sending anything. Do not make a decision about your safety on the strength of a message from us, or the lack of one.

Section 5 applies to Field Station as it does to reports: it is screening from our models and public feeds.

## 4B. What If, the sketch tool {#what-if}

What If lets you draw a project, such as a rain garden, a French drain or a tree, on a model of a lot and see how our models' results change. The public version runs on a sample house. With a report, it runs on your own lot, and the flood part is offered only where its own check against our full flood model passes at your house.

- **It is an educational sketch tool.** It uses typical published values for things like soil, depth and size, which you can change. Changing them does not make the result a design.
- **It is not a design.** A What If result, picture, chart or download is not a design, a plan, a drawing, a drainage or grading design, or engineering or landscape architecture advice, and it is not enough to build from. Do not submit it for a permit or give it to a contractor as a plan.
- **Before you build anything,** have a licensed professional design it, call 811 at least three business days before any digging (Pennsylvania law), check your municipality's permit rules, keep rain gardens at least 10 feet from a below-ground basement (Philadelphia Water Department guidance), and do not send water onto a neighbor's land.
- **Results are modeled, not measured,** and say so beside the number. They are a way to compare options, not a promise of what a project will do.

Before you first use What If on your own lot, we ask you to confirm in one click that you understand this.

## 5. What our work is, and is not {#screening}

Our work is environmental screening. It shows how water, heat, ground and wind behave around a home under conditions we state, using models whose methods and test results we publish. It is built to help you ask better questions and decide with more information.

It is not a home inspection under Pennsylvania's Home Inspection Law or any other state's, and it does not meet an inspection clause in an agreement of sale. It is not an engineering or geological study, a land survey or elevation certificate, a flood zone determination, an appraisal, an insurance quote, or a forecast of what will happen. We do not visit the home or look at its structure or systems. We recommend that every buyer also gets a home inspection. Where you need a licensed professional, our report tells you which one to ask.

**No licensed professional services.** SPARC Labs LLC does not offer or practice engineering, geology, land surveying or landscape architecture, and nothing we provide is signed or sealed as the work of a licensed professional. In particular:

- **Ground movement** in a report is a measurement made from satellite radar, read by our published method and given with its range. It is not an opinion on soils, slopes, foundations, sinkholes or what causes the movement. A licensed geologist or geotechnical engineer is the person for that.
- **Flood depths** are our model's results for the storms the report names. They are not a drainage design, a flood study for a permit, a base flood elevation or a finding about the building.
- **Heat and wind** results describe the street and the air around the home. They are not a building energy assessment, a structural or wind-load analysis, or an ASCE 7 calculation.

**What you agree.** When you use a report, Field Station or What If, you agree that you understand what our work is and is not, that you will not use it or present it as any of the services listed in this section, and that where the report says a licensed professional should look at something, you will ask one before acting on it.

**No one pays us to be recommended, and we pay no one.** SPARC Labs pays no referral fees, commissions or gifts to real estate agents, home inspectors, lenders, insurers or contractors, and accepts none.

## 6. Fair use of the site {#fair-use}

Do not:

- break the law with the site, or use it to harass or harm anyone;
- present our results as something they are not, for example as an engineering finding or as certain when the report gives a range;
- collect our pages or data in bulk by automated means, or resell them;
- attack the site, probe it for weaknesses without our written consent, or get around a limit we set;
- order a report in order to stalk, threaten or defame a property's owner or occupants.

We may suspend an account that does any of these.

## 7. Who owns what {#ownership}

**Ours.** The site, our models, the report's text, maps, charts and design belong to SPARC Labs LLC. Our software is proprietary and no source code rights are granted.

**Yours to use.** A report you buy is licensed to you as set out in the [Report Purchase Agreement](/terms/report#sharing): keep it, print it and share it freely, but do not resell it, republish it as your own, or remove the credits and notices.

**Open data.** Our work is built on open data. The sources and their required credits are on the [data sources](/data) page and in each report. Those sources belong to their providers, and none of them endorses us.

**What you send us.** If you send feedback or ideas, we may use them to improve our work without owing you payment. We quote your words in public only with your written consent.

## 8. Privacy {#privacy}

The [privacy page](/privacy) says what we collect and why. In short: we collect what we need to make and deliver your report, we never sell it, and we never publish your report.

## 9. What we promise {#promises}

We promise that:

- we do our work with reasonable care and skill;
- a report is made with the methods we publish, and each number in it matches our own record for that number;
- when we find a mistake, we tell you and fix it at no charge, for as long as we are in business;
- we will not describe our results as more certain than they are.

**What we do not promise.** A model is a careful estimate, not a measurement. Unless the report says a result was compared with a measurement at your property, it was not. We do not promise that a modeled result matches what a future storm, summer or year will bring at the home. **Beyond the promises written in these terms and the Report Purchase Agreement, and as far as the law allows, we give no other warranties. This includes the implied warranties of merchantability and of fitness for a particular purpose.**

## 10. Limit of our liability {#liability}

**Please read this section. It limits what you can recover from us.**

- **Cap.** As far as the law allows, our total liability to you for everything connected with the site, a report or these terms is limited to ${LIABILITY_CAP}, or the amount you paid us for the report the claim is about if that is more. Your refund under our [refund policy](/refunds) comes on top of this.
- **Kinds of loss.** As far as the law allows, we are not liable for indirect or consequential losses, such as a lost purchase, a change in a property's price, or costs of work done on a home.
- **What we do not limit.** Nothing in these terms limits our liability for fraud, for deliberate wrongdoing, for gross negligence or recklessness, for death or bodily injury caused by our negligence, or for anything else the law does not allow us to limit. Nothing here takes away rights that consumer protection law gives you and that cannot be waived.

You decide what to do about a home. A report is one input to that decision, alongside your home inspection, your agent, your insurer and your own judgment.

## 11. If we disagree {#disputes}

Write to us first at [${c.email}](mailto:${c.email}). A person will answer within 2 working days, and most problems end there, usually with a correction or a refund. Please give us 30 days to put it right before going to court.

If that does not settle it, Pennsylvania law governs these terms, and any court case will be heard in the state or federal courts for Philadelphia County, Pennsylvania. Either of us may use small claims court where the claim qualifies. If you live in another state, you keep any consumer rights that state's law says cannot be taken away by contract.

We do not require arbitration, and we do not ask you to give up a jury trial or a class action.

## 12. Changes {#changes}

We may change these terms. The version in force when you placed an order is the one that applies to that order. For changes that affect an account you already hold, we will email you at least 14 days before they take effect.

## 13. The rest {#rest}

- These terms are between you and us. They give no rights to anyone else.
- If a court finds part of these terms cannot be enforced, the rest stays in force.
- These terms, the Report Purchase Agreement and the policies they name are the whole agreement between us about the site and reports.
- We may transfer our rights and duties to a company that takes over our business and keeps these promises. You may not transfer yours without our consent.
- If we do not enforce a term once, we may still enforce it later.
- We are not liable for delay caused by events outside our reasonable control, such as a power or network failure or a data provider's outage. The late-delivery right in the Report Purchase Agreement still applies.
- **Language.** These terms and the report are written in English. Any Spanish version is a translation provided for convenience. We always deliver the English report with it. If the two differ, the English version governs. If a difference in the Spanish copy is material, our refund rule applies.
- We send notices to the email on your account. Send notices to us at [${c.email}](mailto:${c.email}).
`;
}
