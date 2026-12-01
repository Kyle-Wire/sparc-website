import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyUse, distanceM, overpassQuery, ringsOf, type OsmElement } from "./use";
import { decide, type CoverageInput } from "./rules";

// A point on South Street, and squares around it in metres.
const P = { lat: 39.943, lon: -75.157 };
const KX = 111_320 * Math.cos((P.lat * Math.PI) / 180);
const KY = 110_540;
let id = 1;
/** A closed square way, `half` m across each side of a centre `dx`, `dy` m from P. */
function square(tags: Record<string, string>, dx: number, dy: number, half: number): OsmElement {
  const c = { lon: P.lon + dx / KX, lat: P.lat + dy / KY };
  const h = { lon: half / KX, lat: half / KY };
  const g = [
    { lat: c.lat - h.lat, lon: c.lon - h.lon },
    { lat: c.lat - h.lat, lon: c.lon + h.lon },
    { lat: c.lat + h.lat, lon: c.lon + h.lon },
    { lat: c.lat + h.lat, lon: c.lon - h.lon },
    { lat: c.lat - h.lat, lon: c.lon - h.lon },
  ];
  return { type: "way", id: id++, tags, geometry: g };
}

test("a house at the point is a home; a house beside a shop is still a home", () => {
  assert.equal(classifyUse([square({ building: "house" }, 0, 0, 5)], P).kind, "home");
  // Geocoded points fall on the street side: 8 m in front of a row house.
  assert.equal(classifyUse([square({ building: "terrace" }, 0, 14, 6)], P).kind, "home");
  const r = classifyUse([square({ building: "retail" }, 6, 0, 4), square({ building: "house" }, -12, 0, 5)], P);
  assert.equal(r.kind, "home");
});

test("inside a campus, a school's grounds, a hospital or an airport: not a home, named", () => {
  const campus = square({ amenity: "university", name: "Test University" }, 0, 0, 400);
  const r = classifyUse([campus, square({ building: "yes" }, 0, 0, 10)], P);
  assert.equal(r.kind, "not_home");
  assert.equal(r.tag, "amenity=university");
  assert.match(r.reason, /university campus \(Test University\)/);
  assert.equal(classifyUse([square({ amenity: "school" }, 0, 0, 60)], P).kind, "not_home");
  assert.equal(classifyUse([square({ amenity: "hospital" }, 0, 0, 60)], P).kind, "not_home");
  assert.equal(classifyUse([square({ aeroway: "aerodrome" }, 0, 0, 900)], P).kind, "not_home");
  assert.equal(classifyUse([square({ landuse: "military" }, 0, 0, 900)], P).kind, "not_home");
  // A campus across the street does not hold the point.
  assert.equal(classifyUse([square({ amenity: "university" }, 0, 300, 250), square({ building: "house" }, 0, 0, 5)], P).kind, "home");
});

test("in an office, a church or a dormitory: not a home", () => {
  for (const b of ["office", "church", "dormitory", "industrial", "warehouse", "hotel", "school"]) {
    const r = classifyUse([square({ building: b }, 0, 0, 15)], P);
    assert.equal(r.kind, "not_home", b);
    assert.equal(r.tag, `building=${b}`);
  }
  // A building tagged as the school itself.
  assert.equal(classifyUse([square({ building: "yes", amenity: "school" }, 0, 0, 15)], P).kind, "not_home");
});

test("a shop or commercial building, or a plain building on commercial land, is unclear, never refused", () => {
  assert.equal(classifyUse([square({ building: "commercial" }, 0, 0, 8)], P).kind, "unclear");
  assert.equal(classifyUse([square({ building: "retail" }, 0, 0, 8)], P).kind, "unclear");
  assert.equal(classifyUse([square({ landuse: "commercial" }, 0, 0, 200), square({ building: "yes" }, 0, 0, 8)], P).kind, "unclear");
  assert.equal(classifyUse([square({ building: "yes" }, 0, 0, 8)], P).kind, "unclear");
});

test("a plain building on residential land is a home; an outbuilding never decides", () => {
  assert.equal(classifyUse([square({ landuse: "residential" }, 0, 0, 200), square({ building: "yes" }, 0, 0, 8)], P).kind, "home");
  const shed = classifyUse([square({ landuse: "residential" }, 0, 0, 200), square({ building: "garage" }, 0, 0, 3)], P);
  assert.equal(shed.kind, "home");
  assert.equal(shed.tag, "landuse=residential");
});

test("nothing mapped is 'unmapped', which never refuses", () => {
  assert.equal(classifyUse([], P).kind, "unmapped");
  assert.equal(classifyUse([square({ building: "office" }, 0, 200, 10)], P).kind, "unmapped");
});

test("a nearby office with no home beside it refuses; an office next door to a house does not", () => {
  assert.equal(classifyUse([square({ building: "office" }, 0, 20, 10)], P).kind, "not_home");
  assert.equal(classifyUse([square({ building: "office" }, 0, 20, 10), square({ building: "house" }, 0, -22, 8)], P).kind, "home");
});

test("multipolygon campuses are joined from their member ways", () => {
  const big = square({}, 0, 0, 400).geometry!;
  const rel: OsmElement = {
    type: "relation",
    id: 99,
    tags: { type: "multipolygon", amenity: "college" },
    members: [
      { type: "way", role: "outer", geometry: big.slice(0, 3) },
      { type: "way", role: "outer", geometry: big.slice(2).reverse() },
    ],
  };
  assert.equal(ringsOf(rel).length, 1);
  assert.equal(classifyUse([rel], P).kind, "not_home");
});

test("distances are in metres", () => {
  const d = distanceM(ringsOf(square({}, 0, 30, 10)), P);
  assert.ok(Math.abs(d - 20) < 0.5, String(d));
});

test("Overpass is asked about the rounded block's box, never the exact point", () => {
  const q = overpassQuery({ lat: 39.943, lon: -75.157 });
  assert.match(q, /is_in\(39\.9430,-75\.1570\)/);
  assert.match(q, /\(39\.9418,-75\.1586,39\.9442,-75\.1554\)/);
  assert.doesNotMatch(q, /39\.94312/);
});

test("the address check says 'We only cover homes right now' and never offers the order", () => {
  const base: CoverageInput = {
    point: P, stateAbbr: "PA", where: "Philadelphia, PA", lidar: { answer: "yes", tiles: 4 }, modelledPlace: null,
    reliefFt: 40, wildfire: null, coastal: null, zone: null, claims: null, storms: null, topRisk: null,
    use: { kind: "not_home", tag: "amenity=university", reason: "OpenStreetMap maps this spot inside a university campus." },
  };
  const r = decide(base, 5);
  assert.equal(r.verdict, "not_home");
  assert.equal(r.headline, "We only cover homes right now.");
  assert.equal(r.canOrder, false);
  assert.equal(r.useTag, "amenity=university");
  assert.match(r.checked.join(" "), /OpenStreetMap contributors/);
  for (const kind of ["unclear", "unmapped", "not_checked", "home"] as const) {
    assert.equal(decide({ ...base, use: { kind, tag: null, reason: "x." } }, 5).canOrder, true, kind);
  }
  // Outside the lower 48 still reads as a data limit, not as "not a home".
  assert.equal(decide({ ...base, point: { lat: 21.3, lon: -157.8 }, stateAbbr: "HI" }, 5).verdict, "no");
});

import { checkInquiry } from "./inquiry";

test("the inquiry keeps the rounded block only, and a tag only if it looks like one", () => {
  const a = checkInquiry({ kind: "project", email: " Dean@Uni.EDU ", message: "Campus flood study", slug: "39.943,-75.157", useTag: "amenity=university" });
  assert.ok(a.ok);
  if (a.ok) {
    assert.equal(a.value.email, "dean@uni.edu");
    assert.equal(a.value.placeSlug, "39.943,-75.157");
    assert.equal(a.value.useTag, "amenity=university");
  }
  const b = checkInquiry({ kind: "home", email: "a@b.co", message: "It is a house", slug: "39.94312,-75.15701", useTag: "<script>" });
  assert.ok(b.ok && b.value.placeSlug === null && b.value.useTag === null);
  assert.deepEqual(checkInquiry({ kind: "x", email: "a@b.co", message: "hi" }), { ok: false, error: "kind" });
  assert.deepEqual(checkInquiry({ kind: "home", email: "a@b.co", message: "" }), { ok: false, error: "message" });
  assert.deepEqual(checkInquiry({ kind: "home", email: "nope", message: "hi there" }), { ok: false, error: "email" });
});

test("landUseAt asks every Overpass server at once and takes the first good answer", async () => {
  const { landUseAt } = await import("./use");
  const real = globalThis.fetch;
  const seen: string[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    seen.push(String(url));
    if (String(url).includes("slow")) {
      return new Promise((_, reject) => init.signal?.addEventListener("abort", () => reject(new Error("aborted"))));
    }
    if (String(url).includes("bad")) return new Response("no", { status: 406 });
    return new Response(JSON.stringify({ elements: [] }), { status: 200 });
  }) as typeof fetch;
  try {
    const p = { lat: 39.95, lon: -75.19 };
    const ok = await landUseAt(p, p, 2000, ["https://slow/api", "https://bad/api", "https://good/api"]);
    assert.notEqual(ok.kind, "not_checked");
    assert.equal(seen.length, 3);
    const none = await landUseAt(p, p, 200, ["https://slow/api", "https://bad/api"]);
    assert.equal(none.kind, "not_checked");
  } finally {
    globalThis.fetch = real;
  }
});
