import type { Metadata } from "next";
import { withPage } from "@/lib/seo";
import { Home } from "@/components/marketing/Home";
import * as EN from "@/lib/copy/marketing";
import { REPORT, formatPrice, priceShown, salesMode } from "@/lib/payments";

// The landing page. Until 25 Nov 2026 the home page was the map and this page
// lived at /how-it-works. Kyle, 25 Nov 2026, after showing the site to a
// friend: "how it works should really be the landing page ... landing on the
// map is a little disorienting if you don't really know what's happening."
// So this is now "/", and the map is at /map under the same menu bar as every
// other page. /how-it-works redirects here (next.config.ts). The one action
// is "Look up your home" (Kyle: "it should just be to look up their home"),
// then "See a sample report".
//
// Its order is the conversion path in docs/design/brand-and-conversion.md s.4:
// curiosity (what your block remembers) -> the free/paid line -> the steps ->
// trust (what we will never say) -> one action. The test record lives on
// /how-we-test, linked from the footer and the FAQ, not pushed here (Kyle,
// 23 Nov 2026: proof stays available for anyone who wants it, never in a
// buyer's face). Every word is
// in src/lib/copy/; nothing here holds a figure.

// The landing page keeps the site-wide title from the root layout.
const { title: _t, ...landingMeta } = withPage("/", { title: "How it works", description: EN.HERO.lead });
void _t;
export const metadata: Metadata = { ...landingMeta, description: EN.HERO.lead, alternates: { canonical: "/", languages: { en: "/", es: "/es" } } };

// The hero's picture is the time-lapse (src/components/marketing/HeroTimelapse.tsx):
// an illustrated town that goes through every hazard we model and folds into the
// SPARC Labs cube. It replaced the street kit's block drawing
// (public/brand/block-iso.svg, still used in print) on 24 Nov 2026 (Kyle: "a large
// neighborhood with forests ... a time lapse ... then it all compresses into the
// floating fluid cell in the logo").

export default function LandingPage() {
  // The price line follows priceShown(): open sale, or SHOW_PRICE while by invitation.
  // This page is static, so the switch is read when the site is built.
  // Outside review (10 Dec 2026): with SHOW_PRICE on, the price also shows while orders are by invitation.
  const offer = priceShown()
    ? { price: formatPrice(REPORT.priceCents), days: REPORT.deliveryDays, invite: salesMode() !== "open" }
    : undefined;
  // Rethought for clarity, 10 Dec 2026: six short screens (components/marketing/Home.tsx). The long explanation
  // moved to /how-it-works. /es keeps the earlier layout until the Spanish words are written.
  return <Home offer={offer} />;
}
