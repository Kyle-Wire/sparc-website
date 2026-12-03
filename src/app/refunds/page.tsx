import type { Metadata } from "next";
import { withPage } from "@/lib/seo";
import { LongFormPage } from "@/components/legal/LongFormPage";

export const metadata: Metadata = withPage("/refunds", {
  title: "Refund and Correction Policy",
  description: "A materially wrong report is refunded in full, and when we are unsure, you get the refund. Corrections are free forever; updates free for 12 months.",
});
export const dynamic = "force-dynamic";

// Text: src/lib/copy/legal/refunds.ts.
export default function RefundsPage() {
  return <LongFormPage slug="refunds" kicker="refunds · corrections" lead="A report that is materially wrong is refunded in full. When we are unsure whether it is, you get the refund." />;
}
