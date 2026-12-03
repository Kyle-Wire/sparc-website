import { Nav, Footer } from "@/components/shell/Shell";
import { PageHero, Section } from "@/components/marketing/page-shell";
import { LegalDoc } from "@/components/legal/LegalDoc";
import { LegalDownloads, LongFormBar } from "@/components/legal/LegalParts";
import { COMPANY_LEGAL, COPYRIGHT_YEAR, OFFICE_FULL } from "@/lib/brand";
import { LEGAL_UPDATED, legalContext, legalDoc, type LegalDocInfo } from "@/lib/copy/legal";

/** One long-form legal document: /terms/full, /terms/report or /refunds. */
export function LongFormPage({ slug, kicker, lead }: { slug: LegalDocInfo["slug"]; kicker: string; lead: string }) {
  const doc = legalDoc(slug);
  return (
    <>
      <Nav />
      <main id="main">
        <PageHero kicker={kicker} title={`${doc.title}.`} lead={lead} accent="var(--crimson)" />
        <Section>
          <LongFormBar doc={doc} />
          <LegalDoc text={doc.text(legalContext())} updated={LEGAL_UPDATED} />
          <div style={{ maxWidth: 760, margin: "36px auto 0" }}>
            <h2 style={{ fontSize: 20, margin: "0 0 12px", color: "var(--ink)" }}>The other documents</h2>
            <LegalDownloads current={slug} />
            <p style={{ fontSize: 13, color: "var(--muted)", margin: 0 }}>© {COPYRIGHT_YEAR} {COMPANY_LEGAL} · {OFFICE_FULL}</p>
          </div>
        </Section>
      </main>
      <Footer />
    </>
  );
}
