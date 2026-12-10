import type { Metadata } from "next";
import Link from "next/link";
import { withPage } from "@/lib/seo";
import { Nav, Footer } from "@/components/shell/Shell";
import { PageHero, Section } from "@/components/marketing/page-shell";
import { Journey } from "@/components/marketing/Journey";
import { SIMULATE, STEPS, AFTER } from "@/lib/copy/marketing";

// How it works, on its own page again (rethink for clarity, 10 Dec 2026). From 25 Nov the landing page WAS
// "how it works" and carried all of this, which made the first page a lot to take in (Kyle, 10 Dec). The home
// page now shows the idea in six short screens; this page holds the explanation for anyone who wants it: the
// three steps, a lookup against a simulation, each engine in a line, and what happens after you move in.
// The words are the ones the landing page used (src/lib/copy/marketing.ts), unchanged.

export const metadata: Metadata = withPage("/how-it-works", {
  title: "How it works",
  description: "From an address to something you can act on: the free public record, what our models add for one home, and what happens after you move in.",
});

export default function HowItWorksPage() {
  return (
    <>
      <Nav active="how" />
      <main id="main">
        <PageHero kicker="how it works" title={STEPS.title} lead={SIMULATE.lead} accent="var(--flood)" />

        <Section kicker={STEPS.kicker} title="Type an address. Read the record. Ask the models, if you want.">
          <div className="steps3">
            {STEPS.items.map((s) => (
              <div key={s.n}>
                <span className="n">{s.n}</span>
                <h3>{s.t}</h3>
                <p>{s.b}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section sunken kicker={SIMULATE.kicker} title={SIMULATE.title} id="simulate">
          <div className="hiw-vs">
            <div className="hiw-vs-col">
              <h3>{SIMULATE.lookup.name}</h3>
              <ul>
                {SIMULATE.lookup.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
            <div className="hiw-vs-col hiw-vs-ours">
              <h3>{SIMULATE.simulation.name}</h3>
              <ul>
                {SIMULATE.simulation.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
          </div>
        </Section>

        <Section kicker="the four in every field kit" title="Three are simulated. One is measured from space.">
          <div className="steps3 steps4">
            {SIMULATE.items.map((s) => (
              <div key={s.n}>
                <span className="n">{s.n}</span>
                <h3>{s.t}</h3>
                <p>{s.b}</p>
              </div>
            ))}
          </div>
          <p style={{ marginTop: 24 }}>
            <Link href="/models">
              {SIMULATE.more} <span className="arrow">→</span>
            </Link>
            {" · "}
            <Link href="/how-we-test">What each model is tested against, failures included</Link>
          </p>
        </Section>

        <Section sunken kicker={AFTER.kicker} title={AFTER.title} lead={AFTER.lead} id="after">
          <div className="steps3">
            {AFTER.items.map((s) => (
              <div key={s.n}>
                <span className="n">{s.n}</span>
                <h3>{s.t}</h3>
                <p>{s.b}</p>
              </div>
            ))}
          </div>
          <p className="screening-note" style={{ marginTop: 24 }}>{AFTER.note}</p>
        </Section>

        <Journey />
      </main>
      <Footer />
    </>
  );
}
