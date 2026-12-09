import { agreementText } from "./agreement";
import type { LegalContext } from "./context";
import { refundsText } from "./refunds";
import { termsText } from "./terms";

// The three long-form documents. Each is a page on the site and a PDF to
// download (src/app/legal/[file]/route.ts); /terms shows their key points.

export interface LegalDocInfo {
  slug: "terms" | "agreement" | "refunds";
  title: string;
  /** One line under the title on /terms. */
  blurb: string;
  page: "/terms/full" | "/terms/report" | "/refunds";
  file: string;
  text: (c: LegalContext) => string;
}

export const LEGAL_DOCS: readonly LegalDocInfo[] = [
  {
    slug: "terms",
    title: "Terms of Service",
    blurb: "Using the site, Field Station and What If, what our work is and is not, and the limits.",
    page: "/terms/full",
    file: "sparc-labs-terms-of-service.pdf",
    text: termsText,
  },
  {
    slug: "agreement",
    title: "Report Purchase Agreement",
    blurb: "What you get with a report, when you pay, when it arrives, and sharing it.",
    page: "/terms/report",
    file: "sparc-labs-report-purchase-agreement.pdf",
    text: agreementText,
  },
  {
    slug: "refunds",
    title: "Refund and Correction Policy",
    blurb: "When you get your money back, free corrections, and 12 months of updates.",
    page: "/refunds",
    file: "sparc-labs-refund-and-correction-policy.pdf",
    text: refundsText,
  },
];

export const pdfHref = (d: LegalDocInfo) => `/legal/${d.file}`;
export const legalDoc = (slug: LegalDocInfo["slug"]) => LEGAL_DOCS.find((d) => d.slug === slug)!;
