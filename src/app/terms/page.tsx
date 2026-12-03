import type { Metadata } from "next";
import Link from "next/link";
import { withPage } from "@/lib/seo";
import { Nav, Footer } from "@/components/shell/Shell";
import { PageHero, Section } from "@/components/marketing/page-shell";
import { LegalDoc } from "@/components/legal/LegalDoc";
import { COMPANY_LEGAL, COPYRIGHT_YEAR, OFFICE_FULL } from "@/lib/brand";
import { LEGAL_UPDATED, legalContext, termsText } from "@/lib/copy/legal";

export const metadata: Metadata = withPage("/terms", {
  title: "Terms of Service",
  description: "The terms for using SPARC Labs: environmental screening from models and public data, not a home inspection, engineering, geology or a design.",
});
export const dynamic = "force-dynamic";

// The full Terms of Service, 3 December 2026, replacing the research-software
// placeholder ("proprietary software ... written license", "as is"). The text
// is in src/lib/copy/legal/terms.ts; prices come from the catalog.

export default function TermsPage() {
  return (
    <>
      <Nav />
      <main id="main">
        <PageHero
          kicker="terms · plain english"
          title="Terms of Service."
          lead={<>What you can expect from us, and what our work is and is not. Buying a report? The <Link href="/terms/report">Report Purchase Agreement</Link> and the <Link href="/refunds">refund policy</Link> say what you get and when you get your money back.</>}
          accent="var(--crimson)"
        />
        <Section>
          <LegalDoc text={termsText(legalContext())} updated={LEGAL_UPDATED} />
          <p style={{ maxWidth: 760, margin: "24px auto 0", fontSize: 13, color: "var(--muted)" }}>© {COPYRIGHT_YEAR} {COMPANY_LEGAL} · {OFFICE_FULL}</p>
        </Section>
      </main>
      <Footer />
    </>
  );
}
