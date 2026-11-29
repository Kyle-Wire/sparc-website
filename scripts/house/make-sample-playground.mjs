// Sample A's playground file (src/lib/playground/sample-playground.json) from
// Climate Home Inspection's committed readings for PHL-POC-001. Numbers only:
// no geometry, no address. Run: node scripts/house/make-sample-playground.mjs <CHI repo>
import { readFileSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";

const chi = process.argv[2];
if (!chi) throw new Error("usage: make-sample-playground.mjs <climate-home-inspection repo>");
const D = `${chi}/data/derived/PHL-POC-001`;
const J = (p) => JSON.parse(readFileSync(`${D}/${p}`, "utf8").replace(/\bNaN\b/g, "null"));
const commit = execSync(`git -C "${chi}" rev-parse --short HEAD`).toString().trim();
const r1 = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;

// Flood: deepest water in the strip beside the house, every design storm run, sewer on and off.
const sr = J("flood/storm_response.json");
const cases = [...new Set(sr.runs.map((r) => r.storm))];
const floodSeries = ["sewer on", "sewer off"].map((sewer) => ({
  id: `beside-${sewer.replace(" ", "-")}`,
  label: sewer === "sewer on" ? "Sewers working" : "Sewers blocked",
  projects: [],
  points: cases.flatMap((c, i) => {
    const r = sr.runs.find((x) => x.storm === c && x.sewer === sewer);
    return r ? [[i, r.beside_the_house.deepest_cm]] : [];
  }),
  source: `Alder (FloodSim), CHI flood/storm_response.json @ ${commit}`,
}));

// Heat: PET near the house in sun, building shade and tree shade, and air temperature, on the run day.
const hs = J("heat/heatsim_street.json");
const hours = Object.keys(hs.hours).sort();
const hh = (h) => Number(h.slice(0, 2));
const pet = (k, label) => ({
  id: `pet-${k}`,
  label,
  projects: [],
  points: hours.map((h) => [hh(h), hs.hours[h].near_house[k].pet_median_c]),
  source: `Ginkgo (HeatSim street layer), CHI heat/heatsim_street.json @ ${commit}`,
});
const same = hours.every((h) => hs.hours[h].near_house.tree_shade.pet_median_c === hs.hours[h].near_house.building_shade.pet_median_c);
const heatSeries = [
  pet("sun", "Feels like, in the sun"),
  ...(same ? [{ ...pet("building_shade", "Feels like, in shade"), id: "pet-shade" }] : [pet("building_shade", "Feels like, in building shade"), pet("tree_shade", "Feels like, under trees")]),
  { id: "air", label: "Air temperature", projects: [], points: hours.map((h) => [hh(h), hs.hours[h].air_temperature_c]), source: `Ginkgo (HeatSim), CHI heat/heatsim_street.json @ ${commit}` },
];

// Wind: each storm on record, gust in open ground 10 m up and the strongest gust on the street by the house.
const wh = J("wind/house.json");
const NAMED = { "2012-10-30": "Sandy", "2011-08-28": "Irene", "2020-08-04": "Isaias" };
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const day = (iso) => `${MON[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}, ${iso.slice(0, 4)}`;
const storms = wh.storms.map((s) => {
  const d = s.time.slice(0, 10);
  const kind = s.type === "non-thunderstorm" ? "winter storm" : s.type === "tropical" ? `tropical storm${NAMED[d] ? ` ${NAMED[d]}` : ""}` : s.type;
  return `${day(d)} · ${kind}`;
});
const windSeries = [
  { id: "open", label: "Open ground, 10 m up", projects: [], points: wh.storms.map((s, i) => [i, r1(s.gust3s_10m_ms, 2)]), source: `Poplar Layer 1 @ ${wh.layer1_commit}` },
  { id: "street", label: "Street by the house, head height", projects: [], points: wh.storms.map((s, i) => [i, r1(s.street_gust_max_ms, 2)]), source: `Poplar (WindSim ${wh.library}) @ ${wh.windsim_commit}` },
];

// Ground: the house patch, every satellite date.
const g = J("ground/series.json").routes.disp;
// The house patch minus the wider ring: steps the whole scene shares (the satellite's
// reference) cancel, which is how the report reads it (CHI ground_core, M6).
const rel = g.t.flatMap((t, i) => (g.patch[i] == null || g["wide ring"][i] == null ? [] : [[r1(t, 3), r1(g.patch[i] - g["wide ring"][i], 2)]]));
// A half-year running median is the line to follow; every pass stays visible, faint, so spikes are seen and named.
const med = (a) => { const v = [...a].sort((x, y) => x - y); return v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2; };
const smooth = rel.map(([t]) => [t, r1(med(rel.filter(([u]) => Math.abs(u - t) <= 0.25).map(([, v]) => v)), 2)]);
const spikes = rel.filter(([, v]) => Math.abs(v) >= 5).map(([t]) => Math.floor(t));
const src = `Yew (InSAR ${g.insar_commit.slice(0, 7)}), CHI ground/series.json @ ${commit}`;
const groundSeries = [
  { id: "passes", label: "Each pass", projects: [], points: rel, source: src, faint: true },
  { id: "trend", label: "Half-year median", projects: [], points: smooth, source: src },
];

const out = {
  kind: "sparc-playground",
  version: 1,
  label: "Sample A",
  made: new Date().toISOString().slice(0, 10),
  projects: [
    { id: "french_drain", name: "French drain", what: "A gravel trench along the back wall, piped to the sewer.", cost: null, reach: { flood: "live" } },
    { id: "rain_garden", name: "Rain garden", what: "The rest of the paved yard dug out and planted, so rain soaks in.", cost: null, reach: { flood: "live", heat: "next" } },
    { id: "backwater_valve", name: "Backwater valve", what: "A one-way valve on the sewer line so a full sewer can't push water into the basement.", cost: { text: "$200 to $1,000", source: "HomeServe cost guide" }, reach: { flood: "advice" } },
    { id: "shade_tree", name: "Shade tree", what: "One tree in the back yard, about 25 ft across when grown.", cost: null, reach: { heat: "next", wind: "next" } },
    { id: "cool_roof", name: "Cool roof", what: "A light, reflective roof coating in place of dark roofing.", cost: null, reach: { heat: "next" } },
    { id: "windbreak", name: "Fence or hedge", what: "A 6 ft solid fence or dense hedge along the open side of the yard.", cost: null, reach: { wind: "next" } },
  ],
  hazards: [
    {
      key: "flood",
      ran: `${sr.runs.length} storm runs of the street model, and 137 runs of this yard for the fixes.`,
      charts: [
        {
          id: "flood-ladder",
          title: "How deep does water get beside the house, storm by storm?",
          kind: "ladder",
          x: { label: "Storm", unit: "case", cases },
          y: { label: "Deepest water beside the house", unit: "cm" },
          series: floodSeries,
          notes: [
            `About 5 cm of each bar is a dip in the pavement filling up, not water rising toward the house.`,
            "500-year storms were run with sewers working only for the 24-hour storms; the blocked-sewer runs are 1-hour storms.",
          ],
        },
      ],
    },
    {
      key: "heat",
      ran: `HeatSim ${J("heat/heatsim_summary.json").engine.version}: a month of hours on the block, and a 2 m street layer on ${hs.date}.`,
      charts: [
        {
          id: "heat-day",
          title: `How hot does it feel outside the house on a hot day (${hs.date})?`,
          kind: "time",
          x: { label: "Time of day", unit: "hour" },
          y: { label: "Degrees", unit: "c" },
          series: heatSeries,
          notes: ["Three hours were exported for this sample: 11 AM, 3 PM and 7 PM. Lines between them are drawn straight.", ...(same ? ["Shade from trees and shade from buildings came out the same here, so they are one line."] : []), "Feels like is PET, which counts sun and wind; it is not the air temperature."],
        },
      ],
    },
    {
      key: "ground",
      ran: `${g.n_dates} satellite passes, ${g.first_date.slice(0, 4)} to ${g.last_date.slice(0, 4)}.`,
      charts: [
        {
          id: "ground-series",
          title: "Has the ground under the house moved?",
          kind: "time",
          x: { label: "Year", unit: "year" },
          y: { label: "House against the neighbourhood (down is negative)", unit: "mm" },
          series: groundSeries,
          notes: [`Faint line: every satellite pass. The few spikes of 0.2 in (5 mm) or more (${[...new Set(spikes)].join(", ")}) each sit on one date only: measurement errors, not movement. Follow the half-year median.`, "Shown against the ground around it, so jumps the whole area shares (from the satellite's reference point) cancel out.", "Measured, not modelled: no project changes it."],
        },
      ],
    },
    {
      key: "wind",
      ran: `${wh.storms.length} storms on record, each run through the street model around the house.`,
      charts: [
        {
          id: "wind-ladder",
          title: "How strong were the gusts in the biggest storms on record?",
          kind: "ladder",
          x: { label: "Storm", unit: "case", cases: storms },
          y: { label: "Strongest 3-second gust", unit: "ms" },
          series: windSeries,
          notes: ["Thunderstorm gusts vary more than one airport can see, so their numbers are shown as a range in the report.", "Street gusts come from the block model at 1.5 m cells; buildings shelter the street from most storms."],
        },
      ],
    },
    { key: "fire", ran: "Not run: this is a city block, far from wildland.", charts: [] },
  ],
};
writeFileSync(new URL("../../src/lib/playground/sample-playground.json", import.meta.url), JSON.stringify(out) + "\n");
console.log("wrote", JSON.stringify(out).length, "bytes");
