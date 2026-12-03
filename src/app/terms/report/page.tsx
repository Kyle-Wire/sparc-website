import type { Metadata } from "next";
import { withPage } from "@/lib/seo";
import { Nav, Footer } from "@/components/shell/Shell";
import { PageHero, Section } from "@/components/marketing/page-shell";
import { LegalDoc } from "@/components/legal/LegalDoc";
import { COMPANY_LEGAL, COPYRIGHT_YEAR, OFFICE_FULL } from "@/lib/brand";
import { LEGAL_UPDATED, agreementText, legalContext } from "@/lib/copy/legal";

export const metadata: Metadata = withPage("/terms/report", {
  title: "Report Purchase Agreement",
  description: "What you get when you order a SPARC Labs Field Kit report, when you pay, when it arrives, and when you get your money back.",
});
export const dynamic = "force-dynamic";

// The agreement the buyer ticks on /report/buy. Text: src/lib/copy/legal/agreement.ts.

export default function ReportAgreementPage() {
  return (
    <>
      <Nav />
      <main id="main">
        <PageHero
          kicker="terms · the report"
          title="Report Purchase Agreement."
          lead="What you get, when you pay, when it arrives and when you get your money back. The short version comes first."
          accent="var(--crimson)"
        />
        <Section>
          <LegalDoc text={agreementText(legalContext())} updated={LEGAL_UPDATED} />
          <p style={{ maxWidth: 760, margin: "24px auto 0", fontSize: 13, color: "var(--muted)" }}>© {COPYRIGHT_YEAR} {COMPANY_LEGAL} · {OFFICE_FULL}</p>
        </Section>
      </main>
      <Footer />
    </>
  );
}
