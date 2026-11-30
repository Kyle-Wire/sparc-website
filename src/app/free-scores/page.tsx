import type { Metadata } from "next";
import Link from "next/link";
import { withPage } from "@/lib/seo";
import { Nav, Footer } from "@/components/shell/Shell";
import { PageHero } from "@/components/marketing/page-shell";
import { ModelLimit } from "@/components/marketing/ModelLimit";
import { SCORE_ROWS } from "@/lib/audiences";
import "@/styles/partners.css";
import "@/styles/audiences.css";

export const metadata: Metadata = withPage("/free-scores", {
  title: "Free scores, flood zones and this report",
  description:
    "A flood zone is one letter and a national score is one number. What each one tells you, what this report adds, and when the free answer is enough.",
});

// The "I can get a score for free" question (go-to-market plan, 30 Nov 2026).
// No provider is named: we describe kinds of answer, not companies, and we do
// not say any of them is wrong. Our own column claims only what the report
// does today (docs/copy/VOICE.md; claims bar in climate-home-inspection
// docs/validation/VALIDATION-STATUS.md).

export default function FreeScoresPage() {
  return (
    <>
      <Nav />
      <main id="main">
        <PageHero
          kicker="free scores, flood zones and this report"
          title="A score is one number. Your street has a whole story."
          lead="Free answers are worth having. A flood zone tells you what the lender will ask. A national score tells you how an address compares with the country. Neither shows you what the water does on your block, or why. That is what this report is for."
          accent="var(--flood)"
        />
        <section>
          <div className="wrap">
            <div className="au-table-wrap">
              <table className="au-table">
                <caption className="pt-small" style={{ captionSide: "bottom", textAlign: "left" }}>
                  Kinds of answer, not named products. Free scores differ from one provider to the next.
                </caption>
                <thead>
                  <tr>
                    <th scope="col">
                      <span className="visually-hidden">Question</span>
                    </th>
                    <th scope="col">FEMA flood zone</th>
                    <th scope="col">A free national score</th>
                    <th scope="col">SPARC Labs Field Kit report</th>
                  </tr>
                </thead>
                <tbody>
                  {SCORE_ROWS.map((r) => (
                    <tr key={r.q}>
                      <th scope="row">{r.q}</th>
                      <td data-label="FEMA flood zone">{r.zone}</td>
                      <td data-label="A free national score">{r.score}</td>
                      <td className="au-ours" data-label="This report">{r.ours}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ marginTop: 18 }}>
              <ModelLimit />
            </div>
          </div>
        </section>

        <section style={{ background: "var(--paper-2)" }}>
          <div className="wrap pt-two">
            <div className="card pt-cell">
              <h3>When the free answer is enough</h3>
              <p>
                If the house sits high, far from any mapped flood area, on a block that has never had a claim, a free
                look may be all you need. Start with our free address check: it says whether we model the block and gives
                one line from the public record.
              </p>
              <p className="pt-cell-link">
                <Link href="/check">Check an address →</Link>
              </p>
            </div>
            <div className="card pt-cell">
              <h3>When it is worth seeing why</h3>
              <p>
                When the decision is big: a purchase, a basement you plan to finish, a drain you are about to pay for, a
                house you will live in for twenty years. Then the street&apos;s story, with its sources and its limits,
                is worth more than where the address falls on a scale.
              </p>
              <p className="pt-cell-link">
                <Link href="/report/sample">Read a sample report →</Link>
              </p>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
