import type { Route } from "next";
import Link from "next/link";
import { MODEL_NAMES } from "@/lib/model-names";
import { HAZARD_ORDER, type HazardFinding, type HouseBundle } from "@/lib/house/types";
import { COLOUR, HAZARD_WORD } from "@/components/house/HouseDashboard";
import type { Audience } from "@/lib/share/shares";
import { viewLine } from "@/lib/house/view";
import { PrintButton } from "./PrintButton";
import "./share.css";

/** A line for the reader, by who the owner said the link is for. Plain, and nothing they must act on. */
const FOR_YOU: Record<Audience, string | null> = {
  partner: "The full account has a what-if lab where fixes can be tried on this house. Ask for a look together.",
  family: null,
  agent: "Any buyer can order a report like this for a house we cover, usually within a week, inside a normal inspection window.",
  insurer:
    "Each finding in the full report gives its data source, method, model version and how sure it is. Ask the owner for the full report if this link does not include it.",
  contractor: "The owner may ask about fixes such as drains, grading, shade or wall sealing. The full report shows where water, heat and wind reach the walls.",
  other: null,
};

/**
 * The one-page summary: what a person the buyer shares with sees, and what
 * the buyer can print. One finding per hazard, in the dashboard's order, each
 * printed exactly as the report's headline rules wrote it (HouseBundle).
 * Never more than the share allows: the house is named only when the buyer
 * chose so, and the full report is offered only then.
 */
export function ShareSummary({
  house,
  greeting,
  note,
  noteFrom,
  title,
  delivered,
  audience,
  fullHref,
  until,
  banner,
  ctaHref = "/report/sample",
}: {
  house: HouseBundle | null;
  greeting: string;
  note: string | null;
  noteFrom: string | null;
  /** The address when the share shows the house; else a plain description. */
  title: string;
  delivered: string | null;
  audience: Audience;
  fullHref: string | null;
  /** "works until …" words, or null for the owner's own copy. */
  until: string | null;
  /** A strip above everything, e.g. "Preview: this is what Sam sees". */
  banner?: React.ReactNode;
  ctaHref?: string;
}) {
  const byKey = new Map((house?.hazards ?? []).map((h) => [h.key, h]));
  const hazards = HAZARD_ORDER.map((k) => byKey.get(k)).filter((h): h is HazardFinding => !!h);
  const forYou = FOR_YOU[audience];
  return (
    <article className="sx" aria-label="One-page summary">
      {banner && <div className="sx-banner no-print">{banner}</div>}
      <div className="sx-bar" aria-hidden>
        {HAZARD_ORDER.map((k) => (
          <i key={k} style={{ background: COLOUR[k] }} />
        ))}
      </div>
      <header className="sx-head">
        <div className="kicker">SPARC Labs Field Kit · one-page summary · view only</div>
        <h1>{greeting}</h1>
        {note && (
          <blockquote className="sx-note">
            <p>{note}</p>
            {noteFrom && <cite>{noteFrom}</cite>}
          </blockquote>
        )}
      </header>

      <section className="sx-house" aria-label="The house">
        <div>
          <div className="kicker">The house</div>
          <h2>{title}</h2>
          {house?.about && <p>{house.about}</p>}
          {viewLine(house?.view) && <p className="sx-view">{viewLine(house?.view)}</p>}
        </div>
        <dl className="sx-facts">
          <div>
            <dt>Report</dt>
            <dd>v{house?.report ?? "1.0"}</dd>
          </div>
          {delivered && (
            <div>
              <dt>Delivered</dt>
              <dd>{delivered}</dd>
            </div>
          )}
          <div>
            <dt>Hazards</dt>
            <dd>{hazards.length || 5}</dd>
          </div>
        </dl>
      </section>

      {hazards.length > 0 ? (
        <ol className="sx-rows" aria-label="Findings by hazard">
          {hazards.map((h) => (
            <li key={h.key} style={{ ["--c" as string]: COLOUR[h.key] }} data-lab={h.lab}>
              <div className="sx-what">
                <b>{HAZARD_WORD[h.key]}</b>
                <span className="mono">{MODEL_NAMES[h.key].name}</span>
              </div>
              <div>
                <h3>{h.headline}</h3>
                <p>{h.line}</p>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="sx-wait">The one-page findings are still being added to this house.{fullHref ? " The full report below has every one." : ""}</p>
      )}

      <div className="sx-actions no-print">
        {fullHref && (
          <a className="btn btn-accent" href={fullHref}>
            Download the full report (PDF) <span className="arrow">→</span>
          </a>
        )}
        <PrintButton />
      </div>

      <section className="sx-read" aria-label="Reading this page">
        <p>
          Every line above is printed exactly as the full report states it. The findings come from SPARC Labs’ own flood, heat, ground,
          wind and wildfire models, run for this house and the streets around it, with public data. The full report gives the evidence
          and the limits for each one{fullHref ? "" : ", and the owner can share it with you"}.{" "}
          <Link href={"/how-we-test" as Route}>How we test our models</Link>.
        </p>
        {forYou && <p>{forYou}</p>}
      </section>

      <div className="sx-foot">
        <span className="mono">{until ?? "Your own copy"} · sparclabs.co</span>
        <Link className="no-print" href={ctaHref as Route}>
          See what a report covers <span className="arrow">→</span>
        </Link>
      </div>
    </article>
  );
}
