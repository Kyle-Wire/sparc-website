import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { durationHours, parseAlerts, parseGauges, parseGrid, roundPoint, compass, categoryWords } from "./parse";
import { catalogNames, homeState, projectRows } from "./record";
import { heatTile, rainLine, stormTile, waterTile, windTile, groundTile } from "./view";
import { checkObservation, checkProject } from "./notes";
import { SAMPLE_HOUSE } from "../house/sample";

const fx = (f: string) => JSON.parse(readFileSync(new URL(`./fixtures/${f}`, import.meta.url), "utf8")) as unknown;
const grid = fx("nws-grid-phi.json");
const gauges = fx("nwps-gauges-phl.json");
const sampleHome = JSON.parse(readFileSync(new URL("./sample-home.json", import.meta.url), "utf8")) as unknown;
const T0 = Date.parse("2026-11-29T15:20:00Z");
const PHL = { lat: 39.94, lon: -75.16 };

test("ISO durations become hours", () => {
  assert.equal(durationHours("PT1H"), 1);
  assert.equal(durationHours("PT6H"), 6);
  assert.equal(durationHours("P1DT6H"), 30);
  assert.equal(durationHours("P7DT13H"), 181);
});

test("the NWS grid becomes 48 hours in °F and mph, with its rain blocks", () => {
  const f = parseGrid(grid, T0);
  assert.equal(f.hours.length, 48);
  assert.equal(f.hours[0].t, Date.parse("2026-11-29T15:00:00Z"));
  assert.ok(Math.abs((f.hours[0].airF ?? 0) - (10.5556 * 9) / 5 - 32) < 0.01, "°C to °F");
  assert.ok(f.hours.every((h) => h.airF == null || (h.airF > -40 && h.airF < 130)));
  assert.ok(f.hours.every((h) => h.gustMph == null || h.gustMph >= 0));
  assert.ok(f.rain.every((b) => b.hours > 0 && b.inches >= 0));
});

test("a value held over several hours fills each of them, and a missing hour stays blank", () => {
  const g = { properties: { temperature: { uom: "wmoUnit:degC", values: [{ validTime: "2026-11-29T15:00:00+00:00/PT3H", value: 0 }] } } };
  const f = parseGrid(g, T0, 5);
  assert.deepEqual(f.hours.map((h) => h.airF), [32, 32, 32, null, null]);
});

test("gauges: nearest first, the MLLW tag dropped, flood words plain", () => {
  const g = parseGauges(gauges, PHL);
  assert.ok(g.length > 0 && g.length <= 3);
  assert.ok(g.every((x, i) => i === 0 || x.miles >= g[i - 1].miles));
  assert.ok(g.every((x) => !/MLLW/.test(x.name)));
  assert.equal(categoryWords("no_flooding"), "below flood stage");
  assert.equal(categoryWords("fcst_not_current"), "no forecast issued");
});

test("the point sent out is rounded to the 2 km forecast grid", () => {
  assert.deepEqual(roundPoint({ lat: 39.94137, lon: -75.15791 }), { lat: 39.94, lon: -75.16 });
  assert.equal(compass(225), "southwest");
  assert.equal(compass(359), "north");
});

test("tiles keep their quantities apart and say when a source is down", () => {
  const f = { ok: true as const, data: { ...parseGrid(grid, T0), timeZone: "America/New_York" } };
  const h = heatTile(f, SAMPLE_HOUSE);
  assert.match(h.source, /apparent temperature/);
  assert.doesNotMatch(`${h.title} ${h.side}`, /PET|surface/);
  assert.equal(h.unit, "°F");
  const down = heatTile({ ok: false, reason: "The National Weather Service did not answer." }, null);
  assert.equal(down.big, null);
  assert.match(down.text, /did not answer/);
  const w = windTile(f);
  assert.ok(w.note && /3 of 4 wind-tunnel tests/.test(w.note), "the wind tile carries its note until WindSim passes");
  assert.match(waterTile({ ok: true, data: parseGauges(gauges, PHL) }, "America/New_York").text, /ft/);
  assert.match(rainLine(f), /rain/);
  assert.match(groundTile(SAMPLE_HOUSE).text, /\S/);
});

test("Field Station: the record's stage, with official alerts beside it and first", () => {
  const quiet = stormTile(null, { ok: true, data: [] });
  assert.equal(quiet.big, "Quiet");
  assert.equal(quiet.tone, "quiet");
  const warned = stormTile(null, { ok: true, data: parseAlerts({ features: [{ properties: { event: "Flood Warning", severity: "Severe", headline: "Flood Warning until 6 PM" } }] }) });
  assert.equal(warned.tone, "act");
  assert.match(warned.text, /Flood Warning.*official warning first/);
  const watching = stormTile({ ...homeState(sampleHome)!, storm_ahead: { stage: "watching", why: "A tropical storm could reach the house on Thursday." } }, { ok: true, data: [] });
  assert.equal(watching.big, "Watching");
  assert.match(watching.text, /tropical storm/);
});

test("Sample A's record: the shade tree shows its owed heat rerun and the models that can't take it yet", () => {
  const s = homeState(sampleHome);
  assert.ok(s);
  const rows = projectRows(s, [{ project: "rain_garden", built_on: "2026-11-29" }], catalogNames(null));
  assert.equal(rows[0].name, "Shade tree");
  const words = rows[0].effect.map((e) => e.word);
  assert.ok(words.includes("heat rerun owed"));
  assert.ok(words.includes("wind model can't take it yet"));
  assert.equal(rows[1].name, "Rain garden");
  assert.equal(rows[1].source, "you");
  assert.equal(homeState({ home: { built: "x" } }), null);
});

test("the catalog the runner uploads adds names; odd ids are ignored", () => {
  const names = catalogNames({ projects: { sump_pump: { name: "Sump pump" }, "Bad Id": { name: "x" } } });
  assert.equal(names.sump_pump, "Sump pump");
  assert.equal(names.shade_tree, "Shade tree");
  assert.ok(!("Bad Id" in names));
});

test("notes: known projects, real days, nothing in the future", () => {
  const now = Date.parse("2026-11-29T12:00:00Z");
  const names = catalogNames(null);
  assert.ok(checkProject({ project: "rain_garden", built_on: "2026-06-01", proof: "photo" }, names, now).ok);
  assert.equal(checkProject({ project: "moat", built_on: "2026-06-01" }, names, now).ok, false);
  assert.equal(checkProject({ project: "rain_garden", built_on: "2027-06-01" }, names, now).ok, false);
  const p = checkProject({ project: "rain_garden", built_on: "2026-06-01", proof: "bribe" }, names, now);
  assert.ok(p.ok && p.row.proof === "none");
  assert.ok(checkObservation({ seen_on: "2026-08-14", kind: "flood", what: "water at the back step" }, now).ok);
  assert.equal(checkObservation({ seen_on: "2026-08-14", kind: "aliens", what: "lights" }, now).ok, false);
  assert.equal(checkObservation({ seen_on: "2026-08-14", kind: "flood", what: "" }, now).ok, false);
});

test("migration 0023: notes only on your own delivered house, never pre-marked as recorded", async () => {
  const db = new PGlite();
  const A = "11111111-1111-1111-1111-111111111111", B = "22222222-2222-2222-2222-222222222222";
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    insert into auth.users values ('${A}'), ('${B}');
  `);
  for (const f of ["0007_report_orders.sql", "0019_funnel_and_survey.sql", "0023_home_notes.sql", "0023_home_notes.sql"]) {
    await db.exec(readFileSync(new URL(`../../../supabase/migrations/${f}`, import.meta.url), "utf8"));
  }
  const o = await db.query<{ id: string }>(`insert into public.report_orders (user_id, price_cents, address, status) values ('${A}', 14900, '1 Test St', 'delivered') returning id`);
  const p = await db.query<{ id: string }>(`insert into public.report_orders (user_id, price_cents, address, status) values ('${A}', 14900, '2 Test St', 'paid') returning id`);
  await db.exec(`grant usage on schema public to authenticated; grant select on public.report_orders to authenticated;
    grant select, insert on public.house_projects, public.house_observations to authenticated;`);
  const as = async (uid: string, sql: string) => {
    await db.exec(`set role authenticated; select set_config('test.uid', '${uid}', false);`);
    try {
      return await db.query(sql);
    } finally {
      await db.exec("reset role;");
    }
  };
  const built = (uid: string, order: string, extra = "") =>
    as(uid, `insert into public.house_projects (user_id, order_id, project, built_on${extra ? ", recorded_seq" : ""}) values ('${uid}', '${order}', 'rain_garden', '2026-06-01'${extra ? `, ${extra}` : ""})`);
  await built(A, o.rows[0].id);
  await assert.rejects(built(A, p.rows[0].id), "not delivered");
  await assert.rejects(built(B, o.rows[0].id), "someone else's house");
  await assert.rejects(built(A, o.rows[0].id, "3"), "a household can't mark its own row recorded");
  await as(A, `insert into public.house_observations (user_id, order_id, seen_on, kind, what) values ('${A}', '${o.rows[0].id}', '2026-08-14', 'flood', 'water at the step')`);
  await assert.rejects(as(A, `insert into public.house_observations (user_id, order_id, seen_on, kind, what) values ('${A}', '${o.rows[0].id}', '2026-08-14', 'aliens', 'lights')`));
  assert.equal((await as(B, "select * from public.house_projects")).rows.length, 0);
  assert.equal((await as(A, "select * from public.house_observations")).rows.length, 1);
  await db.query(`insert into public.funnel_events (event) values ('home_note')`);
});
