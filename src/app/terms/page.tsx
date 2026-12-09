import type { Metadata } from "next";
import Link from "next/link";
import { withPage } from "@/lib/seo";
import { Nav, Footer } from "@/components/shell/Shell";
import { PageHero, Section } from "@/components/marketing/page-shell";
import { KeyPoints, LegalDownloads } from "@/components/legal/LegalParts";
import { COMPANY_LEGAL, COPYRIGHT_YEAR, OFFICE_FULL } from "@/lib/brand";
import { LEGAL_UPDATED, keyPoints, legalContext } from "@/lib/copy/legal";

export const metadata: Metadata = withPage("/terms", {
  title: "Terms, in plain words",
  description: "The key points of SPARC Labs' terms: what a report is and is not, paying, refunds, corrections, sharing, Field Station and the limits. Full documents to read or download.",
});
export const dynamic = "force-dynamic";

// Kyle, 3 December 2026: "on the site, lets layout the key points. They can
// download the long form if desired/when they buy a report and must check it."
// The key points are in src/lib/copy/legal/keypoints.ts; the long forms are
// /terms/full, /terms/report and /refunds, and PDFs from /legal/<file>.

export default function TermsPage() {
  return (
    <>
      <Nav />
      <main id="main">
        <PageHero
          kicker="terms · plain words"
          title="Our terms, in plain words."
          lead="The key points first. The full documents are below to read or download, and you agree to them when you order a report."
          accent="var(--crimson)"
        />
        <Section>
          <p style={{ fontSize: 13, color: "var(--muted)", margin: "0 0 14px" }}>Last updated {LEGAL_UPDATED}.</p>
          <KeyPoints points={keyPoints(legalContext())} />
          <p className="legal-note">
            This page is a summary. The full documents below are what you agree to, and they win if anything here reads differently. Questions:{" "}
            <Link href="/contact">get in touch</Link>.
          </p>
        </Section>
        <Section id="documents" kicker="the full documents" title="Read them, or keep a copy." sunken>
          <LegalDownloads />
          <p style={{ fontSize: 13, color: "var(--muted)", margin: 0 }}>© {COPYRIGHT_YEAR} {COMPANY_LEGAL} · {OFFICE_FULL}</p>
        </Section>
      </main>
      <Footer />
    </>
  );
}
