/**
 * What a buyer sees when a delivered report's file cannot be opened
 * (src/app/api/reports/[id]/download, Kyle, 8 December 2026). Every link to
 * that route is a plain link the browser follows, so the answer is a small
 * page, not JSON; and the person running the order book is told, because the
 * buyer has paid. Pure, so it is tested (download-failed.test.ts).
 */

import type { OpsAlert } from "../ops/alert";
import { COMPANY, EMAIL_PRIMARY } from "../brand";

export function downloadFailedPage(): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>The file could not be opened · ${COMPANY}</title>
</head>
<body style="font-family: system-ui, sans-serif; max-width: 34rem; margin: 15vh auto; padding: 0 1.25rem; line-height: 1.5;">
<h1 style="font-size: 1.4rem;">The file could not be opened.</h1>
<p>We could not open your report file just now. Please go back and try once more in a minute.</p>
<p>If it still does not open, write to <a href="mailto:${EMAIL_PRIMARY}">${EMAIL_PRIMARY}</a> and we will send it to you.</p>
<p><a href="/account/reports">Back to your reports</a></p>
</body>
</html>
`;
}

/** The ops alert: the order id and which file, never the buyer or the storage path. */
export function downloadFailedAlert(orderId: string, which: string, reason: string | undefined): OpsAlert {
  return {
    key: `download-failed:${orderId}`,
    subject: "A buyer could not open their report",
    lines: [
      `Order: ${orderId}`,
      `File: ${which}`,
      `Storage said: ${(reason ?? "no link came back").slice(0, 200)}`,
      "The buyer saw a page asking them to try again or write to us. Check the file is in the reports bucket: npx tsx scripts/report-order.ts show <order>",
    ],
  };
}
