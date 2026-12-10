import Link from "next/link";
import Image from "next/image";
import type { Route } from "next";
import { JOURNEY, type JourneyKey } from "@/lib/copy/marketing";
import { REPORT, formatPrice, priceShown } from "@/lib/payments";
import { FIELD_STATION_MONTH, FIELD_STATION_FREE_MONTHS } from "@/lib/copy/legal";

// The four steps of the site, drawn one way everywhere (rethink for clarity, 10 Dec 2026; Kyle: "some pages
// aren't necessarily consistent"). On the home page it is the full set of cards with a picture each
// (variant "cards"). On every other main page it is the same closing strip (variant "strip"), with the page you
// are on marked, so each page ends the same way and always says what comes before and after it.

function tags(): Record<JourneyKey, string> {
  return {
    lookup: "free",
    kit: priceShown() ? `${formatPrice(REPORT.priceCents)} a home` : "one home",
    station: `${FIELD_STATION_FREE_MONTHS} months free, then ${FIELD_STATION_MONTH}/mo`,
    whatif: "free to try",
  };
}

const HZ: Record<JourneyKey, string> = { lookup: "var(--ink)", kit: "var(--flood)", station: "var(--wind)", whatif: "var(--ground)" };

function Picture({ k }: { k: JourneyKey }) {
  if (k === "lookup")
    return (
      <div className="jr-pic jr-record" aria-hidden>
        <span>Is it in a FEMA flood zone?</span>
        <span>Have neighbors made flood claims?</span>
        <span>Which storms passed close?</span>
        <span>How much is trees, how much pavement?</span>
      </div>
    );
  const src = k === "kit" ? "/samples/package/plate-flood.webp" : k === "station" ? "/hub/thumb-rain.jpg" : "/home/whatif-block.jpg";
  return (
    <div className="jr-pic" aria-hidden>
      <Image src={src} alt="" width={480} height={300} />
    </div>
  );
}

export function Journey({ variant = "strip", current, title = "Where to next." }: { variant?: "cards" | "strip"; current?: JourneyKey; title?: string }) {
  const tag = tags();
  if (variant === "cards")
    return (
      <ol className="jr jr-cards">
        {JOURNEY.map((s) => (
          <li key={s.key} style={{ ["--hz" as string]: HZ[s.key] }}>
            <Link href={s.href as Route} className="jr-card">
              <Picture k={s.key} />
              <span className="jr-n">
                {s.n} · {tag[s.key]}
              </span>
              <strong>{s.name}</strong>
              <span className="jr-line">{s.line}</span>
              <span className="jr-cta">
                {s.cta} <span className="arrow">→</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    );
  return (
    <section className="jr-band" aria-label="The four steps">
      <div className="wrap">
        <h2 className="jr-title">{title}</h2>
        <ol className="jr jr-strip">
          {JOURNEY.map((s) => (
            <li key={s.key} style={{ ["--hz" as string]: HZ[s.key] }} data-here={s.key === current ? "" : undefined}>
              <Link href={s.href as Route} aria-current={s.key === current ? "page" : undefined}>
                <span className="jr-n">
                  {s.n} · {s.key === current ? "you are here" : tag[s.key]}
                </span>
                <strong>{s.name}</strong>
                <span className="jr-line">{s.line}</span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
