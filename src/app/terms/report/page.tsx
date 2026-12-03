import type { Metadata } from "next";
import { withPage } from "@/lib/seo";
import { LongFormPage } from "@/components/legal/LongFormPage";

export const metadata: Metadata = withPage("/terms/report", {
  title: "Report Purchase Agreement",
  description: "What you get when you order a SPARC Labs Field Kit report, when you pay, when it arrives, and when you get your money back.",
});
export const dynamic = "force-dynamic";

// The agreement the buyer ticks on /report/buy. Text: src/lib/copy/legal/agreement.ts.
export default function ReportAgreementPage() {
  return <LongFormPage slug="agreement" kicker="terms · the report" lead="What you get, when you pay, when it arrives and when you get your money back. The short version comes first." />;
}
