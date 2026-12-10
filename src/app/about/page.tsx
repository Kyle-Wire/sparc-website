import type * as React from "react";
import type { Metadata } from "next";
import type { Route } from "next";
import { withPage } from "@/lib/seo";
import Link from "next/link";
import { Nav, Footer } from "@/components/shell/Shell";
import { AboutScene } from "@/components/about/AboutScene";
import { ModelLimit } from "@/components/marketing/ModelLimit";
import { COMPANY, COMPANY_LEGAL, EMAIL_PRIMARY, FOUNDED_YEAR, OFFICE_CITY, OFFICE_STATE } from "@/lib/brand";
import { Journey } from "@/components/marketing/Journey";

export const metadata: Metadata = withPage("/about", {
  title: "About",
  description: `${COMPANY} is an environmental screening company. We build our own models of flood, heat, wind, ground and fire, and tell home buyers plainly what nature can do to the house they're about to buy.`,
});

// Rebuilt 2 Dec 2026 (Kyle: make this "an About page that communicates
// effectively what this is all about, and what we're trying to do"; the old
// two-panel storm/map drawing didn't match the site's architect's-model look,
// and the "at a glance" card felt odd). The page now tells one story, in
// order: what we do (hero and the exploded model of one block), why we do it
// (the founder's story and the mission), what you can get from us (the four
// products, in the order a buyer meets them), and the rules we hold
// ourselves to (#principles, linked from the footer). Company facts sit in
// one line at the foot instead of a card.
//
// The founder's story (Kyle, 25 Nov 2026): Sandy on the New Jersey coast, the
// house fire, three weeks without power; an environmental planner (BS
// environmental science, MS sustainable urban environments, five years on
// climate adaptation infrastructure). No town and no name, at Kyle's ask.

const PRODUCTS: { name: string; tag: string; body: string; href: Route; cta: string; col: string }[] = [
  {
    name: "The public record",
    tag: "free · any US address",
    body: "Flood maps, disaster claims, storm tracks and more for any block, read for you on one page. No account, no card.",
    href: "/map",
    cta: "Look up a home",
    col: "var(--ink)",
  },
  {
    name: "SPARC Labs Field Kit",
    tag: "the report · one house",
    body: "Our flood, heat, ground movement and wind models run on the house you're buying and its block, with maps, a 3D model of the block and a plain-words read of what they show.",
    href: "/start",
    cta: "Get a report",
    col: "var(--crimson)",
  },
  {
    name: "What If",
    tag: "try a change",
    body: "Put a rain garden, a tree, a fence or a new grade on the lot and watch flood, heat, wind and fire change together.",
    href: "/what-if",
    cta: "Try What If",
    col: "var(--wind)",
  },
  {
    name: "Field Station",
    tag: "when a storm is coming",
    body: "When an official forecast puts a storm on course for you, your house's own models run on it. Extra information beside the official warnings, never instead of them.",
    href: "/field-station",
    cta: "See Field Station",
    col: "var(--flood)",
  },
];

const PRINCIPLES = [
  {
    t: "We build our own models.",
    b: "Flood, heat and wind are physics we wrote and test ourselves, run street by street on the block around your house. Ground movement is not a simulation: NASA's radar measures it, and we read it for your block. Not a score licensed from someone else, and not one letter for a whole neighborhood.",
  },
  {
    t: "We tell you straight.",
    b: "You're an adult making a big decision. Findings come first, in plain words. We say where the models stop once, clearly, and don't bury the answer under it.",
  },
  {
    t: "Measured beats modeled, every time.",
    b: "Where an agency or a satellite measured something, we show the measurement and say so. A model result carries its range, and a panel with no run behind it shows no numbers.",
  },
  {
    t: "Our tests are open, misses included.",
    b: "How each model works, what it was tested against and how it did is written down for anyone who wants it. You don't need to read it to use a report, but it's there.",
    link: { href: "/how-we-test" as Route, label: "How we test" },
  },
  {
    t: "Your address stays yours.",
    b: "An address is used to find the place and then dropped. Pages, links and maps carry the neighborhood. Only a report someone has asked for is tied to a house, and it stays with them.",
  },
  {
    t: "The public record stays free.",
    b: "Flood maps, claims records and storm tracks are public, and most people never see them. Putting them on one page for any address is the free part of this site, and it stays free.",
  },
];

export default function AboutPage() {
  return (
    <>
      <Nav active="about" />
      <main id="main">
        <section className="mp-hero">
          <div className="wrap">
            <div className="mp-badge">
              <i style={{ background: "var(--ink)" }} aria-hidden />
              about · {COMPANY}
            </div>
            <h1 className="mp-name" style={{ fontSize: "clamp(40px, 5.4vw, 68px)", maxWidth: 980 }}>
              We tell you what nature can do to your home.
            </h1>
            <p className="mp-lead" style={{ maxWidth: 780 }}>
              {COMPANY} is an environmental screening company. We build our own physics models of flood, heat, wind,
              ground and fire, run them on the block around a house, and tell you plainly what they show: before you
              buy it, and again when a storm is on the way.
            </p>
            <figure style={{ margin: "28px 0 0" }}>
              <AboutScene label="Illustration: an architect's model of a city block of white row houses, one of them marked. Five clear sheets rise off the block one at a time and hang above it like the layers of an architect's drawing, each a map of the same block: ground movement drawn as contours, flood water in the low streets, heat warmest over asphalt and coolest in the park, wind streaming down the streets, and fire embers drifting in from one side. A dashed line drops through all five sheets at the marked house." />
              <figcaption className="mp-caption">Five models, one block, read at your house. An illustration on a made-up block, not a result.</figcaption>
            </figure>
          </div>
        </section>

        <section id="story">
          <div className="wrap ab-story">
            <div>
              <div className="kicker">why we exist</div>
              <h2 className="ab-quote">Nature is stronger than any of us. Knowing what it can do to your home shouldn&apos;t be a privilege.</h2>
              <div className="prose">
                <p>
                  When Hurricane Sandy came ashore on the New Jersey coast, our founder&apos;s family home caught fire,
                  and the power stayed off for three weeks. It was a lesson in how strong nature is, and in how little
                  most families know about what it can do to the place they live, until it does it.
                </p>
                <p>
                  That founder is an environmental planner, with a degree in environmental science, a master&apos;s in
                  sustainable urban environments and five years on climate adaptation and infrastructure projects. Those
                  projects run on flood models, heat studies and ground surveys that home buyers never get to see.{" "}
                  {COMPANY} exists to change that.
                </p>
                <p>
                  We love the natural world, too. Helping people understand what it does where they live is how people
                  and nature both get to thrive.
                </p>
              </div>
            </div>
            <aside className="ab-mission" aria-label="Our mission">
              <div className="kicker">our mission</div>
              <p>
                Protect our neighbors. Give every home buyer the tools and the knowledge they should have before the
                biggest decision of their lives, so nobody is taken advantage of or left to guess.
              </p>
              <span className="ab-mission-foot">Environmental screening, done properly: more to go on before you talk to an inspector, an engineer or an insurer.</span>
            </aside>
          </div>
        </section>

        <section style={{ background: "var(--paper-2)" }} id="what-we-make">
          <div className="wrap">
            <div className="kicker">what we make</div>
            <h2 style={{ margin: "8px 0 8px" }}>Free to look. Paid to go deep.</h2>
            <p className="ab-sub">In the order most people meet them.</p>
            <div className="ab-products">
              {PRODUCTS.map((p, i) => (
                <Link key={p.name} href={p.href} className="ab-product" style={{ ["--pc" as string]: p.col } as React.CSSProperties}>
                  <span className="ab-step">{String(i + 1).padStart(2, "0")}</span>
                  <span className="ab-tag">{p.tag}</span>
                  <h3>{p.name}</h3>
                  <p>{p.body}</p>
                  <span className="ab-cta">
                    {p.cta} <span className="arrow">→</span>
                  </span>
                </Link>
              ))}
            </div>
            <p className="ab-soon">
              <b>Coming soon:</b> <Link href="/acorn">Acorn</Link>, a small sensor for your own yard.
            </p>
          </div>
        </section>

        <section id="principles">
          <div className="wrap">
            <div className="kicker">how we work</div>
            <h2 style={{ margin: "8px 0 24px" }}>The rules we hold ourselves to.</h2>
            <ol className="ab-rules">
              {PRINCIPLES.map((p, i) => (
                <li key={p.t}>
                  <span className="ab-num">{String(i + 1).padStart(2, "0")}</span>
                  <h3>{p.t}</h3>
                  <p>
                    {p.b}
                    {p.link && (
                      <>
                        {" "}
                        <Link href={p.link.href}>{p.link.label} →</Link>
                      </>
                    )}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="ab-end">
          <div className="wrap">
            <h2 style={{ margin: "0 0 14px" }}>Want a report, or have a question?</h2>
            <ModelLimit />
            <div className="row" style={{ gap: 10, marginTop: 18 }}>
              <Link href="/start" className="btn btn-accent">
                Get a report <span className="arrow">→</span>
              </Link>
              <Link href="/map" className="btn">
                Look up a home
              </Link>
              <a href={`mailto:${EMAIL_PRIMARY}`} className="btn">
                {EMAIL_PRIMARY}
              </a>
            </div>
            <p className="ab-company">
              {COMPANY_LEGAL} · founded {FOUNDED_YEAR} · {OFFICE_CITY}, {OFFICE_STATE}
            </p>
          </div>
        </section>
        <Journey />
      </main>

      <Footer />
    </>
  );
}
