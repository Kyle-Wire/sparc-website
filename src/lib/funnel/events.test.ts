import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanPath, cleanProps, isBot, isEvent, visitSource } from "./events";
import { nyDay, visitorHash } from "./hash";

test("paths lose queries and ids, keep blocks", () => {
  assert.equal(cleanPath("/place/39.943,-75.157?addr=800%20South%20St"), "/place/39.943,-75.157");
  assert.equal(cleanPath("/account/reports/"), "/account/reports");
  assert.equal(cleanPath("/report/survey/0b8f4a6e-1c2d-4e5f-8a9b-0c1d2e3f4a5b?t=abc"), "/report/survey/:id");
  assert.equal(cleanPath("/r/philly-agent-12"), "/r/:code");
  assert.equal(cleanPath("/s/AbC123secretToken/summary"), "/s/:link/summary");
  assert.equal(cleanPath("https://evil.example/x"), null);
  assert.equal(cleanPath(42), null);
  assert.equal(cleanPath("/" + "a".repeat(400))!.length, 200);
});

test("sources: utm first, then the referring host, search grouped, own site direct", () => {
  assert.equal(visitSource("https://www.google.com/search?q=flood", null, "sparclabs.co"), "search");
  assert.equal(visitSource("https://www.reddit.com/r/philadelphia/xyz", null, "sparclabs.co"), "reddit.com");
  assert.equal(visitSource("https://sparclabs.co/pricing", null, "www.sparclabs.co"), "direct");
  assert.equal(visitSource("", null, "sparclabs.co"), "direct");
  assert.equal(visitSource("https://www.google.com/", "Partner", "sparclabs.co"), "partner");
  assert.equal(visitSource("not a url", undefined, "sparclabs.co"), "direct");
});

test("bots and empty browsers are not counted", () => {
  assert.equal(isBot("Mozilla/5.0 (compatible; Googlebot/2.1)"), true);
  assert.equal(isBot("Mozilla/5.0 HeadlessChrome/131"), true);
  assert.equal(isBot(""), true);
  assert.equal(isBot("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Safari/604.1"), false);
});

test("props keep only small plain facts", () => {
  assert.deepEqual(cleanProps({ found: true, verdict: "yes", n: 3, "Bad Key": 1, nested: { a: 1 }, long: "x".repeat(100) }), {
    found: true, verdict: "yes", n: 3, long: "x".repeat(40),
  });
  assert.deepEqual(cleanProps(null), {});
  assert.deepEqual(cleanProps([1, 2]), {});
});

test("event names are a closed list", () => {
  assert.equal(isEvent("visit"), true);
  assert.equal(isEvent("purchase"), false);
});

test("visitor hash: same person same day matches, next day does not", () => {
  const a = visitorHash("k", "2026-11-29", "1.2.3.4", "UA");
  assert.match(a, /^[0-9a-f]{16}$/);
  assert.equal(a, visitorHash("k", "2026-11-29", "1.2.3.4", "UA"));
  assert.notEqual(a, visitorHash("k", "2026-11-30", "1.2.3.4", "UA"));
  assert.notEqual(a, visitorHash("other", "2026-11-29", "1.2.3.4", "UA"));
  assert.equal(nyDay(new Date("2026-11-30T03:00:00Z")), "2026-11-29");
});
