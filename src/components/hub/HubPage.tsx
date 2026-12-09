import type * as React from "react";
import Link from "next/link";
import type { Route } from "next";
import { Nav, Footer } from "@/components/shell/Shell";
import { HubDashboard } from "@/components/hub/HubDashboard";
import type { HubCopy } from "@/lib/copy/hub";

// Field Station's page (/field-station and /es/field-station): the continuing service after the report.
// Round 2 (Kyle, 9 Dec 2026): condensed to three parts. A short hero with the offer, the sample dashboard itself
// (tabs across the top, everything bird's-eye; components/hub/HubDashboard.tsx), then how it talks to you beside
// the offer and the one renewal email. Words in src/lib/copy/hub.ts.

export function HubPage({ copy, top }: { copy: HubCopy; top?: React.ReactNode }) {
  const es = copy.lang === "es";
  return (
    <>
      <Nav active="storm" lang={copy.lang} alt={(es ? "/field-station" : "/es/field-station") as Route} />
      <main id="main">
        {top}
        <section className="fs-hero">
          <div className="wrap">
            <div className="mp-badge">
              <i style={{ background: "var(--flood)" }} aria-hidden />
              {copy.badge}
            </div>
            <h1 className="mp-name" style={{ fontSize: "clamp(36px, 4.6vw, 58px)" }}>{copy.h1}</h1>
            <p className="mp-lead" style={{ maxWidth: 780 }}>{copy.lead}</p>
            <p className="fs-offer">
              <b>{copy.offer}</b> <span>{copy.notStarted}</span>
            </p>
          </div>
        </section>

        <section className="fs-dash">
          <div className="wrap">
            <HubDashboard copy={copy} />
          </div>
        </section>

        <section>
          <div className="wrap mp-two">
            <div>
              <div className="kicker">{copy.voice.kicker}</div>
              <h2 style={{ margin: "8px 0 16px" }}>{copy.voice.h2}</h2>
              <ul className="mp-tells">{copy.voice.tells.map((x) => <li key={x}>{x}</li>)}</ul>
              <div className="kicker" style={{ marginTop: 24 }}>{copy.voice.neverKicker}</div>
              <ul className="mp-tells mp-never" style={{ marginTop: 10 }}>{copy.voice.never.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
            <div className="card fs-price">
              <div className="kicker">{copy.price.kicker}</div>
              <h3>{copy.price.h2}</h3>
              <div className="sa-price" style={{ margin: "10px 0 6px" }}>
                <strong>{copy.price.free}</strong>
                <span>{copy.price.freeNote}</span>
              </div>
              <div className="sa-price">
                <strong>{copy.price.after}</strong>
                <span>{copy.price.afterNote}</span>
              </div>
              <p className="fs-pbody">{copy.price.body}</p>
              <div className="fs-mail" aria-label={copy.price.reminderTitle}>
                <span>{copy.price.reminderFrom}</span>
                <b>{copy.price.reminderTitle}</b>
                <p>{copy.price.reminder}</p>
              </div>
              <div className="row" style={{ gap: 10, flexWrap: "wrap", marginTop: 16 }}>
                <Link href="/start" className="btn btn-accent">
                  {copy.price.cta} <span className="arrow">→</span>
                </Link>
                <Link href="/pricing" className="btn">
                  {copy.price.plans}
                </Link>
              </div>
            </div>
          </div>
          <div className="wrap">
            <p className="fs-acorn">
              {copy.acorn.b} <Link href="/acorn">{copy.acorn.link}</Link>.
            </p>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
