import type { Metadata } from "next";
import { withPage } from "@/lib/seo";
import { Landing } from "@/components/marketing/Landing";
import * as ES from "@/lib/copy/marketing.es";
import { REPORT, formatPrice, priceShown, salesMode } from "@/lib/payments";

// The Spanish landing page: the same layout as "/" (components/marketing/Landing.tsx), with the words of
// src/lib/copy/marketing.es.ts. Approved by Kyle on 29 Nov 2026 (item 7: Spanish-language reports for Philly).
// It says up front which parts of the site are in Spanish, and that the translation has not yet been read by a
// native speaker while REVIEW_STATE is "machine".

const base = withPage("/es", { title: "Cómo funciona", description: ES.HERO.lead });
export const metadata: Metadata = { ...base, alternates: { canonical: "/es", languages: { en: "/", es: "/es" } } };

export default function SpanishLanding() {
  const top = (
    <div className="wrap" style={{ paddingTop: 16 }}>
      <p className="lang-note">
        {ES.UI.partial}
        {ES.REVIEW_STATE === "machine" ? ` ${ES.UI.review}` : ""}
      </p>
    </div>
  );
  const offer = priceShown() ? { price: formatPrice(REPORT.priceCents), days: REPORT.deliveryDays, invite: salesMode() !== "open" } : undefined;
  return <Landing copy={ES} lang="es" top={top} offer={offer} />;
}
