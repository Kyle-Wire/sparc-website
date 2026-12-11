import type { Route } from "next";
import Link from "next/link";
import { MODEL_NAMES } from "@/lib/model-names";
import { HAZARD_ORDER, type HazardFinding, type HouseBundle, type HazardKey } from "@/lib/house/types";
import { viewLine } from "@/lib/house/view";
import { PlanCard } from "./PlanCard";
import "./house.css";

export const COLOUR: Record<HazardKey, string> = {
  flood: "var(--flood)",
  heat: "var(--heat)",
  ground: "var(--ground)",
  wind: "var(--wind)",
  fire: "var(--fire)",
};
export const HAZARD_WORD: Record<HazardKey, string> = { flood: "Flood", heat: "Heat", ground: "Ground", wind: "Wind", fire: "Wildfire" };

export interface Download {
  label: string;
  href: string | null;
  note?: string;
}

export interface StormCard {
  /** Stage words, e.g. "Quiet" or "Watching: high tide Thursday". */
  title: string;
  text: string;
  /** Colour of the dot. */
  tone: "quiet" | "watching" | "preparing";
  foot: string;
}

/**
 * "Your house": the first page a buyer sees after delivery. One finding per
 * hazard, each with a way into the what-if lab, then the plan, the downloads
 * and the updates. Shared by the signed-in account and the public demo.
 */
export function HouseDashboard({
  house,
  hello,
  kicker,
  labHref,
  downloads,
  storm,
  updates,
  planKey,
  playgroundHref = null,
  liveHref = null,
  natureHref = null,
  shareHref,
}: {
  house: HouseBundle;
  hello: string;
  kicker: string;
  labHref: string | null;
  downloads: Download[];
  storm: StormCard;
  updates: string[];
  planKey: string;
  playgroundHref?: string | null;
  /** The live page: today's forecasts at the house and its record. */
  liveHref?: string | null;
  /** The nature profile; null while the feature is off or the house has no profile file. */
  natureHref?: string | null;
  /** The share page; absent where sharing isn't offered. */
  shareHref?: string | null;
}) {
  const byKey = new Map(house.hazards.map((h) => [h.key, h]));
  const hazards = HAZARD_ORDER.map((k) => byKey.get(k)).filter((h): h is HazardFinding => !!h);
  const dot = storm.tone === "quiet" ? "var(--wind)" : storm.tone === "watching" ? "var(--amber-ink)" : "var(--heat)";
  return (
    <div className="hx">
      <div className="hx-bar" aria-hidden>
        {HAZARD_ORDER.map((k) => (
          <i key={k} style={{ background: COLOUR[k] }} />
        ))}
      </div>
      <div className="hx-hello">
        <div>
          <div className="kicker">{kicker}</div>
          <h2>{hello}</h2>
          <p>{house.about}</p>
          {viewLine(house.view) && (
            <p className="hx-view" style={{ fontSize: 13, color: "var(--muted)", marginTop: 8 }}>
              {viewLine(house.view)}
            </p>
          )}
          {shareHref && (
            <div className="row" style={{ gap: 10, marginTop: 16, flexWrap: "wrap" }}>
              <Link className="btn btn-sm" href={shareHref as Route}>
                Share with your partner, agent or insurer <span className="arrow">→</span>
              </Link>
            </div>
          )}
        </div>
        <div className="hx-card" aria-label="Field Station">
          <div className="kicker">Field Station</div>
          <h3>
            <span className="hx-dot" style={{ ["--c" as string]: dot }} aria-hidden />
            {storm.title}
          </h3>
          <p>{storm.text}</p>
          <p className="mono" style={{ fontSize: 11, marginTop: 10, color: "var(--muted)" }}>
            {storm.foot}
          </p>
        </div>
      </div>

      <div className="hx-hazards">
        {hazards.map((h) => (
          <HazardCard key={h.key} h={h} labHref={labHref} />
        ))}
      </div>

      {liveHref && (
        <Link href={liveHref as Route} className="hx-card hx-play">
          <div>
            <div className="kicker">Your home, live</div>
            <h3>What&apos;s happening around your house today?</h3>
            <p>What it feels like outside, the rivers and tides nearby, official alerts and Field Station, the ground under the block, and your house&apos;s record.</p>
          </div>
          <span className="btn btn-sm">Open live →</span>
        </Link>
      )}

      {natureHref && (
        <Link href={natureHref as Route} className="hx-card hx-play">
          <div>
            <div className="kicker">Nature on the lot</div>
            <h3>How does your ground live alongside plants and wildlife?</h3>
            <p>Six measured parts, from living cover to the rain your lot keeps, each beside what is typical for your block, and what would change them.</p>
          </div>
          <span className="btn btn-sm">Open nature →</span>
        </Link>
      )}

      {playgroundHref && (
        <Link href={playgroundHref as Route} className="hx-card hx-play">
          <div>
            <div className="kicker">Your home playground</div>
            <h3>What if you change the house?</h3>
            <p>Turn on a French drain, a shade tree or a fence and see what every model says, storm by storm and hour by hour. Keep a copy that works offline.</p>
          </div>
          <span className="btn btn-accent btn-sm">Open the playground →</span>
        </Link>
      )}

      <div className="hx-row3">
        <PlanCard storageKey={planKey} labHref={labHref} />
        <div className="hx-card">
          <div className="kicker">Downloads</div>
          <ul className="hx-list">
            {downloads.map((d) => (
              <li key={d.label}>
                {d.href ? <a href={d.href}>{d.label}</a> : <span style={{ color: "var(--muted)" }}>{d.label}</span>}
                {d.note && <div className="mono" style={{ fontSize: 11, color: "var(--muted)" }}>{d.note}</div>}
              </li>
            ))}
          </ul>
        </div>
        <div className="hx-card">
          <div className="kicker">Updates</div>
          <ul className="hx-list">
            {updates.map((u) => (
              <li key={u}>{u}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function HazardCard({ h, labHref }: { h: HazardFinding; labHref: string | null }) {
  const name = MODEL_NAMES[h.key].name;
  const lab =
    h.lab === "ready" && labHref ? (
      <Link className="btn btn-accent btn-sm" href={labHref as Route}>
        Try fixes →
      </Link>
    ) : null;
  const foot =
    h.lab === "ready"
      ? labHref
        ? "Fixes ready to test"
        : "What-if lab not offered for this house"
      : h.lab === "explore"
        ? "Measured, not modeled: nothing to test"
        : h.lab === "soon"
          ? `Fixes to test from ${h.when ?? "later"}`
          : "Shown for every house";
  return (
    <article className="hx-card hx-hazard" data-lab={h.lab} style={{ ["--c" as string]: COLOUR[h.key] }}>
      <div className="kicker">
        {HAZARD_WORD[h.key]} · {name}
      </div>
      <h3>{h.headline}</h3>
      <p>{h.line}</p>
      <div className="hx-foot">
        {lab}
        <span className="mono">{foot}</span>
      </div>
    </article>
  );
}
