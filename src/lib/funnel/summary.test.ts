import { test } from "node:test";
import assert from "node:assert/strict";
import { dayRange, summarise, type OrderRow, type SurveyRow } from "./summary";

const order = (o: Partial<OrderRow>): OrderRow => ({
  status: "card_saved", created_at: "2026-11-20T15:00:00Z", card_saved_at: null, paid_at: null, refunded_at: null, test_mode: false, ...o,
});
const survey = (o: Partial<SurveyRow>): SurveyRow => ({
  useful: 4, recommend: null, changed: null, price_band: null, unclear: null, who_else: null, anything_else: null,
  quote_ok: false, created_at: "2026-11-25T15:00:00Z", ...o,
});

test("dayRange fills every day, gaps included", () => {
  assert.deepEqual(dayRange("2026-11-28", "2026-12-01"), ["2026-11-28", "2026-11-29", "2026-11-30", "2026-12-01"]);
});

test("the funnel: events for the top, orders for the bottom, test orders apart", () => {
  const s = summarise({
    since: "2026-11-20",
    until: "2026-11-22",
    daily: [
      { day: "2026-11-20", event: "visit", n: 300, visitors: 200 },
      { day: "2026-11-21", event: "visit", n: 150, visitors: 100 },
      { day: "2026-11-21", event: "address_check", n: 60, visitors: 50 },
      { day: "2026-11-22", event: "checkout_start", n: 6, visitors: 6 },
      { day: "2026-11-22", event: "waitlist_join", n: 2, visitors: 2 },
    ],
    orderPageVisitors: 30,
    orders: [
      order({ card_saved_at: "x", paid_at: "x" }),
      order({ card_saved_at: "x", paid_at: "x", refunded_at: "x", status: "refunded" }),
      order({ card_saved_at: "x", status: "cancelled" }),
      order({ status: "abandoned" }),
      order({ card_saved_at: "x", paid_at: "x", test_mode: true }),
    ],
    surveys: [],
    firstCounted: "2026-11-20",
    facets: [
      { event: "address_check", key: "found", value: "false", n: 7 },
      { event: "address_check", key: "found", value: "true", n: 53 },
    ],
  });
  assert.deepEqual(s.steps.map((x) => x.n), [300, 60, 30, 6, 3, 2]);
  assert.equal(s.steps[1].ofPrev, 20);
  assert.equal(s.steps[5].ofPrev, 66.7);
  assert.equal(s.steps[5].ofFirst, 0.7);
  assert.equal(s.steps[0].ofPrev, null);
  assert.deepEqual(s.side, { waitlist: 2, refunded: 1, cancelled: 1, cannotModel: 0, testOrders: 1, addressMisses: 7, notCovered: 0 });
  assert.deepEqual(s.series.map((d) => d.visitors), [200, 100, 0]);
});

test("survey: average, NPS and the newest comments", () => {
  const s = summarise({
    since: "2026-11-20", until: "2026-11-20", daily: [], orderPageVisitors: 0, orders: [], firstCounted: null,
    surveys: [
      survey({ useful: 5, recommend: 10, price_band: "150_249", anything_else: "Loved the map", quote_ok: true, created_at: "2026-11-26T00:00:00Z" }),
      survey({ useful: 4, recommend: 8, price_band: "150_249" }),
      survey({ useful: 2, recommend: 3, unclear: "The wind page", changed: "no" }),
    ],
  });
  assert.equal(s.surveys.n, 3);
  assert.equal(s.surveys.usefulAvg, 3.7);
  assert.equal(s.surveys.nps, 0);
  assert.deepEqual([s.surveys.promoters, s.surveys.passives, s.surveys.detractors], [1, 1, 1]);
  assert.deepEqual(s.surveys.priceBands, { "150_249": 2 });
  assert.equal(s.surveys.comments[0].text, "Loved the map");
  assert.equal(s.surveys.comments[1].text, "Unclear: The wind page");
});

test("no data: no percentages invented", () => {
  const s = summarise({ since: "2026-11-20", until: "2026-11-20", daily: [], orderPageVisitors: 0, orders: [], surveys: [], firstCounted: null });
  assert.ok(s.steps.slice(1).every((x) => x.ofPrev === null));
  assert.equal(s.surveys.nps, null);
  assert.equal(s.surveys.usefulAvg, null);
});
