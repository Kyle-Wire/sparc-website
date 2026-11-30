"use client";

import * as React from "react";
import { FloodLab } from "@/components/house/FloodLab";
import { MODEL_NAMES } from "@/lib/model-names";
import type { HazardKey } from "@/lib/house/types";
import { toLattice, type LabSource, type Lattice } from "@/lib/house/flood-lab";
import { relevant, seriesFor, type Playground as PG, type Reach } from "@/lib/playground/types";
import { offlineData, offlineHtml } from "@/lib/playground/offline";
import { PlayChart } from "./PlayChart";
import { SketchPad } from "./SketchPad";
import { checkSketch, demoPlan, emptySketch, planFromMap, projectsOn, type Plan, type Sketch } from "@/lib/playground/sketch";
import "@/components/house/house.css";
import "./playground.css";

const COLOUR: Record<HazardKey, string> = { flood: "var(--flood)", heat: "var(--heat)", ground: "var(--ground)", wind: "var(--wind)", fire: "var(--fire)" };
const WORD: Record<HazardKey, string> = { flood: "Flood", heat: "Heat", ground: "Ground", wind: "Wind", fire: "Wildfire" };
const REACH: Record<Reach, string> = { live: "test now", ran: "runs ready", next: "next update", advice: "advice", none: "" };

type FloodProps = { lattice: Lattice } | { files: { engine: string; model: string } } | null;

/**
 * The home playground: pick projects for the house and see, model by model,
 * what the runs say. A project moves a chart only through a run made with it
 * (src/lib/playground/types.ts); otherwise the chart says the run is coming.
 * Flood fixes answer live from the house's own emulator (the what-if lab).
 */
export function Playground({ pg, flood, planKey, requestUrl }: { pg: PG; flood: FloodProps; planKey: string; requestUrl: string | null }) {
  const store = `${planKey}:sketch`;
  const demo = !!flood && "lattice" in flood;
  const [plan, setPlan] = React.useState<Plan | null>(() => (demo ? demoPlan() : null));
  const [sketch, setSketch] = React.useState<Sketch>(() => emptySketch(plan));
  const on = React.useMemo(() => projectsOn(sketch), [sketch]);
  const [tab, setTab] = React.useState<HazardKey>(pg.hazards[0]?.key ?? "flood");
  const [ask, setAsk] = React.useState<{ state: "idle" | "busy" | "done" | "error"; text?: string }>({ state: "idle" });
  const source = React.useRef<LabSource | null>(null);
  const onSource = React.useCallback(
    (s: LabSource) => {
      source.current = s;
      if (!demo && s.map) {
        const p = planFromMap(s.map);
        if (p) {
          setPlan(p);
          setSketch((cur) => (cur.items.length ? cur : { ...cur, frame: p.frame }));
        }
      }
    },
    [demo],
  );

  React.useEffect(() => {
    // Read once after hydration (the server has no storage); same pattern as PlanCard.
    const load = () => {
      try {
        const s = checkSketch(JSON.parse(localStorage.getItem(store) ?? "null"));
        if (s) setSketch(s);
      } catch {
        /* storage off: start with nothing on */
      }
    };
    load();
  }, [store]);
  const change = (next: Sketch) => {
    setSketch(next);
    setAsk({ state: "idle" });
    try {
      localStorage.setItem(store, JSON.stringify(next));
    } catch {
      /* fine */
    }
  };

  const waitingFor = (key: HazardKey) => relevant(pg.projects, on, key).filter((p) => p.reach[key] === "next");
  // A drawn project runs for the house as drawn, even where the live lab answers for its own layout.
  const toRun = pg.projects.filter((p) => on.includes(p.id) && Object.values(p.reach).some((r) => r === "next" || r === "live" || r === "ran"));

  async function request() {
    if (!requestUrl) return;
    setAsk({ state: "busy" });
    try {
      const res = await fetch(requestUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projects: toRun.map((p) => p.id), sketch }) });
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      setAsk(res.ok ? { state: "done", text: `Sent. ${toRun.map((p) => p.name).join(", ")} will run for your house, as you drew ${toRun.length > 1 ? "them" : "it"}, with your next update.` } : { state: "error", text: j.error ?? "That didn't save." });
    } catch {
      setAsk({ state: "error", text: "That didn't send. Check your connection and try again." });
    }
  }

  function download() {
    const lattice = flood && "lattice" in flood ? flood.lattice : source.current ? toLattice(source.current) : null;
    const html = offlineHtml(offlineData(pg, lattice, on));
    const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `SPARC-Labs-playground-${pg.label.replace(/[^A-Za-z0-9]+/g, "-")}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  const planNote = !plan
    ? "Your lot's plan comes with your flood model. Until then, add projects here and the models put each one where it usually goes."
    : plan.frame.kind === "demo"
      ? "A drawing of a row-house lot for this demo, not Sample A's real lot. On your own house this is your lot, from its 1 m flood model, with north up."
      : "Your lot, from its 1 m flood model. North is up. Your sketch stays in this browser until you send it.";

  return (
    <div className="pg-wrap">
      <section className="hx-card pg-sketch" aria-labelledby="pg-draw">
        <div className="kicker" id="pg-draw">
          Draw your projects
        </div>
        <p className="pg-hint">
          Sketch a French drain, a rain garden, a tree or a fence where you would put it. Each one starts with typical published values, and every model
          below shows what it estimates.
        </p>
        <SketchPad plan={plan} sketch={sketch} onChange={change} planNote={planNote} />
      </section>
      <div className="pg">
      <aside className="pg-side">
        <div className="hx-card">
          <div className="kicker">Ask the models</div>
          {toRun.length ? (
            <>
              <p className="pg-hint">
                {toRun.map((p) => p.name).join(", ")} {toRun.length > 1 ? "need" : "needs"} a run for your house. Runs are free with your updates for the first year.
              </p>
              {requestUrl ? (
                <button className="btn btn-accent btn-sm" onClick={request} disabled={ask.state === "busy" || ask.state === "done"}>
                  {ask.state === "busy" ? "Sending…" : "Run these for my house"}
                </button>
              ) : (
                <p className="pg-hint">On your own house this button sends them to the models.</p>
              )}
              {ask.text && (
                <p className="pg-hint" role="status" style={{ color: ask.state === "error" ? "var(--accent)" : undefined }}>
                  {ask.text}
                </p>
              )}
            </>
          ) : (
            <p className="pg-hint">Draw a project above and you can send it to the models, to run for your house as you drew it.</p>
          )}
        </div>
        <div className="hx-card">
          <div className="kicker">Keep a copy</div>
          <p className="pg-hint">One file with every chart and the flood fixes. It opens with no internet and no account.</p>
          <button className="btn btn-sm" onClick={download}>
            Download your playground
          </button>
        </div>
      </aside>

      <div className="pg-main">
        <div className="pg-summary" role="tablist" aria-label="Models">
          {pg.hazards.map((h) => {
            const wait = waitingFor(h.key);
            const live = relevant(pg.projects, on, h.key).filter((p) => p.reach[h.key] === "live");
            const line =
              h.charts.length === 0 && h.key !== "flood"
                ? "Not run for this house"
                : live.length
                  ? `${live.map((p) => p.name).join(", ")}: try it below`
                  : wait.length
                    ? `${wait.length} project${wait.length > 1 ? "s" : ""} waiting for a run`
                    : h.key === "ground"
                      ? "Measured: projects don't change it"
                      : on.length
                        ? "None of your projects touch this"
                        : ((n) => `${n} view${n === 1 ? "" : "s"}`)(h.charts.length + (h.key === "flood" && flood ? 1 : 0));
            return (
              <button key={h.key} role="tab" aria-selected={tab === h.key} className="pg-tile" style={{ ["--c" as string]: COLOUR[h.key] }} onClick={() => setTab(h.key)}>
                <span className="kicker">
                  {WORD[h.key]} · {MODEL_NAMES[h.key].name}
                </span>
                <span>{line}</span>
              </button>
            );
          })}
        </div>

        {pg.hazards.map((h) => {
          const rel = relevant(pg.projects, on, h.key).map((p) => p.id);
          return (
            <section key={h.key} className="pg-panel" hidden={tab !== h.key} style={{ ["--c" as string]: COLOUR[h.key] }}>
              <p className="pg-ran">
                <span className="kicker">What was run</span> {h.ran}
              </p>
              {h.charts.map((c) => {
                const { withProjects, missing } = seriesFor(c, rel);
                const waiting = missing ? pg.projects.filter((p) => rel.includes(p.id) && p.reach[h.key] !== "live").map((p) => p.name) : [];
                return <PlayChart key={c.id} chart={c} mine={withProjects} waiting={waiting} accent="var(--accent)" />;
              })}
              {h.key === "flood" && flood && (
                <div className="pg-lab">
                  <h3>Try the fixes</h3>
                  <p className="pg-hint">These answer as you move them, from the flood model of your own yard. They test a drain along the back wall and a garden in the yard, the layout the model learned; your sketch above runs as you drew it with your next update.</p>
                  {"lattice" in flood ? (
                    <FloodLab lattice={flood.lattice} planKey={planKey} sample onSource={onSource} />
                  ) : (
                    <FloodLab files={flood.files} planKey={planKey} sample={false} onSource={onSource} />
                  )}
                </div>
              )}
              {h.charts.length === 0 && h.key !== "flood" && <p className="pg-hint">{MODEL_NAMES[h.key].name} has nothing to show for this house.</p>}
            </section>
          );
        })}
      </div>
      </div>
    </div>
  );
}
