import type { Route } from "next";
import Link from "next/link";
import type { Forecast } from "@/lib/live/parse";
import type { ProjectRow, StormPassed } from "@/lib/live/record";
import type { Tile } from "@/lib/live/view";
import { LiveChart } from "./LiveChart";
import { NoteForms } from "./NoteForms";
import "./live.css";

const COLOUR: Record<Tile["key"], string> = { heat: "var(--heat)", water: "var(--flood)", storm: "var(--accent)", ground: "var(--ground)", wind: "var(--wind)" };

export interface HomeLiveProps {
  label: string;
  nowLabel: string;
  area: string | null;
  tiles: Tile[];
  forecast: (Forecast & { timeZone: string | null }) | null;
  forecastWhy: string | null;
  rain: string;
  report: string | null;
  projects: ProjectRow[];
  storms: StormPassed[];
  /** Where the household's notes go; null on the demo. */
  post: { projects: string; observations: string } | null;
  catalog: { id: string; name: string }[];
  playgroundHref: string;
}

/**
 * The household's live page: today's official forecasts for the house's area,
 * the house's own record (projects built, storms that passed) and two ways to
 * add to it. Layout from the approved mockup (Kyle, 29 Nov 2026).
 */
export function HomeLive(p: HomeLiveProps) {
  return (
    <div className="lv">
      <div className="lv-top">
        <div>
          <div className="kicker">Your home, live · {p.label}</div>
          <h2>{p.nowLabel}</h2>
          {p.area && <p className="lv-sub">Forecasts are for your area ({p.area}), about 2 km across.</p>}
        </div>
        <div className="lv-chips">
          {p.tiles.filter((t) => t.key === "storm").map((t) => (
            <span key={t.key} className={`lv-chip ${t.tone}`}><i aria-hidden />Field Station: {t.big}</span>
          ))}
          {p.report && <span className="lv-chip plain">Report {p.report}</span>}
        </div>
      </div>

      <section aria-labelledby="lv-now">
        <h3 id="lv-now" className="kicker">Now, around your house</h3>
        <div className="lv-grid">
          {p.tiles.map((t) => (
            <div key={t.key} className="hx-card lv-tile" style={{ ["--c" as string]: COLOUR[t.key] }}>
              <div className="lv-tile-head">
                <h4>{t.title}</h4>
                {t.tone !== "plain" && <span className={`lv-chip ${t.tone}`}>{t.tone === "quiet" ? "calm" : t.tone === "watch" ? "worth a look" : "act on it"}</span>}
              </div>
              {t.big && (
                <div className="lv-big">
                  {t.big}
                  {t.unit && <span> {t.unit}</span>}
                </div>
              )}
              {t.side && <p className="lv-side">{t.side}</p>}
              <p>{t.text}</p>
              {t.note && <p className="lv-note">{t.note}</p>}
              <p className="mono lv-src">{t.source}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="hx-card" aria-labelledby="lv-48">
        <div className="lv-head"><h3 id="lv-48">Next 48 hours</h3><span className="lv-sub">{p.rain}</span></div>
        {p.forecast ? <LiveChart f={p.forecast} tz={p.forecast.timeZone} /> : <p>{p.forecastWhy}</p>}
        <p className="lv-sub">
          Feels-like is the National Weather Service&apos;s: heat index when it is humid, wind chill when it is cold. It is not the thermal
          comfort (PET) in your report, which is figured for your own front step in sun and in shade.
        </p>
      </section>

      <div className="lv-two">
        <section className="hx-card" aria-labelledby="lv-storms">
          <div className="lv-head"><h3 id="lv-storms">Storms that passed</h3><span className="lv-sub">What we said, what happened</span></div>
          {p.storms.length ? (
            <div className="lv-scroll">
              <table className="lv-table">
                <thead><tr><th>Storm</th><th>We said</th><th>Measured</th><th>You saw</th></tr></thead>
                <tbody>
                  {p.storms.map((s) => (
                    <tr key={`${s.name}-${s.on}`}>
                      <td>{s.name}<br /><span className="lv-sub">{s.on}</span></td>
                      <td>{s.said.join("; ")}</td>
                      <td>{s.measured.join("; ")}</td>
                      <td>{s.seen?.join("; ") || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>
              No storm has passed your house since your report. After one does, we replay what fell through your house&apos;s own models and
              put what we said next to what was measured. Where they disagree, it shows here.
            </p>
          )}
        </section>

        <section className="hx-card" aria-labelledby="lv-projects">
          <div className="lv-head"><h3 id="lv-projects">Your projects</h3><span className="lv-sub">Built projects change the next results</span></div>
          {p.projects.length ? (
            <table className="lv-table">
              <thead><tr><th>Project</th><th>Built</th><th>What it changes</th></tr></thead>
              <tbody>
                {p.projects.map((r) => (
                  <tr key={`${r.name}-${r.built}`}>
                    <td>{r.name}</td>
                    <td className="lv-n">{r.built}</td>
                    <td>{r.effect.map((e) => <span key={e.word} className={`lv-chip ${e.tone}`}>{e.word}</span>)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p>Nothing recorded yet. When you build a rain garden, plant a tree or put in a backwater valve, add it here and the models take it from the next update.</p>
          )}
          <Link className="btn btn-sm" href={p.playgroundHref as Route}>Try a project first →</Link>
        </section>
      </div>

      <NoteForms post={p.post} catalog={p.catalog} />
    </div>
  );
}
