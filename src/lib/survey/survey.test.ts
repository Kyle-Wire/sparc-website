import { test } from "node:test";
import assert from "node:assert/strict";
import { surveyToken, surveyTokenOk } from "./token";
import { checkSurvey } from "./answers";

const ID = "0b8f4a6e-1c2d-4e5f-8a9b-0c1d2e3f4a5b";

test("a token opens only its own order", () => {
  const t = surveyToken("secret", ID);
  assert.equal(t.length, 32);
  assert.equal(surveyTokenOk("secret", ID, t), true);
  assert.equal(surveyTokenOk("secret", ID.toUpperCase(), t), true);
  assert.equal(surveyTokenOk("secret", "1b8f4a6e-1c2d-4e5f-8a9b-0c1d2e3f4a5b", t), false);
  assert.equal(surveyTokenOk("other", ID, t), false);
  assert.equal(surveyTokenOk("secret", ID, t.slice(0, 31)), false);
  assert.equal(surveyTokenOk("secret", ID, undefined), false);
});

const form = (o: Record<string, string>) => (k: string) => o[k] ?? null;

test("useful is the one required answer", () => {
  assert.deepEqual(checkSurvey(form({})), { ok: false, error: "useful" });
  assert.deepEqual(checkSurvey(form({ useful: "6" })), { ok: false, error: "useful" });
  const r = checkSurvey(form({ useful: "4" }));
  assert.equal(r.ok, true);
  if (r.ok) assert.deepEqual(r.value, {
    useful: 4, recommend: null, changed: null, price_band: null, unclear: null, who_else: null,
    anything_else: null, quote_ok: false, quote_name: null, quote_city: null,
  });
});

test("choices outside the lists are dropped, text is trimmed and capped", () => {
  const r = checkSurvey(form({ useful: "5", recommend: "10", changed: "maybe", price_band: "100_149", unclear: "  the wind page\r\n ", who_else: "x".repeat(2000) }));
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.value.recommend, 10);
  assert.equal(r.value.changed, null);
  assert.equal(r.value.price_band, "100_149");
  assert.equal(r.value.unclear, "the wind page");
  assert.equal(r.value.who_else!.length, 1000);
});

test("a quote needs a first name and a city, and they are kept only with consent", () => {
  assert.deepEqual(checkSurvey(form({ useful: "3", quote_ok: "yes", quote_name: "Ana" })), { ok: false, error: "quote" });
  const yes = checkSurvey(form({ useful: "3", quote_ok: "yes", quote_name: "Ana", quote_city: "Philadelphia" }));
  assert.equal(yes.ok && yes.value.quote_city, "Philadelphia");
  const no = checkSurvey(form({ useful: "3", quote_name: "Ana", quote_city: "Philadelphia" }));
  assert.equal(no.ok && no.value.quote_name, null);
});
