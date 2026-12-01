import { test } from "node:test";
import assert from "node:assert/strict";
import { renderEmail } from "../email";

// 1 December 2026 test order: a full refund reached only our inbox. The buyer now gets one email saying how much
// went back to the card, sales tax included.
test("the refund email says how much went back and to which report", async () => {
  const r = await renderEmail({ template: "report-refunded", props: { address: "1 Test Street, Philadelphia, PA 19147", amount: "$214.92", testMode: true } });
  assert.match(r.subject, /refunded your house report/);
  assert.match(r.text, /\$214\.92/);
  assert.match(r.text, /1 Test Street/);
  assert.match(r.text, /test-mode order/);
  assert.match(r.text, /5 to 10 business days/);
});
