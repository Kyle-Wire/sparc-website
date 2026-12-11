import type { Metadata } from "next";
import Link from "next/link";
import { withPage } from "@/lib/seo";
import { Nav, Footer } from "@/components/shell/Shell";
import { PageHero } from "@/components/marketing/page-shell";
import { Journey } from "@/components/marketing/Journey";
import { PRINCIPLES } from "@/lib/copy/principles";
import { NEVER } from "@/lib/copy/marketing";

// Principles, on its own page (Kyle, 10 Dec 2026: "the principles should have its own page"). Until now the menu's
// Principles opened a section half way down About. The six rules are About's, word for word
// (src/lib/copy/principles.ts); the four promises under them are the home page's.

export const metadata: Metadata = withPage("/principles", {
  title: "Our principles",
  description: "The rules SPARC Labs holds itself to: our own models, straight answers, measured over modeled, open tests with the misses included, and your address kept yours.",
});

export default function PrinciplesPage() {
  return (
    <>
      <Nav active="about" />
      <main id="main">
        <PageHero
          kicker="principles"
          title="The rules we hold ourselves to."
          lead="Six of them. Short enough to read in a minute, specific enough to hold us to. If you catch us breaking one, tell us."
        />
        <section>
          <div className="wrap">
            <ol className="ab-rules pr-rules">
              {PRINCIPLES.map((p, i) => (
                <li key={p.t}>
                  <span className="ab-num">{String(i + 1).padStart(2, "0")}</span>
                  <h2>{p.t}</h2>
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
        <section className="ink-band">
          <div className="wrap">
            <div className="hiw-head">
              <span className="kicker">{NEVER.kicker}</span>
              <h2>{NEVER.title}</h2>
            </div>
            <div className="never">
              {NEVER.items.map((n) => (
                <div key={n.t}>
                  <h3>{n.t}</h3>
                  <p>{n.b}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
        <Journey />
      </main>
      <Footer />
    </>
  );
}
