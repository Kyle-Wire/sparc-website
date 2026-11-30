import type * as React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { withPage } from "@/lib/seo";
import { Nav, Footer } from "@/components/shell/Shell";
import { PageHero } from "@/components/marketing/page-shell";
import { ModelLimit } from "@/components/marketing/ModelLimit";
import { AUDIENCES } from "@/lib/audiences";
import "@/styles/partners.css";
import "@/styles/audiences.css";

export const metadata: Metadata = withPage("/for", {
  title: "Who it's for",
  description:
    "Home buyers, homeowners, landlords, contractors and community groups: who the SPARC Labs Field Kit report is for, and what it shows each of them.",
});

// The hub for the audience pages (src/lib/audiences.ts).

export default function ForPage() {
  const cards = [
    { slug: "buyers", href: "/", name: "Home buyers", title: "Know the block before you sign.", accent: "var(--flood)" },
    ...AUDIENCES.map((a) => ({ slug: a.slug, href: `/for/${a.slug}`, name: a.name, title: a.title, accent: a.accent })),
    { slug: "partners", href: "/partners", name: "Agents and inspectors", title: "Your clients ask about flooding. Now you have an answer.", accent: "var(--flood)" },
  ];
  return (
    <>
      <Nav />
      <main id="main">
        <PageHero
          kicker="who it's for"
          title="One block, many people who care about it."
          lead="The same report serves whoever has a stake in a house: the person buying it, the person living in it, the person renting it out, the person fixing it and the neighbours around it. Same models, same price, same limits."
          accent="var(--flood)"
        />
        <section>
          <div className="wrap">
            <ModelLimit />
            <div className="au-hub" style={{ marginTop: 20 }}>
              {cards.map((c) => (
                <Link key={c.slug} href={c.href as never} className="card" style={{ ["--au" as string]: c.accent } as React.CSSProperties}>
                  <div className="kicker">{c.name}</div>
                  <h3>{c.title}</h3>
                </Link>
              ))}
            </div>
            <p className="pt-small" style={{ marginTop: 20 }}>
              <Link href="/free-scores">How this report differs from a free score or a flood zone</Link>
              {" · "}
              <Link href="/es">En español</Link>
            </p>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
