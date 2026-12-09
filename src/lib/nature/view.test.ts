import { test } from "node:test";
import assert from "node:assert/strict";
import sample from "./sample-a.json";
import { natureEnabled } from "./flag";
import { headline, natureProfile, standing } from "./view";

test("the switch is off unless NATURE_PROFILE is exactly 1", () => {
  assert.equal(natureEnabled({}), false);
  assert.equal(natureEnabled({ NATURE_PROFILE: "true" }), false);
  assert.equal(natureEnabled({ NATURE_PROFILE: "1" }), true);
});

test("the sample profile passes the reader and carries six parts and three maps", () => {
  const p = natureProfile(sample);
  assert.ok(p);
  assert.equal(p.parts.length, 6);
  assert.equal(p.maps.length, 3);
  assert.equal(p.area.kind, "sample_square");
});

test("a single score or grade is refused", () => {
  assert.equal(natureProfile({ ...sample, score: 71 }), null);
  assert.equal(natureProfile({ ...sample, grade: "B" }), null);
});

test("a wrong schema, an unknown part, or a measured part with no number is refused", () => {
  assert.equal(natureProfile({ ...sample, schema: "sparc-nature-profile/2" }), null);
  const parts = sample.parts.map((x) => ({ ...x }));
  assert.equal(natureProfile({ ...sample, parts: [{ ...parts[0], id: "sustainability" }, ...parts.slice(1)] }), null);
  assert.equal(natureProfile({ ...sample, parts: [{ ...parts[0], value: null }, ...parts.slice(1)] }), null);
});

test("the headline only counts measured parts against the block", () => {
  const p = natureProfile(sample)!;
  const h = headline(p);
  assert.equal(h.of, p.parts.filter((x) => x.status === "measured").length);
  assert.match(h.text, /measured/);
  assert.doesNotMatch(h.text, /score|grade|rating/i);
  for (const part of p.parts) if (part.status !== "measured") assert.equal(standing(part), "none");
});
