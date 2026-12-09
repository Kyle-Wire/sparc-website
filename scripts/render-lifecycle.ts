// Render every buyer lifecycle email with sample props to HTML (and plain
// text) for review: npx tsx scripts/render-lifecycle.ts [out-dir]
// Default out-dir: emails/preview/ (git-ignored). Nothing is sent.

import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { renderEmail, type EmailTemplate } from "../src/lib/email";
import { STEPS } from "../src/lib/house/progress";

const site = "https://sparclabs.co";
const acct = `${site}/account/reports`;
const unsub = `${site}/email/unsubscribe?u=…&t=…`;
const address = "1200 Example St, Philadelphia, PA 19147";

const SAMPLES: { file: string; when: string; email: EmailTemplate }[] = [
  { file: "01-order-received", when: "Card saved", email: { template: "report-order-received", props: { address, amount: "$149", deliveryDays: 2, accountUrl: acct, readyBy: "Wednesday, December 2", deadline: "Friday, December 4", tight: false, rushFee: "$99" } } },
  { file: "02-in-progress", when: "Work starts", email: { template: "report-in-progress", props: { address, readyBy: "Wednesday, December 2", rush: true, accountUrl: acct, steps: STEPS.map((s) => ({ label: s.label, what: s.what })) } } },
  { file: "03-running-late", when: "Working day after a missed promise", email: { template: "report-running-late", props: { address, promisedBy: "Wednesday, December 2", newDate: "Thursday, December 3", reason: "The flood run for your block needed a second pass after a person checked it.", rush: true, deadline: "Friday, December 4", accountUrl: acct } } },
  { file: "04-delivered", when: "Charged, report unlocked", email: { template: "report-delivered", props: { address, accountUrl: acct, amount: "$160.92", receiptUrl: "https://pay.stripe.com/receipts/…", rushDropped: "$99", updatesUntil: "December 3, 2027" } } },
  { file: "05-feedback", when: "Delivered + 7 days", email: { template: "report-feedback", props: { firstName: "Sam", deliveredOn: "December 3" } } },
  { file: "06-checkin", when: "Delivered + 30 days", email: { template: "report-checkin", props: { firstName: "Sam", address, deliveredOn: "December 3", updatesUntil: "December 3, 2027", accountUrl: acct, surveyUrl: `${site}/report/survey/…`, unsubscribeUrl: unsub } } },
  { file: "07-referral", when: "Delivered + 45 days", email: { template: "report-referral", props: { firstName: "Sam", shareUrl: `${site}/report/sample?utm_source=email&utm_medium=lifecycle&utm_campaign=referral-ask`, unsubscribeUrl: unsub } } },
  { file: "08-storm-alert", when: "Field Station stage (per alert choice)", email: { template: "report-storm-alert", props: { address, stage: "watching", hazard: "flood", headline: "Flash Flood Watch until 8 PM EST Tuesday", issuedBy: "NWS Mount Holly", officialUrl: "https://forecast.weather.gov/…", reportLine: "In the 100-year, 1-hour design storm, water stood about 1 ft (0.3 m) deep on the street side of the house, range 7.9 to 16 in.", sectionUrl: acct, preferencesUrl: `${site}/account/profile` } } },
  { file: "09-report-updated", when: "By hand, when a finding changes", email: { template: "report-updated", props: { address, accountUrl: acct, version: "1.1", kind: "change", whatChanged: "Our heat model's night-time air temperature was rechecked against street sensors, and the warm-night figure for your block moved down by 0.4 °C.", updatesUntil: "December 3, 2027" } } },
  { file: "10-updates-ending", when: "Delivered + 335 days", email: { template: "report-updates-ending", props: { address, endsOn: "December 3, 2027", versionsSent: 1, accountUrl: acct, unsubscribeUrl: unsub } } },
];

async function main() {
  const out = resolve(process.argv[2] ?? "emails/preview");
  await mkdir(out, { recursive: true });
  const index: { file: string; when: string; subject: string }[] = [];
  for (const s of SAMPLES) {
    const r = await renderEmail(s.email);
    await writeFile(resolve(out, `${s.file}.html`), r.html, "utf8");
    await writeFile(resolve(out, `${s.file}.txt`), `Subject: ${r.subject}\n\n${r.text}`, "utf8");
    index.push({ file: s.file, when: s.when, subject: r.subject });
    console.log(`✓ ${s.file}  ${r.subject}`);
  }
  await writeFile(resolve(out, "index.json"), JSON.stringify(index, null, 2), "utf8");
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
