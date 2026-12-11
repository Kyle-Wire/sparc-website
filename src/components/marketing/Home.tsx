import Link from "next/link";
import * as React from "react";
import { Nav, Footer } from "@/components/shell/Shell";
import { PlaceSearch } from "@/components/place/PlaceSearch";
import { HazardBar, Stamp } from "@/components/marketing/brand";
import { HeroTimelapse } from "@/components/marketing/HeroTimelapse";
import { BlockExplorer, type ExploreLayer } from "@/components/marketing/BlockExplorer";
import { Journey } from "@/components/marketing/Journey";
import { HERO, HOME, REMEMBERS, NEVER, CLOSER, LANDING_UI } from "@/lib/copy/marketing";
import { LAYERS } from "@/lib/example/sample-a";

// The home page, rethought for clarity (10 Dec 2026). Six screens, one idea each; see HOME in
// src/lib/copy/marketing.ts for the order and why. The hero (headline, search, time-lapse) is unchanged apart
// from a shorter lead. Everything the old page explained at length now lives on /how-it-works, one click away.
// English only for now: /es still uses the earlier layout (components/marketing/Landing.tsx).

const ORDER = ["street", "surface", "ground", "air"] as const;
const HAZARD: Record<string, string> = { street: "flood", surface: "heat", ground: "ground", air: "wind" };

export function Home({ offer }: { offer?: { price: string; days: number; invite?: boolean } }) {
  const layers: ExploreLayer[] = ORDER.map((id) => {
    const l = LAYERS.find((x) => x.id === id)!;
    return { id, hazard: HAZARD[id], ...HOME.explore.layers[id], headline: l.headline, level: l.level };
  });
  return (
    <>
      <Nav active="home" />
      <main id="main" className="home2">
        <section className="hiw-hero" id="search">
          <div className="wrap hiw-hero-grid">
            <div>
              <HazardBar size="lg" />
              <h1>{HERO.title}</h1>
              <p className="lead">{HOME.hero.lead}</p>
              <div className="hiw-search">
                <PlaceSearch help={HERO.searchHelp} />
              </div>
              <div className="hiw-second">
                <Link href="/report/sample" className="btn">
                  {HERO.sample} <span className="arrow">→</span>
                </Link>
                {offer && (
                  <p className="hiw-offer">
                    {HERO.offer(offer.price, offer.days)}
                    {offer.invite ? ` ${HERO.invite}` : ""}
                  </p>
                )}
              </div>
            </div>
            <HeroTimelapse />
          </div>
        </section>

        <section className="h2-free">
          <div className="wrap h2-free-grid">
            <div className="hiw-head">
              <Stamp>{HOME.free.kicker}</Stamp>
              <h2>{HOME.free.title}</h2>
              <p className="lead">{HOME.free.lead}</p>
              <div className="remembers-cta">
                <a href="#search" className="btn btn-accent">
                  {HOME.free.cta} <span className="arrow">→</span>
                </a>
                <Link href="/data">{HOME.free.sources}</Link>
              </div>
            </div>
            <ul className="h2-qs">
              {REMEMBERS.items.map((it) => (
                <li key={it.q} data-hazard={it.hazard}>
                  <strong>{it.q}</strong>
                  <small>{it.src}</small>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="h2-explore" style={{ background: "var(--paper-2)" }}>
          <div className="wrap">
            <div className="hiw-head">
              <Stamp tone="accent">{HOME.explore.kicker}</Stamp>
              <h2>{HOME.explore.title}</h2>
              <p className="lead">{HOME.explore.lead}</p>
            </div>
            <BlockExplorer layers={layers} words={{ record: HOME.explore.record, ours: HOME.explore.ours, answer: HOME.explore.answer }} />
            <div className="h2-explore-foot">
              <Link href="/example" className="btn">
                {HOME.explore.walk} <span className="arrow">→</span>
              </Link>
              <Link href="/report/sample" className="btn btn-ghost">
                {HOME.explore.sample}
              </Link>
              <small>{HOME.explore.note}</small>
            </div>
          </div>
        </section>

        <section className="h2-path">
          <div className="wrap">
            <div className="hiw-head">
              <Stamp>{HOME.path.kicker}</Stamp>
              <h2>{HOME.path.title}</h2>
              <p className="lead">{HOME.path.lead}</p>
            </div>
            <Journey variant="cards" />
            <p className="h2-more">
              <Link href="/how-it-works">
                {HOME.more} <span className="arrow">→</span>
              </Link>
            </p>
          </div>
        </section>

        <section className="ink-band">
          <div className="wrap">
            <div className="hiw-head">
              <span className="kicker">{HOME.count.kicker}</span>
              <h2>{HOME.count.title}</h2>
              <p className="lead">{HOME.count.lead}</p>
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
                {LANDING_UI.map}
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
