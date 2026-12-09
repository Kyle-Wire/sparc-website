// The unit layer (Kyle, 9 Dec 2026: US units first, metric when the reader picks it). The cases file is shared
// with climate-home-inspection's tools/report/units.py, so the site and the printed report read alike.
import { test } from "node:test";
import assert from "node:assert/strict";
import CASES from "./units.cases.json";
import { convertText, depth, length, rate, sig, sigFigs, speed, temp, tempDiff, type Lang, type UnitSystem } from "./units";

test("every shared case converts as written", () => {
  for (const c of CASES.cases) assert.equal(convertText(c.text, c.system as UnitSystem, c.lang as Lang), c.want, c.text);
});

test("text already in the chosen system is left exactly as written", () => {
  for (const s of ["3.5 in deep, 56 ft away, 67 mph, 109 °F", "a 1 in 100 chance", "Storms in 2012 and 2020"])
    assert.equal(convertText(s, "us"), s);
  for (const s of ["9 cm, 17 m, 30 m/s, 42.5 °C", "0.3 mm a year"]) assert.equal(convertText(s, "metric"), s);
});

test("US then metric gives back the metric reading, near enough", () => {
  assert.equal(convertText(convertText("17 m from the house", "us"), "metric"), "17 m from the house");
  assert.equal(convertText(convertText("42.5 °C", "us"), "metric"), "43 °C");
});

test("temperature differences convert without the 32", () => {
  assert.equal(convertText("about 8 °C apart", "us"), "about 14 °F apart");
  assert.equal(convertText("Shade feels 20 °F cooler", "metric"), "Shade feels 11 °C cooler");
  assert.equal(tempDiff(11), "20 °F");
});

test("the formatters", () => {
  assert.equal(temp(42.5), "109 °F");
  assert.equal(temp(42.5, "metric"), "42.5 °C");
  assert.equal(depth(0.09), "3.5 in");
  assert.equal(depth(0.09, "metric"), "9 cm");
  assert.equal(depth(0.47), "19 in");
  assert.equal(depth(0.61), "2 ft");
  assert.equal(length(17), "56 ft");
  assert.equal(length(2000), "1.2 mi");
  assert.equal(length(2000, "metric"), "2 km");
  assert.equal(speed(30), "67 mph");
  assert.equal(speed(30, "metric"), "108 km/h");
  assert.equal(rate(-4.3), "-1.7 in a decade (-4.3 mm a year)");
  assert.equal(convertText("-4.3 mm/yr", "us"), "-1.7 in a decade");
  assert.equal(depth(0.09, "us", { lang: "es" }), "3.5 pulg");
});

test("significant figures", () => {
  assert.equal(sigFigs("0.30"), 2);
  assert.equal(sigFigs("100"), 1);
  assert.equal(sigFigs("1,228"), 4);
  assert.equal(sig(4029.5, 3), "4,030");
  assert.equal(sig(0.0394, 2), "0.039");
});
