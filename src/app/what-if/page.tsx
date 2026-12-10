import type { Metadata } from "next";
import Link from "next/link";
import { withPage } from "@/lib/seo";
import { Nav, Footer } from "@/components/shell/Shell";
import { PageHero, Section } from "@/components/marketing/page-shell";
import { SamplePlayground } from "@/components/playground/SamplePlayground";
import { Journey } from "@/components/marketing/Journey";

// What If: the sample playground on its own page (Kyle, 2 Dec 2026: "im
// starting to think we just have a 'What If' page", in the bar between Field
// Kit and Field Station). It was a section of /models (PRs 124 to 126); /models
// now links here. Since 8 Dec the lot is a real patch of our
// Philadelphia sample block (lidar ground, mapped buildings, the full models' maps), and every number shown in
// the panel names its source, and a buyer gets the same tools on their own lot.

export const metadata: Metadata = withPage("/what-if", {
  title: "What If: try projects on real back yards",
  description:
    "Put a rain garden, a tree, a fence, a shed or a new grade on real Philadelphia back yards in 3D, and see wind, heat, fire and flood change together. Free to play with.",
});

export default function WhatIfPage() {
  return (
    <>
      <Nav active="whatif" />
      <main id="main">
        <PageHero
          kicker="what if"
          title="See what a project would change."
          lead="Put a rain garden, a tree, a fence or a shed on real back yards, seen from above, and watch water, heat, wind and fire respond together. Free to play with."
        />
        <Section kicker="how it works" title="Pick it. Place it. See four things change.">
          <div className="steps3">
            <div>
              <span className="n">01</span>
              <h3>Pick a project</h3>
              <p>Rain gardens, drains and barrels. Trees, sails and fences. A shed, new paving, a new slope. Fourteen in all.</p>
            </div>
            <div>
              <span className="n">02</span>
              <h3>Tap where it goes</h3>
              <p>On a real patch of our Philadelphia sample block: the ground from lidar, every building at its full height.</p>
            </div>
            <div>
              <span className="n">03</span>
              <h3>Read the trade-offs</h3>
              <p>Wind, heat, fire and flood answer side by side. A project that helps one can cost another, and it says so.</p>
            </div>
          </div>
        </Section>
        <Section sunken kicker="for example" title="Two shade trees: cooler yards, a little more to burn.">
          <div className="wi-pair">
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/home/whatif-before.jpg" alt="The sample back yards from above, with the deepest water of a 100-year storm in blue." loading="lazy" />
              <figcaption>
                <b>As it is</b>
                The back yards in a 100-year storm. Water stands deepest in two spots by the back walls.
              </figcaption>
            </figure>
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/home/whatif-after.jpg" alt="The same yards with two shade trees placed." loading="lazy" />
              <figcaption>
                <b>With two shade trees</b>
                Heat reads better. Fire reads worse, because trees near walls add fuel. Wind and water do not change.
              </figcaption>
            </figure>
          </div>
          <p className="wi-note">
            Taken from the tool below. Every result is modeled, not measured, and it is a way to compare options, not a design.
          </p>
        </Section>
        <Section id="playground">
          <SamplePlayground />
        </Section>
        <Section sunken kicker="on your own lot" title="The same tools come with every Field Kit.">
          <div className="prose">
            <p>
              With a SPARC Labs Field Kit, What If opens on your own lot instead of this sample block, and you can
              download pictures and charts of what you sketch. A download is a sketch to compare options with, not a
              plan, a drawing or anything to build from.
            </p>
            <p className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              <Link href="/example" className="btn">See the Field Kit</Link>
              <Link href="/pricing" className="btn btn-ghost">Pricing</Link>
            </p>
          </div>
        </Section>
        <Journey current="whatif" />
      </main>
      <Footer />
    </>
  );
}
