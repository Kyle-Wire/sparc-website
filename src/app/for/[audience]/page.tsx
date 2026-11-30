import type * as React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { withPage } from "@/lib/seo";
import { Nav, Footer } from "@/components/shell/Shell";
import { PageHero } from "@/components/marketing/page-shell";
import { ModelLimit } from "@/components/marketing/ModelLimit";
import { EMAIL_PRIMARY } from "@/lib/brand";
import { AUDIENCES, audience, type Audience, type Cell } from "@/lib/audiences";
import { PORTFOLIO, REPORT, formatPrice, portfolioEnabled } from "@/lib/payments/catalog";
import "@/styles/partners.css";
import "@/styles/audiences.css";

// One page per group beyond home buyers: homeowners, landlords, contractors,
// communities. The words, and the legal checks behind them, are in
// src/lib/audiences.ts. Same report and price for everyone; no page here
// offers a discount, a referral fee or a group contract.

type Props = { params: Promise<{ audience: string }> };

// Read at request time, so turning the several-homes price on or off needs no rebuild.
export const dynamic = "force-dynamic";

function answer(f: Audience["faq"][number]): string {
  if (!f.aPortfolio || !portfolioEnabled()) return f.a;
  return f.aPortfolio.replace("{portfolio}", formatPrice(PORTFOLIO.priceCents)).replace("{price}", formatPrice(REPORT.priceCents));
}

export function generateStaticParams() {
  return AUDIENCES.map((a) => ({ audience: a.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { audience: slug } = await params;
  const a = audience(slug);
  if (!a) return {};
  return withPage(`/for/${a.slug}`, { title: `For ${a.name.toLowerCase()}`, description: a.description });
}

function Cells({ cells }: { cells: Cell[] }) {
  return (
    <div className="pt-grid">
      {cells.map((c) => (
        <div key={c.t} className="card pt-cell">
          <h3>{c.t}</h3>
          <p>{c.b}</p>
          {c.href && (
            <p className="pt-cell-link">
              <Link href={c.href}>{c.link} →</Link>
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

function Cta({ a }: { a: Audience }) {
  if (a.cta.href)
    return (
      <Link className="btn btn-accent" href={a.cta.href}>
        {a.cta.label} <span className="arrow">→</span>
      </Link>
    );
  return (
    <a className="btn btn-accent" href={`mailto:${EMAIL_PRIMARY}?subject=${encodeURIComponent(a.cta.mail ?? "Hello")}`}>
      {a.cta.label} <span className="arrow">→</span>
    </a>
  );
}

export default async function AudiencePage({ params }: Props) {
  const { audience: slug } = await params;
  const a = audience(slug);
  if (!a) notFound();
  const style = { ["--au" as string]: a.accent } as React.CSSProperties;

  return (
    <>
      <Nav />
      <main id="main" style={style}>
        <PageHero kicker={a.kicker} title={a.title} lead={a.lead} accent={a.accent} />
        <section>
          <div className="wrap">
            <div className="row" style={{ gap: 10, flexWrap: "wrap", marginBottom: 18 }}>
              <Cta a={a} />
              <Link className="btn" href="/report/sample">
                See a sample report
              </Link>
            </div>
            <ModelLimit />
            <div className="kicker" style={{ marginTop: 28 }}>
              the moments
            </div>
            <h2 style={{ margin: "8px 0 20px" }}>{a.momentsTitle}</h2>
            <Cells cells={a.moments} />
          </div>
        </section>

        <section style={{ background: "var(--paper-2)" }}>
          <div className="wrap">
            <div className="kicker">what you get</div>
            <h2 style={{ margin: "8px 0 20px" }}>{a.getsTitle}</h2>
            <Cells cells={a.gets} />
          </div>
        </section>

        <section>
          <div className="wrap pt-two">
            <div>
              <div className="kicker">what we never do</div>
              <h2 style={{ margin: "8px 0 16px" }}>Said plainly, up front.</h2>
              <ul className="au-never">
                {a.never.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
              <p className="pt-small">
                Getting a free national score instead? <Link href="/free-scores">How it differs from this report</Link>.
              </p>
            </div>
            <div>
              <div className="kicker">questions</div>
              <h2 style={{ margin: "8px 0 16px" }}>Before you ask.</h2>
              <div className="pt-faq">
                {a.faq.map((f) => (
                  <details key={f.q} className="card pt-cell">
                    <summary>{f.q}</summary>
                    <p>{answer(f)}</p>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section style={{ background: "var(--paper-2)" }}>
          <div className="wrap">
            <div className="kicker">other people we work for</div>
            <div className="au-hub" style={{ marginTop: 14 }}>
              {AUDIENCES.filter((o) => o.slug !== a.slug).map((o) => (
                <Link key={o.slug} href={`/for/${o.slug}`} className="card" style={{ ["--au" as string]: o.accent } as React.CSSProperties}>
                  <div className="kicker">{o.name}</div>
                  <h3>{o.title}</h3>
                </Link>
              ))}
              <Link href="/partners" className="card" style={{ ["--au" as string]: "var(--flood)" } as React.CSSProperties}>
                <div className="kicker">Agents and inspectors</div>
                <h3>Your clients ask about flooding. Now you have an answer.</h3>
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
