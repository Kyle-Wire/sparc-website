import type { Metadata } from "next";
import { withPage } from "@/lib/seo";
import { LongFormPage } from "@/components/legal/LongFormPage";

export const metadata: Metadata = withPage("/terms/full", {
  title: "Terms of Service (full text)",
  description: "The full Terms of Service for SPARC Labs: environmental screening from models and public data, not a home inspection, engineering, geology or a design.",
});
export const dynamic = "force-dynamic";

// Text: src/lib/copy/legal/terms.ts. The key points are on /terms.
export default function TermsFullPage() {
  return <LongFormPage slug="terms" kicker="terms · full text" lead="Everything about using the site, Field Station and What If, what our work is and is not, and the limits." />;
}
