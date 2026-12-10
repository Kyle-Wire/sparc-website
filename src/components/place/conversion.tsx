// The place page's two conversion pieces (docs/design/brand-and-conversion.md s.5).
//
// Both follow map-first-brief.md s.7: the free record is whole, the paid link
// names one open question per hazard, and nothing pressures. The meter counts
// real lookups: a record is "answered" when its source answered, whatever it
// said, so a quiet block and a busy block fill the meter the same way.

import Link from "next/link";
import { METER, OPEN_QUESTION } from "@/lib/copy/marketing";
import { ModelLimit } from "@/components/marketing/ModelLimit";
import { REPORT, formatPrice, priceShown } from "@/lib/payments";

type Hazard = keyof typeof OPEN_QUESTION;

/** One line at the end of a hazard's free section: what the record cannot say. */
export function OpenQuestion({ hazard }: { hazard: Hazard }) {
  return (
    <div className="open-question" data-hazard={hazard}>
      <span className="stamp" data-tone={hazard}>
        open question
      </span>
      <p>{OPEN_QUESTION[hazard]}</p>
      <Link href="/report/sample">
        See a sample report <span className="arrow">→</span>
      </Link>
    </div>
  );
}

export function RecordMeter({ answered, place }: { answered: boolean[]; place: string }) {
  const read = answered.filter(Boolean).length;
  const open = Object.keys(OPEN_QUESTION).length;
  return (
    <div className="record-meter" aria-label={`${METER.read(read, answered.length)}; ${METER.open(open)}`}>
      <span className="stamp" data-tone="muted">
        {METER.label}
      </span>
      <div>
        <div className="bar" aria-hidden>
          {[...answered].sort((a, b) => Number(b) - Number(a)).map((ok, i) => (
            <i key={`r${i}`} data-state={ok ? "read" : "missing"} />
          ))}
          {Array.from({ length: open }, (_, i) => (
            <i key={`o${i}`} data-state="open" />
          ))}
        </div>
        <p className="words" style={{ margin: "6px 0 0" }}>
          <strong>{METER.read(read, answered.length)}</strong> · {METER.open(open)}
        </p>
      </div>
      <Link href={{ pathname: "/start", query: { place } }}>
        {METER.openLink} <span className="arrow">→</span>
      </Link>
    </div>
  );
}

/**
 * The end of the free record: what it cannot show, and the one paid step (outside review, 10 Dec 2026: "a
 * contextual Field Kit invitation after the free results"). It names no hazard as present at the property: the
 * free record never proves that, so the words stay the same on a quiet block and a busy one.
 */
export function FieldKitInvite({ place }: { place: string }) {
  const price = priceShown() ? formatPrice(REPORT.priceCents) : null;
  return (
    <section className="hazard-row kit-invite" aria-labelledby="kit-invite-h">
      <div className="wrap kit-invite-grid">
        <div>
          <span className="stamp" data-tone="muted">
            after the public record
          </span>
          <h2 id="kit-invite-h">Public records are a starting point. They don&apos;t show what happens at one house.</h2>
          <p className="lead">
            A flood zone, a claims count and a tract rating each describe a large area. The SPARC Labs Field Kit runs our
            own flood, heat, ground movement and wind models for the streets around one home, and gives every finding
            with its range, the evidence behind it, and what to check at the house.
          </p>
          <div className="row" style={{ gap: 10, flexWrap: "wrap", marginTop: 18 }}>
            <Link href={{ pathname: "/start", query: { place } }} className="btn btn-accent">
              {price ? `Explore the ${price} Field Kit` : "Explore the Field Kit"} <span className="arrow">→</span>
            </Link>
            <Link href="/report/sample" className="btn">
              See a sample Field Kit
            </Link>
          </div>
          <ModelLimit />
        </div>
        <ul className="kit-invite-list">
          <li data-hazard="flood"><strong>Flood</strong> Where rain runs and stands on this street, storm by storm, and how deep it gets beside the house.</li>
          <li data-hazard="heat"><strong>Heat</strong> How the street air and the feels-like temperature change from sun to shade around the house.</li>
          <li data-hazard="ground"><strong>Ground movement</strong> Whether the ground under the house moves differently from the ground around it, from satellite radar.</li>
          <li data-hazard="wind"><strong>Wind</strong> How storm gusts are sped up or sheltered by the buildings around the house.</li>
          <li className="kit-invite-meta">
            {price ? `${price} for a home, ` : ""}ready within {REPORT.deliveryDays} working days. You pay only when it is ready.
          </li>
        </ul>
      </div>
    </section>
  );
}
