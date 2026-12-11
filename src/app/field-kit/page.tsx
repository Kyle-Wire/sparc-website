import type { Metadata, Route } from "next";
import Link from "next/link";
import * as React from "react";
import { withPage } from "@/lib/seo";
import { Nav, Footer } from "@/components/shell/Shell";
import { PageHero, Section } from "@/components/marketing/page-shell";
import { ModelLimit } from "@/components/marketing/ModelLimit";
import { LotBands } from "@/components/commerce/LotBands";
import { LAYERS } from "@/lib/example/sample-a";
import DATA from "@/lib/copy/samples.json";
import { REPORT, formatPrice, priceShown, salesMode } from "@/lib/payments";
import { FIELD_STATION_MONTH, FIELD_STATION_YEAR, FIELD_STATION_FREE_MONTHS } from "@/lib/copy/legal";
import { Journey } from "@/components/marketing/Journey";

// The SPARC Labs Field Kit, on one page (outside review, 10 Dec 2026; Kyle: "our field kit page could use some
// work"). Until now the menu's Field Kit opened the worked example (/example) and the offer was pieced together
// from /start, /pricing and /report/sample. This page follows the review's order: what it helps you understand,
// the four hazards, the report itself, what you get, how findings are shown, what it does not do, the price,
// coverage and ordering, questions, one action. Every finding quoted is Sample A's, from
// src/lib/example/sample-a.ts (copied from CHI's evidence records); the page pictures are the printed sample.

export const metadata: Metadata = withPage("/field-kit", {
  title: "The SPARC Labs Field Kit",
  description:
    "Our flood, heat, ground movement and wind models, run for the streets around one home: findings first, each with its range and the evidence behind it, then what to check at the house.",
});

const HAZARDS: { id: string; name: string; engine: string; line: string }[] = [
  { id: "flood", name: "Flood", engine: "Alder", line: "How rain runs and stands across the streets and yards around the house, storm by storm, and how deep it gets beside the walls." },
  { id: "heat", name: "Heat", engine: "Ginkgo", line: "How shade, trees, pavement and buildings change the street air and how hot it feels outdoors, in sun and in shade." },
  { id: "ground", name: "Ground movement", engine: "Yew", line: "Whether the ground under the house moves differently from the ground around it, from ten years of satellite radar." },
  { id: "wind", name: "Wind", engine: "Poplar", line: "How the buildings around the house speed up or shelter storm gusts, from decades of station records and a model of the block." },
  { id: "fire", name: "Wildfire", engine: "Ash", line: "What the land around the house gives a fire to work with: past fires nearby, the slope, how dry the plants run through the year, and what stands close to the walls." },
  { id: "cold", name: "Cold and snow", engine: "winter", line: "Where ice lingers out of the January sun, which walls take the cold wind, and where snow drifts and plow banks pile up after a storm." },
];

const GET: { k: string; b: string; s: string }[] = [
  { k: "the report", b: "A PDF, findings first", s: "One plain answer for each hazard on the title page, then each finding with its range, maps of the block, and what to check at the house." },
  { k: "the atlas", b: "Opens with no internet", s: "Every storm and the heat on one interactive map. Pick a storm, compare two, read the depth beside the house." },
  { k: "prints", b: "Seven print-ready maps", s: "PDF and PNG, each with its source at the foot, to hand to an inspector, an engineer or a contractor." },
  { k: "the data", b: "CSV, JSON and GeoTIFF", s: "The findings and the flood depth grids, with every source, date and engine version." },
  { k: "updates", b: "Corrections free for good", s: "And 12 months of updates when a finding changes or a hazard is added. Your original never changes; each update sits beside it." },
  { k: "field station", b: `${FIELD_STATION_FREE_MONTHS} months free`, s: `The house's dashboard after the report, then ${FIELD_STATION_MONTH} a month or ${FIELD_STATION_YEAR} a year only if you choose it. Messages have not started yet; your free months start the day they do.` },
];

const PAGES = [
  { n: 2, cap: "The title page: the block in 3D and one answer per hazard" },
  { n: 9, cap: "Flood: where the water goes in each design storm" },
  { n: 17, cap: "The back pages: what to check at the house, and how sure each finding is" },
];

const FAQ: { q: string; a: React.ReactNode }[] = [
  {
    q: "Is this a home inspection?",
    a: "No. Your inspector checks the house: the roof, the wiring, the foundation they can see. The Field Kit looks at what happens around it. Nobody visits the house, and it covers what an inspection does not.",
  },
  {
    q: "Where can you make one?",
    a: (
      <>
        Homes in the lower 48 states where USGS has a 1 m lidar survey. <Link href="/check">The free address check</Link> tells
        you in a few seconds, before anything is agreed.
      </>
    ),
  },
  {
    q: "When am I charged?",
    a: "Only when the report is ready. If we find we cannot model the place after all, or we are late and you cancel, you pay nothing. If it is materially wrong about what it describes, we refund it in full.",
  },
  {
    q: "Is wildfire included?",
    a: "Yes. Every Field Kit has a wildfire section, for every address: past fires nearby, the slope, how dry the plants run, and what stands close to the walls.",
  },
  {
    q: "How sure are the findings?",
    a: (
      <>
        Every number carries its range and the model&apos;s own error where it was tested. The back pages give each finding one of
        four evidence levels, set by fixed rules. How each model is tested is on <Link href="/how-we-test">methods and tests</Link>.
      </>
    ),
  },
];

export default function FieldKitPage() {
  const shown = priceShown();
  const open = salesMode() === "open";
  const price = formatPrice(REPORT.priceCents);
  const dir = DATA.samples[0].dir;
  return (
    <>
      <Nav active="example" />
      <main id="main">
        <PageHero
          kicker={shown ? `the SPARC Labs Field Kit · ${price} for a home` : "the SPARC Labs Field Kit"}
          title="Know how the land around a home behaves, before you buy it."
          lead="Flood, heat, ground movement, wind, wildfire, and cold and snow, worked out for the streets around one home. Findings first, each with its range and the evidence behind it, then what to check at the house. A report you can read in an evening and keep."
          accent="var(--flood)"
        />

        <div className="wrap fk-actions">
          <Link href="/check" className="btn btn-accent">
            Check your address, free <span className="arrow">→</span>
          </Link>
          <Link href="/report/sample" className="btn">
            Read a whole sample
          </Link>
          <Link href="/example" className="btn btn-ghost">
            Walk through a block in 3D
          </Link>
        </div>

        <Section kicker="what's in every field kit" title="Six hazards, one home, every time.">
          <div className="fk-hazards">
            {HAZARDS.map((h) => (
              <div key={h.id} className="fk-hazard" data-hazard={h.id}>
                <span className="hazard-mark" data-hazard={h.id} aria-hidden />
                <strong>{h.name}</strong>
                <small>{h.engine}</small>
                <p>{h.line}</p>
              </div>
            ))}
          </div>
          <p className="fk-note">
            You don&apos;t choose hazards: every Field Kit covers all six. Hurricanes are followed live in <Link href="/field-station">Field Station</Link>, when one is on its way.{" "}
            <Link href="/models">Meet the models</Link>.
          </p>
        </Section>

        <Section sunken kicker="the report itself" title="Pages from a real sample.">
          <div className="fk-pages">
            {PAGES.map((p) => (
              <figure key={p.n}>
                <Link href={`/report/sample#sample-a` as Route}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`${dir}/a-page-${p.n}.webp`} alt={`Sample A, page ${p.n}: ${p.cap}`} loading="lazy" />
                </Link>
                <figcaption>{p.cap}</figcaption>
              </figure>
            ))}
          </div>
          <p className="fk-note">Sample A, a rowhouse on South Street, Philadelphia. The address is withheld and no map marks the house.</p>
        </Section>

        <Section kicker="what you get" title="A report, and everything to look closer.">
          <div className="fk-get">
            {GET.map((g) => (
              <div key={g.k} className="card fk-get-item">
                <span className="kicker">{g.k}</span>
                <strong>{g.b}</strong>
                <p>{g.s}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section sunken kicker="how findings are shown" title="The answer first, then how we know and how sure we are.">
          <p className="fk-lead">
            Every finding is laid out the same way. These are Sample A&apos;s, as printed.
          </p>
          <div className="fk-findings">
            {LAYERS.map((l) => {
              const f = l.figures[0];
              return (
                <article key={l.id} className="fk-finding" data-layer={l.id}>
                  <div className="fk-row fk-head">
                    <span>{l.hazard}</span>
                    <h3>{l.headline}</h3>
                  </div>
                  <dl>
                    <div className="fk-row">
                      <dt>What it shows</dt>
                      <dd>
                        <b>{f.big}</b> {f.what}
                        {f.yardstick ? <span className="fk-yard"> · {f.yardstick}</span> : null}
                      </dd>
                    </div>
                    <div className="fk-row">
                      <dt>How we found it</dt>
                      <dd>{l.lead}</dd>
                    </div>
                    <div className="fk-row">
                      <dt>How sure</dt>
                      <dd>{l.level}</dd>
                    </div>
                  </dl>
                </article>
              );
            })}
          </div>
          <p className="fk-note">
            Measured and modeled are named as such beside each finding. What to check at the house, the limits, and every source
            are on the back pages.
          </p>
        </Section>

        <Section kicker="what it does not do" title="Said before you pay, not after.">
          <ul className="fk-not">
            {REPORT.isNot.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </Section>

        <Section sunken kicker="price, coverage and ordering" title={shown ? `${price} for a home. You pay when it's ready.` : "One price for the home, set by the size of the lot."}>
          <div className="fk-buy">
            <div>
              {shown ? <LotBands open={open} caption="The Field Kit, by lot size" /> : (
                <p className="fk-lead">While we open, a person gives you the price in writing before anything is agreed.</p>
              )}
              <ModelLimit />
            </div>
            <ol className="fk-steps">
              <li><b>Check the address, free.</b> In a few seconds: yes, we can model it, or not yet. Homes only; for anything else, tell us about the project.</li>
              <li><b>Order.</b> {open ? "Save a card on the order page." : "While we open, orders are by invitation: send the request and a person replies."} Nothing is charged then.</li>
              <li><b>We run the models.</b> The same checks run again before any work starts. If one fails, you are told and charged nothing.</li>
              <li><b>Ready within {REPORT.deliveryDays} working days.</b> You are charged then. Late, and you can cancel and pay nothing.</li>
            </ol>
          </div>
        </Section>

        <Section kicker="questions" title="Before you decide.">
          <div className="fk-faq">
            {FAQ.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
          <p className="fk-note">
            More on the <Link href="/faq">questions page</Link>, and the full <Link href="/terms/report">Report Purchase Agreement</Link>.
          </p>
        </Section>

        <section className="ink-band fk-close">
          <div className="wrap">
            <h2>Start with the address.</h2>
            <p>Free, a few seconds, no sign-up. Then decide.</p>
            <div className="row" style={{ gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
              <Link href="/check" className="btn btn-accent">
                Check your address <span className="arrow">→</span>
              </Link>
              <Link href="/start" className="btn">
                {shown ? `Get a Field Kit · ${price}` : "Get a Field Kit"}
              </Link>
            </div>
          </div>
        </section>
        <Journey current="kit" />
      </main>
      <Footer />
    </>
  );
}
