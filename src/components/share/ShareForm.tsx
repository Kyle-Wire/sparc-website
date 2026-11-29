"use client";

import { useState } from "react";
import { AUDIENCES, DEFAULT_EXPIRY, EXPIRY_DAYS } from "@/lib/share/shares";

const DAYS_LABEL: Record<number, string> = { 7: "A week", 30: "A month", 90: "Three months", 365: "A year" };

/**
 * "Make a link": who it is for, what it shows, how long it works. Private by
 * default: the house is named only if the buyer ticks it (their profile sets
 * the starting tick), and the full report goes only with a named house.
 */
export function ShareForm({ action, showHouseDefault, demo = false }: { action: string | null; showHouseDefault: boolean; demo?: boolean }) {
  const [showHouse, setShowHouse] = useState(showHouseDefault);
  const [full, setFull] = useState(showHouseDefault);
  return (
    <form className="sh-form" method="post" action={action ?? undefined} onSubmit={demo ? (e) => e.preventDefault() : undefined}>
      <fieldset>
        <legend>Who is it for</legend>
        <div className="sh-two">
          <label>
            They are
            <select className="input" name="audience" defaultValue="partner">
              {AUDIENCES.map((a) => (
                <option key={a.value} value={a.value}>{a.label}</option>
              ))}
            </select>
          </label>
          <label>
            Their first name <small>Optional. It greets them on the page.</small>
            <input className="input" name="recipient" maxLength={60} autoComplete="off" placeholder="Sam" />
          </label>
        </div>
        <label>
          A note to them <small>Optional, up to 300 characters.</small>
          <textarea className="input" name="note" maxLength={300} rows={2} placeholder="Here’s the report on the house. Flood looks fine; worth a look at the heat." />
        </label>
      </fieldset>

      <fieldset>
        <legend>What it shows</legend>
        <p style={{ margin: 0, fontSize: 14, color: "var(--ink-2)" }}>Every link shows the one-page summary: one finding for each hazard. Nobody can change anything through it.</p>
        <label className="chk">
          <input
            type="checkbox"
            name="show_house"
            checked={showHouse}
            onChange={(e) => {
              setShowHouse(e.target.checked);
              if (!e.target.checked) setFull(false);
            }}
          />
          <span>
            <b>Show which house it is.</b> The street address appears on the page. Off, it reads “their house”, so a forwarded link
            doesn’t say where you live.
          </span>
        </label>
        <label className="chk" data-off={!showHouse}>
          <input type="checkbox" name="allow_full" checked={full && showHouse} disabled={!showHouse} onChange={(e) => setFull(e.target.checked)} />
          <span>
            <b>Let them download the full report (PDF).</b> {showHouse ? "Every page, maps and evidence included." : "The full report names the house, so this needs the box above."}
          </span>
        </label>
      </fieldset>

      <fieldset>
        <legend>How long it works</legend>
        <div className="sh-days" role="radiogroup" aria-label="How long the link works">
          {EXPIRY_DAYS.map((d) => (
            <label key={d}>
              <input type="radio" name="days" value={d} defaultChecked={d === DEFAULT_EXPIRY} />
              {DAYS_LABEL[d]}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <button className="btn btn-accent" type="submit" disabled={demo}>
          {demo ? "Make the link (in your own account)" : "Make the link"} <span className="arrow">→</span>
        </button>
      </div>
    </form>
  );
}
