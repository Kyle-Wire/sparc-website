import type { Metadata } from "next";
import { withPage } from "@/lib/seo";
import { Nav, Footer } from "@/components/shell/Shell";
import { ShareSummary } from "@/components/share/ShareSummary";
import { SAMPLE_HOUSE } from "@/lib/house/sample";
import { SAMPLE_A } from "@/lib/example/sample-a";
import "@/components/share/share.css";

export const metadata: Metadata = withPage("/example/shared", {
  title: "What a shared report looks like",
  description: "The one-page summary someone sees when a SPARC Labs Field Kit buyer shares their report with them. Shown with Sample A.",
});

// What a partner, agent or insurer sees when a buyer shares (src/lib/share/),
// shown with Sample A. A sample never names or marks the house.
export default function SharedExample() {
  return (
    <>
      <Nav active="example" />
      <main id="main">
        <section style={{ padding: "28px 0 72px" }} className="grid-bg">
          <div className="wrap">
            <ShareSummary
              house={SAMPLE_HOUSE}
              greeting="Sam, Jordan shared this house with you."
              note="Here’s the report on the South Street house. Flood looks fine. Worth a look at the heat before we decide."
              noteFrom="Jordan"
              title="Sample A · a South Street row house"
              delivered="November 25, 2026"
              audience="partner"
              fullHref={SAMPLE_A.pdf}
              until="An example · a real link works until a date the owner picks, and they can turn it off at any time"
              banner={<>An example with Sample A: this is what someone sees when a buyer shares their report. The house is a real one; its address is left out.</>}
            />
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
