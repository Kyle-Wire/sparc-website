import type { Metadata } from "next";
import Link from "next/link";
import { withPage } from "@/lib/seo";
import { Nav, Footer } from "@/components/shell/Shell";
import { PageHero, Section } from "@/components/marketing/page-shell";
import { SamplePlayground } from "@/components/playground/SamplePlayground";

// What If: the sample playground on its own page (Kyle, 2 Dec 2026: "im
// starting to think we just have a 'What If' page", in the bar between Field
// Kit and Storm Ahead). It was a section of /models (PRs 124 to 126); /models
// now links here. Same rules as before: a made-up lot, every number shown in
// the panel names its source, and a buyer gets the same tools on their own lot.

export const metadata: Metadata = withPage("/what-if", {
  title: "What If: try projects on a sample house",
  description:
    "Put a rain garden, a tree, a fence, a shed or a new grade on a sample Philadelphia lot in 3D, and see wind, heat, fire and flood change together. Free to play with.",
});

export default function WhatIfPage() {
  return (
    <>
      <Nav active="whatif" />
      <main id="main">
        <PageHero
          kicker="what if"
          title="See what a project would change."
          lead="Put projects on a sample house, a made-up 79 by 105 ft lot in Philadelphia, and see wind, heat, fire and flood change together. Free to play with. After you buy, the flood what-if is built for your own lot where its check passes there. The other tools here are for the sample house."
        />
        <Section id="playground">
          <SamplePlayground />
        </Section>
        <Section sunken kicker="on your own lot" title="The same tools come with every Field Kit.">
          <div className="prose">
            <p>
              With a SPARC Labs Field Kit, What If opens on your own lot instead of this made-up one, and you can
              download pictures and charts of what you sketch. A download is a sketch to compare options with, not a
              plan, a drawing or anything to build from.
            </p>
            <p className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              <Link href="/example" className="btn">See the Field Kit</Link>
              <Link href="/pricing" className="btn btn-ghost">Pricing</Link>
            </p>
          </div>
        </Section>
      </main>
      <Footer />
    </>
  );
}
