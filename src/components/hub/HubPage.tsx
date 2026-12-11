import { Journey } from "@/components/marketing/Journey";
import type * as React from "react";
import Link from "next/link";
import type { Route } from "next";
import { Nav, Footer } from "@/components/shell/Shell";
import { HubDashboard } from "@/components/hub/HubDashboard";
import { PageHero } from "@/components/marketing/page-shell";
import type { HubCopy } from "@/lib/copy/hub";

// Field Station's page (/field-station and /es/field-station): the continuing service after the report.
// Round 4 (Kyle, 9 Dec 2026): the same dark page header as every other page (PageHero), no blue, the sample in the
// Field Kit page's charcoal band, a suburban house at the wildland edge. Round 3: the prices sit at the top (3 months free, then $10 a month or $96 a year), the sample
// dashboard sits in a full-width tinted band so it reads as "this is the sample" from top to bottom, and below it
// how it talks to you beside the one reminder email. Words in src/lib/copy/hub.ts.

export function HubPage({ copy, top }: { copy: HubCopy; top?: React.ReactNode }) {
  const es = copy.lang === "es";
  return (
    <>
      <Nav active="storm" lang={copy.lang} alt={(es ? "/field-station" : "/es/field-station") as Route} />
      <main id="main">
        {top}
        <PageHero kicker={copy.badge} title={copy.h1} lead={copy.lead} accent="var(--amber)" />

        <section className="fs-offer-sec" aria-label={copy.plans.free}>
          <div className="wrap">
            <div className="fs-plans">
              <div className="fs-plan fs-plan-free">
                <strong>{copy.plans.free}</strong>
                <span>{copy.plans.freeNote}</span>
              </div>
              <div className="fs-plan">
                <strong>{copy.plans.month}</strong>
                <span>{copy.plans.monthNote}</span>
              </div>
              <div className="fs-plan">
                <strong>{copy.plans.year}</strong>
                <span>{copy.plans.yearNote}</span>
              </div>
            </div>
            <p className="fs-promise">{copy.plans.promise} <span>{copy.notStarted}</span></p>
            <div className="row" style={{ gap: 10, flexWrap: "wrap", marginTop: 16 }}>
              <Link href="/start" className="btn btn-accent">
                {copy.plans.cta} <span className="arrow">→</span>
              </Link>
              <Link href="/pricing" className="btn">
                {copy.plans.all}
              </Link>
            </div>
          </div>
        </section>

        <section className="fs-dash" aria-labelledby="fs-band-h">
          <div className="wrap">
            <div className="fs-band-head">
              <span className="fs-band-tag">{copy.band.kicker}</span>
              <h2 id="fs-band-h">{copy.band.h2}</h2>
            </div>
            <HubDashboard copy={copy} />
            <div className="fs-band-end" aria-hidden><span>{copy.band.end}</span></div>
          </div>
        </section>

        {copy.cadence && (
          <section aria-labelledby="fs-cadence-h">
            <div className="wrap">
              <div className="kicker">{copy.cadence.kicker}</div>
              <h2 id="fs-cadence-h" style={{ margin: "8px 0 10px" }}>{copy.cadence.h2}</h2>
              <p className="fs-pbody" style={{ maxWidth: 760, margin: "0 0 18px" }}>{copy.cadence.lead}</p>
              <div className="fs-cadence-grid">
                <table className="fs-cadence">
                  <thead>
                    <tr>{copy.cadence.head.map((h) => <th key={h} scope="col">{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {copy.cadence.rows.map((r) => (
                      <tr key={r.what}>
                        <th scope="row">{r.what}</th>
                        <td>{r.how}</td>
                        <td className="mono">{r.src}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="card fs-quiet">
                  <div className="kicker">{copy.cadence.quietKicker}</div>
                  <h3>{copy.cadence.quietH2}</h3>
                  <ul className="mp-tells">{copy.cadence.quiet.map((x) => <li key={x}>{x}</li>)}</ul>
                  <p className="fs-quiet-note">{copy.cadence.note}</p>
                </div>
              </div>
            </div>
          </section>
        )}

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
              <p className="fs-pbody">{copy.price.body}</p>
              <div className="fs-mail" aria-label={copy.price.reminderTitle}>
                <span>{copy.price.reminderFrom}</span>
                <b>{copy.price.reminderTitle}</b>
                <p>{copy.price.reminder}</p>
              </div>
            </div>
          </div>
          <div className="wrap">
            <p className="fs-acorn">
              {copy.acorn.b} <Link href="/acorn">{copy.acorn.link}</Link>.
            </p>
          </div>
        </section>
        {!es && <Journey current="station" />}
      </main>
      <Footer />
    </>
  );
}
