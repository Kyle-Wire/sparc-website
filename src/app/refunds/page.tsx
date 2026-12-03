import type { Metadata } from "next";
import { withPage } from "@/lib/seo";
import { Nav, Footer } from "@/components/shell/Shell";
import { PageHero, Section } from "@/components/marketing/page-shell";
import { LegalDoc } from "@/components/legal/LegalDoc";
import { COMPANY_LEGAL, COPYRIGHT_YEAR, OFFICE_FULL } from "@/lib/brand";
import { LEGAL_UPDATED, legalContext, refundsText } from "@/lib/copy/legal";

export const metadata: Metadata = withPage("/refunds", {
  title: "Refunds and corrections",
  description: "A materially wrong report is refunded in full, and when we are unsure, you get the refund. Corrections are free forever; updates free for 12 months.",
});
export const dynamic = "force-dynamic";

// Text: src/lib/copy/legal/refunds.ts.

export default function RefundsPage() {
  return (
    <>
      <Nav />
      <main id="main">
        <PageHero
          kicker="refunds · corrections"
          title="When you get your money back."
          lead="A report that is materially wrong is refunded in full. When we are unsure whether it is, you get the refund."
          accent="var(--crimson)"
        />
        <Section>
          <LegalDoc text={refundsText(legalContext())} updated={LEGAL_UPDATED} />
          <p style={{ maxWidth: 760, margin: "24px auto 0", fontSize: 13, color: "var(--muted)" }}>© {COPYRIGHT_YEAR} {COMPANY_LEGAL} · {OFFICE_FULL}</p>
        </Section>
      </main>
      <Footer />
    </>
  );
}
