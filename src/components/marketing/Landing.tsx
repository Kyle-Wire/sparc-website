import Link from "next/link";
import { ModelLimit } from "@/components/marketing/ModelLimit";
import type { Route } from "next";
import * as React from "react";
import { Nav, Footer } from "@/components/shell/Shell";
import { PlaceSearch, type SearchWords } from "@/components/place/PlaceSearch";
import { HazardBar, Stamp } from "@/components/marketing/brand";
import { HeroTimelapse } from "@/components/marketing/HeroTimelapse";

// The landing page's layout, in any language. Its words come in as `copy`:
// src/lib/copy/marketing.ts (English, at /) or marketing.es.ts (Spanish, at /es).
// Moved here from src/app/page.tsx on 29 Nov 2026 so both languages share one
// layout and cannot drift apart.

type Item = { n: string; t: string; b: string };
export interface LandingCopy {
  HERO: { kicker: string; title: string; lead: string; searchHelp: string; check?: { lead: string; link: string }; sample?: string; offer?: (price: string, days: number) => string; invite?: string };
  REMEMBERS: { kicker: string; title: string; lead: string; items: readonly { q: string; src: string; hazard: string }[] };
  TWO_QUESTIONS: {
    kicker: string;
    title: string;
    free: { name: string; tag: string; question: string; points: readonly string[]; cta: string };
    paid: { name: string; tag: string; question: string; points: readonly string[]; limit: string; cta: string };
  };
  SIMULATE: { kicker: string; title: string; lead: string; lookup: { name: string; points: readonly string[] }; simulation: { name: string; points: readonly string[] }; items: readonly Item[]; more: string };
  AFTER: { kicker: string; title: string; lead: string; items: readonly Item[]; note: string };
  STEPS: { kicker: string; title: string; items: readonly Item[] };
  NEVER: { kicker: string; title: string; items: readonly { t: string; b: string }[] };
  CLOSER: { title: string; lead: string; cta: string };
  UI: { sources: string; pricing: string; map: string };
  SEARCH?: Partial<SearchWords>;
}

export function Landing({ copy, lang = "en", top, offer }: { copy: LandingCopy; lang?: "en" | "es"; top?: React.ReactNode; offer?: { price: string; days: number; invite?: boolean } }) {
  const { HERO, REMEMBERS, TWO_QUESTIONS, SIMULATE, AFTER, STEPS, NEVER, CLOSER, UI, SEARCH } = copy;
  const href = (en: string, es?: string) => (lang === "es" && es ? es : en) as Route;
  return (
    <>
      <Nav active="how" lang={lang} />
      <main id="main">
      {top}

      <section className="hiw-hero" id="search">
        <div className="wrap hiw-hero-grid">
          <div>
            <HazardBar size="lg" />
            <h1>{HERO.title}</h1>
            <p className="lead">{HERO.lead}</p>
            <div className="hiw-search">
              <PlaceSearch help={HERO.searchHelp} words={SEARCH} />
            </div>
            {HERO.sample && (
              <div className="hiw-second">
                <Link href={href("/report/sample", "/es/muestra")} className="btn">
                  {HERO.sample} <span className="arrow">→</span>
                </Link>
                {offer && HERO.offer && (
                  <p className="hiw-offer">
                    {HERO.offer(offer.price, offer.days)}
                    {offer.invite && HERO.invite ? ` ${HERO.invite}` : ""}
                  </p>
                )}
              </div>
            )}
            {HERO.check && (
              <p className="hiw-check">
                {HERO.check.lead} <Link href="/check">{HERO.check.link} <span className="arrow">→</span></Link>
              </p>
            )}
            {offer && HERO.offer && !HERO.sample && <p className="hiw-check">{HERO.offer(offer.price, offer.days)}</p>}
          </div>
          <HeroTimelapse />
        </div>
      </section>

      <section>
        <div className="wrap">
          <div className="hiw-head">
            <Stamp>{REMEMBERS.kicker}</Stamp>
            <h2>{REMEMBERS.title}</h2>
            <p className="lead">{REMEMBERS.lead}</p>
          </div>
          <ul className="remembers" style={{ padding: 0, margin: 0 }}>
            {REMEMBERS.items.map((it) => (
              <li key={it.q} data-hazard={it.hazard}>
                <strong>{it.q}</strong>
                <small>{it.src}</small>
              </li>
            ))}
          </ul>
          <div className="remembers-cta">
            <a href="#search" className="btn btn-accent">
              {TWO_QUESTIONS.free.cta} <span className="arrow">→</span>
            </a>
            <Link href="/data">{UI.sources}</Link>
          </div>
        </div>
      </section>

      <section style={{ background: "var(--paper-2)" }}>
        <div className="wrap">
          <div className="hiw-head">
            <Stamp>{TWO_QUESTIONS.kicker}</Stamp>
            <h2>{TWO_QUESTIONS.title}</h2>
          </div>
          <div className="two-q">
            <div>
              <Stamp tone="muted">{TWO_QUESTIONS.free.tag}</Stamp>
              <h3>{TWO_QUESTIONS.free.name}</h3>
              <p className="q">{TWO_QUESTIONS.free.question}</p>
              <ul>
                {TWO_QUESTIONS.free.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
              <div className="actions">
                <a href="#search" className="btn">
                  {TWO_QUESTIONS.free.cta} <span className="arrow">→</span>
                </a>
              </div>
            </div>
            <div>
              <Stamp tone="accent">{TWO_QUESTIONS.paid.tag}</Stamp>
              <h3>{TWO_QUESTIONS.paid.name}</h3>
              <p className="q">{TWO_QUESTIONS.paid.question}</p>
              <ul>
                {TWO_QUESTIONS.paid.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
              <ModelLimit text={TWO_QUESTIONS.paid.limit} />
              <div className="actions">
                <Link href={href("/report/sample", "/es/muestra")} className="btn btn-accent">
                  {TWO_QUESTIONS.paid.cta} <span className="arrow">→</span>
                </Link>
                <Link href="/pricing" className="btn btn-ghost">
                  {UI.pricing}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="simulate">
        <div className="wrap">
          <div className="hiw-head">
            <Stamp tone="accent">{SIMULATE.kicker}</Stamp>
            <h2>{SIMULATE.title}</h2>
            <p className="lead">{SIMULATE.lead}</p>
          </div>
          <div className="hiw-vs">
            <div className="hiw-vs-col">
              <h3>{SIMULATE.lookup.name}</h3>
              <ul>
                {SIMULATE.lookup.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
            <div className="hiw-vs-col hiw-vs-ours">
              <h3>{SIMULATE.simulation.name}</h3>
              <ul>
                {SIMULATE.simulation.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
          </div>
          <div className="steps3 steps4">
            {SIMULATE.items.map((s) => (
              <div key={s.n}>
                <span className="n">{s.n}</span>
                <h3>{s.t}</h3>
                <p>{s.b}</p>
              </div>
            ))}
          </div>
          <p style={{ marginTop: 24 }}>
            <Link href="/models">
              {SIMULATE.more} <span className="arrow">→</span>
            </Link>
          </p>
        </div>
      </section>

      <section style={{ background: "var(--paper-2)" }}>
        <div className="wrap">
          <div className="hiw-head">
            <Stamp>{STEPS.kicker}</Stamp>
            <h2>{STEPS.title}</h2>
          </div>
          <div className="steps3">
            {STEPS.items.map((s) => (
              <div key={s.n}>
                <span className="n">{s.n}</span>
                <h3>{s.t}</h3>
                <p>{s.b}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="after">
        <div className="wrap">
          <div className="hiw-head">
            <Stamp>{AFTER.kicker}</Stamp>
            <h2>{AFTER.title}</h2>
            <p className="lead">{AFTER.lead}</p>
          </div>
          <div className="steps3">
            {AFTER.items.map((s) => (
              <div key={s.n}>
                <span className="n">{s.n}</span>
                <h3>{s.t}</h3>
                <p>{s.b}</p>
              </div>
            ))}
          </div>
          <p className="screening-note" style={{ marginTop: 24 }}>{AFTER.note}</p>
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

      <section>
        <div className="wrap closer">
          <HazardBar />
          <h2>{CLOSER.title}</h2>
          <p className="lead">{CLOSER.lead}</p>
          <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
            <a href="#search" className="btn btn-accent">
              {CLOSER.cta} <span className="arrow">→</span>
            </a>
            <Link href="/map" className="btn">
              {UI.map}
            </Link>
          </div>
        </div>
      </section>

      </main>

      <Footer lang={lang} />
    </>
  );
}
