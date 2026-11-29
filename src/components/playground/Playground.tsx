"use client";

import * as React from "react";
import { FloodLab } from "@/components/house/FloodLab";
import { MODEL_NAMES } from "@/lib/model-names";
import type { HazardKey } from "@/lib/house/types";
import { toLattice, type LabSource, type Lattice } from "@/lib/house/flood-lab";
import { relevant, seriesFor, type Playground as PG, type Reach } from "@/lib/playground/types";
import { offlineData, offlineHtml } from "@/lib/playground/offline";
import { PlayChart } from "./PlayChart";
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
  const store = `${planKey}:playground`;
  const [on, setOn] = React.useState<string[]>([]);
  const [tab, setTab] = React.useState<HazardKey>(pg.hazards[0]?.key ?? "flood");
  const [ask, setAsk] = React.useState<{ state: "idle" | "busy" | "done" | "error"; text?: string }>({ state: "idle" });
  const source = React.useRef<LabSource | null>(null);
  const onSource = React.useCallback((s: LabSource) => {
    source.current = s;
  }, []);

  React.useEffect(() => {
    // Read once after hydration (the server has no storage); same pattern as PlanCard.
    const load = () => {
      try {
        const s = localStorage.getItem(store);
        if (s) setOn(JSON.parse(s));
      } catch {
        /* storage off: start with nothing on */
      }
    };
    load();
  }, [store]);
  const toggle = (id: string) =>
    setOn((cur) => {
      const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
      try {
        localStorage.setItem(store, JSON.stringify(next));
      } catch {
        /* fine */
      }
      return next;
    });

  const waitingFor = (key: HazardKey) => relevant(pg.projects, on, key).filter((p) => p.reach[key] === "next");
  const toRun = pg.projects.filter((p) => on.includes(p.id) && Object.values(p.reach).includes("next"));

  async function request() {
    if (!requestUrl) return;
    setAsk({ state: "busy" });
    try {
      const res = await fetch(requestUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projects: toRun.map((p) => p.id) }) });
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      setAsk(res.ok ? { state: "done", text: `Asked. ${toRun.map((p) => p.name).join(", ")} will run for your house with your next update.` } : { state: "error", text: j.error ?? "That didn't save." });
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

  return (
    <div className="pg">
      <aside className="pg-side">
        <div className="hx-card">
          <div className="kicker">Your projects</div>
          <p className="pg-hint">Turn one on and every model below shows what it does.</p>
          <ul className="pg-projects">
            {pg.projects.map((p) => (
              <li key={p.id}>
                <label>
                  <input type="checkbox" checked={on.includes(p.id)} onChange={() => toggle(p.id)} />
                  <span>
                    <b>{p.name}</b>
                    <small>
                      {p.what}
                      {p.cost && ` ${p.cost.text} (${p.cost.source}).`}
                    </small>
                    <span className="pg-chips">
                      {(Object.entries(p.reach) as [HazardKey, Reach][])
                        .filter(([, r]) => r !== "none")
                        .map(([k, r]) => (
                          <span key={k} style={{ color: COLOUR[k] }}>
                            {WORD[k]}: {REACH[r]}
                          </span>
                        ))}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </div>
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
            <p className="pg-hint">Turn on a project marked “next update” and you can ask the models to run it for your house.</p>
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
                  <p className="pg-hint">These answer as you move them, from the flood model of your own yard.</p>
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
  );
}
