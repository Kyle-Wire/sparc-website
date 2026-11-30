import { test } from "node:test";
import assert from "node:assert/strict";
import { decide, draftBox, inLower48, marginM, placeFor, teaserOf, type CoverageInput } from "./rules";
import { lidarUrl } from "./lidar";

const southSt = { lat: 39.943, lon: -75.157 };

function input(o: Partial<CoverageInput> = {}): CoverageInput {
  return {
    point: southSt,
    stateAbbr: "PA",
    where: "Philadelphia, PA",
    lidar: { answer: "yes", tiles: 4 },
    use: null,
    modelledPlace: null,
    reliefFt: 40,
    wildfire: { rating: "Very Low", rank: 1 },
    coastal: null,
    zone: { code: "X", sfha: false },
    claims: { total: 37, atLeast: false, firstYear: 1979, lastYear: 2023 },
    storms: { total: 12, hurricanes: 2, radiusKm: 100, record: "Atlantic 1851 to 2025" },
    topRisk: { hazard: "Heat wave", rating: "Relatively High" },
    ...o,
  };
}

test("the draft box matches the order runner's (intake.py draft_box) and never centres on the house", () => {
  const box = draftBox(southSt);
  // Same as Python intake.draft_box(-75.157, 39.943), checked 29 Nov 2026.
  assert.deepEqual(box, [-75.15925, 39.94175, -75.15275, 39.94525]);
  assert.ok(marginM(box, southSt) > 60);
});

test("a modelled place counts only with the runner's 60 m margin", () => {
  const box: [number, number, number, number] = [-75.16, 39.94, -75.15, 39.945];
  assert.equal(placeFor([{ box, name: "South Street" }], southSt)?.name, "South Street");
  // 20 m inside the east edge: too close, so a new box.
  const edge = { lat: 39.943, lon: -75.15 - 20 / (111_320 * Math.cos((39.943 * Math.PI) / 180)) };
  assert.equal(placeFor([{ box, name: "South Street" }], edge), null);
});

test("lower 48: census state wins, the box is the fallback", () => {
  assert.equal(inLower48({ lat: 21.3, lon: -157.8 }, null), false);
  assert.equal(inLower48({ lat: 61.2, lon: -149.9 }, "AK"), false);
  assert.equal(inLower48({ lat: 18.4, lon: -66.1 }, "PR"), false);
  assert.equal(inLower48(southSt, "PA"), true);
  assert.equal(inLower48({ lat: 47.6, lon: -122.3 }, null), true);
});

test("no 1 m lidar: no sale, and the flood line says why", () => {
  const r = decide(input({ lidar: { answer: "no", tiles: 0 } }), 10);
  assert.equal(r.verdict, "no");
  assert.equal(r.canOrder, false);
  assert.equal(r.hazards.find((h) => h.id === "flood")?.state, "out");
});

test("outside the lower 48: no sale", () => {
  const r = decide(input({ point: { lat: 21.3, lon: -157.8 }, stateAbbr: "HI" }), 10);
  assert.equal(r.verdict, "no");
  assert.equal(r.canOrder, false);
});

test("lidar not answered is never a pass or a fail: 'unknown', and the order may go ahead", () => {
  const r = decide(input({ lidar: { answer: "not checked", tiles: null } }), 10);
  assert.equal(r.verdict, "unknown");
  assert.equal(r.canOrder, true);
  assert.match(r.detail, /charge nothing/);
});

test("modelled place vs new place", () => {
  assert.equal(decide(input({ modelledPlace: "South Street" }), 10).verdict, "yes");
  const n = decide(input(), 10);
  assert.equal(n.verdict, "new_place");
  assert.match(n.timing, /10 working days/);
});

test("model limits are labels, never switches", () => {
  const r = decide(input({ reliefFt: 520, coastal: { rating: "Relatively Low", rank: 2 } }), 10);
  const heat = r.hazards.find((h) => h.id === "heat")!;
  assert.equal(heat.state, "note");
  assert.match(heat.line, /520 ft/);
  assert.match(heat.line, /sea breezes/);
  assert.equal(r.canOrder, true);
  assert.equal(r.hazards.find((h) => h.id === "fire")?.state, "note");
  assert.equal(decide(input({ wildfire: { rating: "Relatively High", rank: 4 } }), 10).hazards.find((h) => h.id === "fire")?.state, "in");
});

test("teaser order: flood area, then claims, then storms, then FEMA's top hazard", () => {
  assert.match(teaserOf(input({ zone: { code: "AE", sfha: true } }))!.line, /Zone AE/);
  const claims = teaserOf(input())!.line;
  assert.equal(claims, "FEMA has 37 flood insurance claims on record in this census tract, 1979 to 2023, though FEMA's map puts this block outside its 1%-a-year flood area.");
  assert.match(teaserOf(input({ claims: { total: 0, atLeast: false, firstYear: null, lastYear: null } }))!.line, /^12 tropical storm/);
  const top = teaserOf(input({ claims: null, storms: null }))!.line;
  assert.match(top, /heat wave rates highest: "Relatively High"/);
  assert.equal(teaserOf(input({ zone: null, claims: null, storms: null, topRisk: null })), null);
  assert.equal(teaserOf(input({ claims: { total: 1, atLeast: false, firstYear: 2011, lastYear: 2011 }, zone: null }))!.line, "FEMA has 1 flood insurance claim on record in this census tract in 2011.");
});

test("no number from a model ever appears in the check", () => {
  for (const r of [decide(input(), 10), decide(input({ lidar: { answer: "no", tiles: 0 } }), 10)]) {
    const words = JSON.stringify(r);
    assert.doesNotMatch(words, /\b(safe|safest|guarantee|validated)\b/i);
    assert.doesNotMatch(words, /\$\d/);
  }
});

test("the lidar question is the runner's", () => {
  const u = new URL(lidarUrl([-75.15925, 39.94125, -75.15275, 39.94475]));
  assert.equal(u.searchParams.get("datasets"), "Digital Elevation Model (DEM) 1 meter");
  assert.equal(u.searchParams.get("bbox"), "-75.15925,39.94125,-75.15275,39.94475");
});

import { checkLead } from "./lead";

test("the opt-in is only ever an explicit yes, and the block stays rounded", () => {
  const a = checkLead({ email: " Kyle@Example.com ", slug: "39.943,-75.157", updates: "true" });
  assert.ok(a.ok);
  if (a.ok) {
    assert.equal(a.value.email, "kyle@example.com");
    assert.equal(a.value.wantsUpdates, false);
  }
  const b = checkLead({ email: "a@b.co", slug: "39.943,-75.157", updates: true });
  assert.ok(b.ok && b.value.wantsUpdates);
  assert.deepEqual(checkLead({ email: "a@b.co", slug: "39.94312,-75.15701" }), { ok: false, error: "place" });
  assert.deepEqual(checkLead({ email: "nope", slug: "39.943,-75.157" }), { ok: false, error: "email" });
});

import { followUpFor, type LeadRow } from "./lead";

test("the one follow-up goes only to someone who asked, once, when the answer is now yes", () => {
  const row: LeadRow = { id: "1", email: "a@b.co", place_slug: "39.943,-75.157", verdict: "no", wants_updates: true, notified_at: null, unsubscribe_token: "t" };
  assert.equal(followUpFor(row, true, "covered"), "now_covered");
  assert.equal(followUpFor(row, false, "covered"), null);
  assert.equal(followUpFor({ ...row, wants_updates: false }, true, "covered"), null);
  assert.equal(followUpFor({ ...row, notified_at: "2026-12-01" }, true, "covered"), null);
  assert.equal(followUpFor({ ...row, verdict: "yes" }, true, "covered"), null);
  assert.equal(followUpFor({ ...row, verdict: "yes" }, true, "open"), "open");
});
