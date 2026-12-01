import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { HURRICANE_CLASSES, PRESSURE_CLASSES, SEQ, hurricaneClass, inkOn, pressureClass, runsOf } from "./intensity";
import { stormsNear } from "./hurricanes";
import { MIN_FIT, dateSpan, regionOfState, winterStormsFor } from "./winter";
import tracks from "@/data/winter-storm-tracks.json";

test("track colours are the committed --seq tokens, so the map matches the ramp the colour gate checks", () => {
  const css = readFileSync(join(process.cwd(), "src", "styles", "tokens.css"), "utf8");
  for (const [step, hex] of Object.entries(SEQ)) {
    const m = css.match(new RegExp(`--seq-${step}:\\s*(#[0-9a-fA-F]{6})`));
    assert.ok(m, `--seq-${step} missing from tokens.css`);
    assert.equal(m[1].toLowerCase(), hex, `--seq-${step}`);
  }
});

test("stronger classes are darker and thicker", () => {
  const lum = (hex: string) => {
    const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
    const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (const classes of [HURRICANE_CLASSES, PRESSURE_CLASSES]) {
    for (let i = 1; i < classes.length; i++) {
      assert.ok(lum(classes[i].color) < lum(classes[i - 1].color), `${classes[i].key} darker than ${classes[i - 1].key}`);
      assert.ok(classes[i].width > classes[i - 1].width, `${classes[i].key} thicker`);
    }
  }
});

test("Saffir-Simpson thresholds as NOAA publishes them, in knots", () => {
  assert.equal(hurricaneClass("TD", 30), "TD");
  assert.equal(hurricaneClass("TS", 34), "TS");
  assert.equal(hurricaneClass("HU", 63), "TS");
  assert.equal(hurricaneClass("HU", 64), "H1");
  assert.equal(hurricaneClass("HU", 83), "H2");
  assert.equal(hurricaneClass("HU", 96), "H3");
  assert.equal(hurricaneClass("HU", 113), "H4");
  assert.equal(hurricaneClass("HU", 137), "H5");
  // Remnants and points without a wind are not classed: they draw dashed.
  assert.equal(hurricaneClass("EX", 70), "X");
  assert.equal(hurricaneClass("HU", -1), "X");
});

test("pressure bands", () => {
  assert.equal(pressureClass(1013), "P1");
  assert.equal(pressureClass(999.9), "P2");
  assert.equal(pressureClass(980), "P3");
  assert.equal(pressureClass(962), "P5");
  assert.equal(pressureClass(955), "P6");
});

test("runs split where the class changes and share the boundary point", () => {
  const r = runsOf([
    { lon: 0, lat: 0, c: "TS" },
    { lon: 1, lat: 0, c: "TS" },
    { lon: 2, lat: 0, c: "H1" },
    { lon: 3, lat: 0, c: "H1" },
  ]);
  assert.deepEqual(
    r.map((x) => [x.c, x.line.length]),
    [
      ["TS", 3],
      ["H1", 2],
    ],
  );
  assert.deepEqual(r[0].line[2], r[1].line[0]);
  assert.deepEqual(runsOf([{ lon: 0, lat: 0, c: "TS" }]), []);
});

test("chip text reads on every class colour", () => {
  for (const c of [...HURRICANE_CLASSES, ...PRESSURE_CLASSES]) {
    assert.ok(["#141414", "#ffffff"].includes(inkOn(c.color)));
  }
  assert.equal(inkOn("#5c1e49"), "#ffffff");
  assert.equal(inkOn("#efcc7e"), "#141414");
});

test("hurricane tracks near New Orleans carry strength along the path", () => {
  const s = stormsNear({ lat: 29.95, lon: -90.07 });
  const katrina = s.storms.find((x) => x.name === "Katrina" && x.year === 2005);
  assert.ok(katrina, "Katrina 2005 passes New Orleans");
  assert.equal(katrina.peakCategory, 5);
  const classes = new Set(katrina.runs.map((r) => r.c));
  assert.ok(classes.has("H3") || classes.has("H4") || classes.has("H5"), "Katrina is drawn at major hurricane strength");
  assert.ok(classes.has("TS") || classes.has("TD") || classes.has("X"), "and weaker inland");
});

test("states map to NCEI climate regions; the West has no RSI region", () => {
  assert.equal(regionOfState("42"), "northeast"); // Pennsylvania
  assert.equal(regionOfState("11"), "northeast"); // DC, with Maryland
  assert.equal(regionOfState("17"), "ohio-valley"); // Illinois
  assert.equal(regionOfState("48"), "south"); // Texas
  assert.equal(regionOfState("06"), null); // California
  assert.equal(regionOfState("08"), null); // Colorado, Southwest region
});

test("Northeast record holds the 1993 Superstorm and 2016 blizzard with tracks", () => {
  const w = winterStormsFor("northeast");
  assert.equal(w.total, 234);
  const s93 = w.all.find((s) => s.id === "19930312-19930315");
  assert.ok(s93);
  assert.equal(s93.category, 5);
  assert.ok(s93.minHpa !== null && s93.minHpa <= 966, `1993 low ${s93.minHpa} hPa`);
  assert.ok(w.drawn.some((s) => s.id === "20160122-20160124"));
  // Ratings before 1940 never claim a track.
  assert.ok(w.all.filter((s) => s.year < 1940).every((s) => s.noTrack === "before-1940" && s.runs.length === 0));
  assert.equal(w.byCategory.reduce((a, b) => a + b, 0), w.total);
});

test("every drawn winter track passed the fit rule", () => {
  const byId = new Map((tracks as unknown as { storms: { id: string; fit: number }[] }).storms.map((s) => [s.id, s.fit]));
  for (const region of ["northeast", "southeast", "ohio-valley", "upper-midwest", "south", "northern-rockies-and-plains"] as const) {
    for (const s of winterStormsFor(region).drawn) assert.ok((byId.get(s.id) ?? 0) >= MIN_FIT, s.id);
  }
});

test("date spans read plainly", () => {
  assert.equal(dateSpan(19930312, 19930315), "12-15 Mar 1993");
  assert.equal(dateSpan(19780131, 19780202), "31 Jan to 2 Feb 1978");
  assert.equal(dateSpan(20001228, 20010101), "28 Dec 2000 to 1 Jan 2001");
});
