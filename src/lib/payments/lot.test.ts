import { test } from "node:test";
import assert from "node:assert/strict";
import { LOT_BANDS, REPORT, lotBandFor, lotFeeCents, lotSizesEnabled } from "./catalog";
import { checkOrder } from "./order-input";

function form(o: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
}
const base = { address: "1 Main St, Town, PA", agree: "yes" };

test("the lot bands are Kyle's: $149 to 2 acres, $249 to 20, $449 to 100, none over (D85)", () => {
  assert.deepEqual(LOT_BANDS.map((b) => [b.band, b.maxAcres, b.feeCents === null ? null : REPORT.priceCents + b.feeCents]), [
    ["standard", 2, 14900], ["large", 20, 24900], ["estate", 100, 44900], ["too_large", null, null],
  ]);
  // The same edges as CHI tools/report/view.py SIZE_BANDS.
  assert.deepEqual([0.25, 2, 2.01, 20, 50, 100, 101].map(lotBandFor), ["standard", "standard", "large", "large", "estate", "estate", "too_large"]);
  assert.equal(lotFeeCents("large"), 10000);
  assert.equal(lotFeeCents(null), 0);
});

test("big lots are off until both Stripe prices are set", () => {
  assert.equal(lotSizesEnabled({}), false);
  assert.equal(lotSizesEnabled({ STRIPE_PRICE_LOT_LARGE: "p" }), false);
  assert.equal(lotSizesEnabled({ STRIPE_PRICE_LOT_LARGE: "p", STRIPE_PRICE_LOT_ESTATE: "q" }), true);
});

test("the order form's lot answer: normal by default, big only when offered, never over 100 acres", () => {
  const plain = checkOrder(form(base));
  assert.ok(plain.ok && plain.value.lotBand === "standard");
  assert.deepEqual(checkOrder(form({ ...base, lot: "large" })), { ok: false, error: "lot_unavailable" });
  const big = checkOrder(form({ ...base, lot: "estate" }), undefined, false, true);
  assert.ok(big.ok && big.value.lotBand === "estate");
  assert.deepEqual(checkOrder(form({ ...base, lot: "too_large" }), undefined, false, true), { ok: false, error: "lot_too_large" });
  assert.deepEqual(checkOrder(form({ ...base, lot: "huge" }), undefined, false, true), { ok: false, error: "lot" });
});
