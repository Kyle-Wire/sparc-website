import type { Metadata, Route } from "next";
import Link from "next/link";
import * as React from "react";
import { Nav, Footer } from "@/components/shell/Shell";
import { PageHero } from "@/components/marketing/page-shell";
import { ModelLimit } from "@/components/marketing/ModelLimit";
import { LotBands } from "@/components/commerce/LotBands";
import { RequestForm } from "@/components/journey/RequestForm";
import { parsePlaceSlug, placeSlug } from "@/lib/place/coords";
import { ENGINES, type EngineId } from "@/lib/engines";
import { REPORT, RUSH, checkoutEnabled, formatPrice, lotSizesEnabled, priceShown, rushEnabled, salesMode } from "@/lib/payments";

// Get a report: one path to the SPARC Labs Field Kit (Kyle, 30 Nov 2026: no
// "run it yourself", no choosing hazards, every hazard is in the Field Kit).
// Check the address free, see what is in it, see the price for the lot, then
// order on /report/buy, or, while checkout is off, send a request to a person.
// Old links may still carry ?hazard=; it is read and ignored.

export const metadata: Metadata = {
  title: "Get the SPARC Labs Field Kit",
  // Same as place pages: a page that carries a block in its address is not for search engines.
  robots: { index: false, follow: false },
};
// The price and the order step follow the sale switches, so render per request.
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ place?: string; hazard?: string | string[] }> };

// The hazards every Field Kit carries, in the report's own order (01 the air
// first). Wildfire is not in REPORT.includes, the contract version of the
// list, so it is shown as coming rather than included until it is.
const IN_KIT: EngineId[] = ["wind", "flood", "heat", "ground"];

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="journey-step" aria-labelledby={`step-${n}`}>
      <div className="journey-step-num" aria-hidden>
        {n}
      </div>
      <div className="journey-step-body">
        <h2 id={`step-${n}`}>{title}</h2>
        {children}
      </div>
    </section>
  );
}

export default async function StartPage({ searchParams }: Props) {
  const sp = await searchParams;
  const p = sp.place ? parsePlaceSlug(sp.place) : null;
  const slug = p ? placeSlug(p) : null;
  const onSale = checkoutEnabled();
  const open = salesMode() === "open";
  const shown = priceShown();
  const rush = rushEnabled();
  const checkHref = (slug ? `/check?place=${slug}` : "/check") as Route;
  const buyHref = (slug ? `/report/buy?place=${slug}` : "/report/buy") as Route;
  const kit = IN_KIT.map((id) => ENGINES.find((e) => e.id === id)!);
  const fire = ENGINES.find((e) => e.id === "fire");

  return (
    <>
      <Nav />
      <main id="main">
        <PageHero
          kicker={onSale ? "the SPARC Labs Field Kit · bought once" : "the SPARC Labs Field Kit · by invitation"}
          title="Get the SPARC Labs Field Kit for your home."
          lead="Every model we run, for one home and the land and streets around it: wind, flood, heat and ground movement, in one report. Check the address, see the price for your lot, and order. Nothing is charged on this page."
          accent="var(--flood)"
        />
        <div className="wrap-narrow" style={{ padding: "40px var(--wrap-pad) 72px" }}>
          <div className="journey">
            <Step n={1} title="Check the address, free">
              <p>
                {slug ? (
                  <>
                    You came from the block at <span className="mono">{slug}</span>. Type the house&apos;s address on the
                    check to see, in a few seconds, whether we can model it.
                  </>
                ) : (
                  <>Type the address and see, in a few seconds, whether we have the data to model it. No sign-up.</>
                )}
              </p>
              <Link className="btn" href={checkHref}>
                Check the address <span className="arrow">→</span>
              </Link>
              <p className="journey-aside">
                The Field Kit is for homes: a house, a row home, a condo, or a small apartment building. For a shop, a
                school or any other kind of building, <Link href="/contact">tell us about the project</Link>.
              </p>
            </Step>

            <Step n={2} title="Everything is included">
              <p>You don&apos;t choose hazards. Every Field Kit runs every model we offer for your home.</p>
              <div className="start-kit">
                {kit.map((e) => (
                  <div key={e.id} className="start-kit-item card">
                    <span className="start-kit-name">
                      <span className="hazard-mark" data-hazard={e.id} aria-hidden />
                      {e.hazard} <span className="journey-engine">· {e.name}</span>
                    </span>
                    <span className="start-kit-sum">{e.findings.slice(0, 2).join(". ")}.</span>
                  </div>
                ))}
                {fire && (
                  <div className="start-kit-item card" data-later="true">
                    <span className="start-kit-name">
                      <span className="hazard-mark" data-hazard="fire" aria-hidden />
                      {fire.hazard} <span className="journey-engine">· {fire.name}</span>
                    </span>
                    <span className="start-kit-sum">
                      Coming to the Field Kit for homes that wildfire can reach. Added free to your report when it comes,
                      within your 12 months of updates.
                    </span>
                  </div>
                )}
              </div>
              <ul className="start-list">
                <li>The report, findings first, each with its range, then what to check at the house</li>
                <li>An atlas that opens with no internet, print-ready maps and the data files</li>
                <li>Free corrections for good, and 12 months of updates</li>
                <li>3 months of Field Station, free, then $10 a month or $96 a year if you choose it. Messages have not started yet. Your free months start the day they do.</li>
              </ul>
              <p className="journey-aside">
                <Link href="/report/sample">Read a whole sample report</Link>, free.
              </p>
            </Step>

            <Step n={3} title="Your lot, the price and when it's ready">
              {open ? (
                <>
                  <p>
                    One price for the home, set by the size of the lot, because a bigger lot needs a bigger model.
                  </p>
                  <LotBands open={lotSizesEnabled()} caption="The Field Kit, by lot size" />
                  <p>
                    Ready within {REPORT.deliveryDays} working days, and you pay only when it is ready.
                    {rush
                      ? ` Need it sooner? Rush is within ${RUSH.workingDays} working days for ${formatPrice(RUSH.priceCents)} more, and we drop that fee if we miss the date.`
                      : ""}
                  </p>
                </>
              ) : shown ? (
                <>
                  <p>
                    One price for the home, the same for everyone, set by the size of the lot because a bigger lot needs a
                    bigger model.
                  </p>
                  <LotBands open={false} caption="The Field Kit, by lot size" />
                  <p>
                    While we open, orders are by invitation. The report is ready within {REPORT.deliveryDays} working days,
                    and you pay only when it is ready.
                  </p>
                </>
              ) : (
                <p>
                  The price is set by the size of the lot, because a bigger lot needs a bigger model. Lots up to 100 acres
                  are offered.{" "}
                  {onSale
                    ? `While we open, orders are by invitation: the order page shows the price for your lot, and the report is ready within ${REPORT.deliveryDays} working days.`
                    : `While we open, a person gives you the price in writing before anything is agreed, and the report is ready within ${REPORT.deliveryDays} working days of a yes.`}
                </p>
              )}
            </Step>

            {onSale ? (
              <Step n={4} title="Order it">
                <p>
                  Give the street address on the order page and save a card. Nothing is charged until the report is
                  ready, and nothing at all if we can&apos;t make it.
                </p>
                <ModelLimit />
                <Link className="btn btn-accent" href={buyHref}>
                  Order the SPARC Labs Field Kit <span className="arrow">→</span>
                </Link>
              </Step>
            ) : (
              <Step n={4} title="Send the request">
                <p className="screening-note">
                  <strong>Reports are by invitation while we open, and nothing is charged here.</strong> A person reads
                  your request, tells you what can be modeled at your home, and gives the price in writing before
                  anything is agreed.
                </p>
                <ModelLimit />
                <RequestForm slug={slug} />
              </Step>
            )}
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
