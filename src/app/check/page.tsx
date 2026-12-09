import type { Metadata } from "next";
import Link from "next/link";
import { withPage } from "@/lib/seo";
import { Nav, Footer } from "@/components/shell/Shell";
import { PageHero } from "@/components/marketing/page-shell";
import { AddressCheck } from "@/components/coverage/AddressCheck";
import { parsePlaceSlug, placeSlug } from "@/lib/place/coords";
import { REPORT } from "@/lib/payments/catalog";
import "@/components/coverage/coverage.css";

// The free address check (Kyle, 29 Nov 2026). Before anyone pays: can we make
// a house report here, one line from the public record, and the choice to get
// the result by email. The rules are in src/lib/coverage/rules.ts.

export const metadata: Metadata = withPage("/check", {
  title: "Can we cover your house? Free address check",
  description:
    "Type an address and see, in a few seconds, whether we can make a SPARC Labs house report for it, with one line from the public record. Free, no sign-up.",
});

type Props = { searchParams: Promise<{ place?: string }> };

export default async function CheckPage({ searchParams }: Props) {
  const sp = await searchParams;
  const p = sp.place ? parsePlaceSlug(sp.place) : null;
  return (
    <>
      <Nav active="pricing" />
      <main id="main">
        <PageHero
          kicker="free · a few seconds · no sign-up"
          title="Can we make a report for your house?"
          lead="Type the address. We check whether the data our models need is there and tell you straight: yes, we can model it, or not yet. You also get one line from the public record about the block."
          accent="var(--flood)"
        />
        <div className="wrap-narrow" style={{ padding: "32px var(--wrap-pad) 24px" }}>
          <AddressCheck initialSlug={p ? placeSlug(p) : null} />
        </div>
        <section>
          <div className="wrap-narrow" style={{ padding: "8px var(--wrap-pad) 72px" }}>
            <h2 style={{ fontSize: 20, margin: "0 0 4px" }}>How we decide</h2>
            <div className="cov-how">
              <div className="card">
                <h3>Where we work</h3>
                <p>The lower 48 states. Our flood model needs the national radar rain record and land cover map, and both stop there.</p>
              </div>
              <div className="card">
                <h3>What the ground needs</h3>
                <p>
                  A 3 ft (1 m) lidar survey from USGS. It lets the flood model see curbs, yards and the step at your door. Where there
                  is none yet, we say no rather than guess.
                </p>
              </div>
              <div className="card">
                <h3>Homes only, for now</h3>
                <p>
                  The report is built for one home. Where the open map shows a campus, school, hospital, office or the like,
                  we say so and ask about your project instead. If the map has your home wrong, tell us and a person looks.
                </p>
              </div>
              <div className="card">
                <h3>What it costs you</h3>
                <p>
                  Nothing to check. If you order, you pay only when the report is ready, within {REPORT.deliveryDays} working
                  days. If we find we cannot make it after all, you pay nothing.
                </p>
              </div>
            </div>
            <p style={{ marginTop: 18, fontSize: 14, color: "var(--ink-2)" }}>
              Want to see what you would get first? <Link href="/report/sample">Read a whole sample report</Link>, free.
            </p>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
