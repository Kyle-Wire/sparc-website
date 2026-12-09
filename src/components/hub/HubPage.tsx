import type * as React from "react";
import Link from "next/link";
import type { Route } from "next";
import { Nav, Footer } from "@/components/shell/Shell";
import { StormAheadScene, type StormSceneWords } from "@/components/stormahead/StormAheadScene";
import type { HubCopy, HubHazard } from "@/lib/copy/hub";

// Field Station's page (/field-station and /es/field-station): the continuing service after the report.
// One layout, two languages; the words are in src/lib/copy/hub.ts. The hazard pictures are label-free 3D
// block-model scenes (public/hub/*.svg, made by scripts/hub-scenes/build.py) in the report's bird's-eye view;
// the rain scene is the three.js StormAheadScene the page had before.

const STAGE_COLORS = ["var(--line)", "var(--amber-ink)", "var(--fire)", "var(--heat)", "var(--flood)"];
const FIRE_COLORS = ["var(--line)", "var(--amber-ink)", "var(--fire)", "var(--heat)", "var(--wind)"];

const SCENE_ES: StormSceneWords = {
  house: "su casa", heavy: "lluvia más fuerte", fell: "la lluvia que cayó", chip: "Una tormenta hacia una casa",
  models: "Los modelos de su casa", runs: ["ligera", "media", "fuerte"], legend: ["radar: lluvia ligera", "fuerte"],
  play: "Reproducir", pause: "Pausa",
  stages: ["Calma", "Vigilancia", "Preparación", "Tormenta aquí", "Después"],
  lines: [
    "Nada en camino. Seguimos leyendo los pronósticos oficiales.",
    "Un pronóstico oficial pone su zona en el camino de la tormenta.",
    "Los modelos de su casa corren con la tormenta pronosticada.",
    "Lo que muestran los modelos, junto al aviso oficial.",
    "Corremos la lluvia que realmente cayó y comparamos.",
  ],
};

function Hazard({ h, copy }: { h: HubHazard; copy: HubCopy }) {
  return (
    <article className={`fs-hz${h.key === "fire" ? " fs-hz-wide" : ""}`} style={{ ["--hc" as string]: h.color } as React.CSSProperties}>
      {h.img && (
        <div className={`fs-hz-art${h.img2 ? " fs-hz-art2" : ""}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- animated SVG scene, served as is */}
          <img src={h.img} alt={h.alt} loading="lazy" />
          {h.img2 && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={h.img2} alt={h.alt2 ?? ""} loading="lazy" />
          )}
          {h.legend && <p className="fs-hz-key">{h.legend}</p>}
        </div>
      )}
      <div className="fs-hz-body">
        <h3>
          <i aria-hidden /> {h.name}
        </h3>
        <p className="fs-hz-watch">{h.watches}</p>
        <div className="fs-hz-cols">
          <div>
            <div className="fs-tag fs-tag-now">{copy.hazards.nowLabel}</div>
            <ul>{h.now.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
          <div>
            <div className="fs-tag fs-tag-soon">{copy.hazards.comingLabel}</div>
            <ul>{h.coming.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
        </div>
      </div>
    </article>
  );
}

export function HubPage({ copy, top }: { copy: HubCopy; top?: React.ReactNode }) {
  const es = copy.lang === "es";
  const rain = copy.hazards.list.find((h) => h.key === "rain")!;
  const others = copy.hazards.list.filter((h) => h.key !== "rain").sort((a, b) => Number(b.key === "fire") - Number(a.key === "fire"));
  return (
    <>
      <Nav active="storm" lang={copy.lang} alt={(es ? "/field-station" : "/es/field-station") as Route} />
      <main id="main">
        {top}
        <section className="mp-hero">
          <div className="wrap">
            <div className="mp-badge">
              <i style={{ background: "var(--flood)" }} aria-hidden />
              {copy.badge}
            </div>
            <h1 className="mp-name" style={{ fontSize: "clamp(40px, 5.4vw, 68px)" }}>{copy.h1}</h1>
            {copy.lead.map((p) => (
              <p key={p.slice(0, 24)} className="mp-lead" style={{ maxWidth: 780, marginTop: 12 }}>{p}</p>
            ))}
            <p className="mp-lead" style={{ maxWidth: 780, marginTop: 12 }}>{copy.notStarted}</p>
          </div>
        </section>

        <section style={{ background: "var(--paper-2)" }}>
          <div className="wrap">
            <div className="kicker">{copy.hazards.kicker}</div>
            <h2 style={{ margin: "8px 0 10px" }}>{copy.hazards.h2}</h2>
            <p className="mp-lead" style={{ maxWidth: 780 }}>{copy.hazards.lead}</p>

            <article className="fs-hz fs-hz-rain" style={{ ["--hc" as string]: rain.color } as React.CSSProperties}>
              <figure style={{ margin: 0 }}>
                <StormAheadScene label={copy.sceneLabel} words={es ? SCENE_ES : undefined} />
                <figcaption className="mp-caption">{copy.sceneCaption}</figcaption>
              </figure>
              <div className="fs-hz-body">
                <h3>
                  <i aria-hidden /> {rain.name}
                </h3>
                <p className="fs-hz-watch">{rain.watches}</p>
                <div className="fs-hz-cols">
                  <div>
                    <div className="fs-tag fs-tag-now">{copy.hazards.nowLabel}</div>
                    <ul>{rain.now.map((x) => <li key={x}>{x}</li>)}</ul>
                  </div>
                  <div>
                    <div className="fs-tag fs-tag-soon">{copy.hazards.comingLabel}</div>
                    <ul>{rain.coming.map((x) => <li key={x}>{x}</li>)}</ul>
                  </div>
                </div>
              </div>
            </article>

            <div className="fs-hz-grid">
              {others.map((h) => <Hazard key={h.key} h={h} copy={copy} />)}
            </div>
            <p className="mp-caption" style={{ marginTop: 12 }}>{copy.hazards.illus}</p>
          </div>
        </section>

        <section>
          <div className="wrap">
            <div className="kicker">{copy.split.kicker}</div>
            <h2 style={{ margin: "8px 0 20px" }}>{copy.split.h2}</h2>
            <div className="fs-split">
              {[copy.split.report, copy.split.hub].map((c, i) => (
                <div key={c.tag} className={`fs-split-card${i ? " fs-split-hub" : ""}`}>
                  <div className="fs-tag">{c.tag}</div>
                  <h3>{c.t}</h3>
                  <p>{c.b}</p>
                  <ul className="mp-tells">{c.items.map((x) => <li key={x}>{x}</li>)}</ul>
                </div>
              ))}
              <div className="fs-split-arrow" aria-hidden>→</div>
            </div>
          </div>
        </section>

        <section style={{ background: "var(--paper-2)" }}>
          <div className="wrap mp-two">
            <div>
              <div className="kicker">{copy.lot.kicker}</div>
              <h2 style={{ margin: "8px 0 14px" }}>{copy.lot.h2}</h2>
              <p className="mp-lead">{copy.lot.lead}</p>
              <p className="mp-lead" style={{ marginTop: 12 }}>{copy.lot.never}</p>
            </div>
            <div className="card fs-lot">
              <div className="fs-tag">{copy.lot.example}</div>
              <div className="fs-lot-row">
                <span className="fs-lot-k">{copy.lot.station}</span>
                <strong>{copy.lot.stationVal}</strong>
                <span className="fs-lot-n">{copy.lot.stationNote}</span>
              </div>
              <div className="fs-lot-row">
                <span className="fs-lot-k">{copy.lot.lotLabel}</span>
                <div className="fs-lot-range" aria-hidden>
                  <span style={{ left: "10%" }} />
                  <span style={{ left: "88%" }} />
                </div>
                <div className="fs-lot-ends">
                  <span><strong>{copy.lot.shadeVal}</strong> {copy.lot.shade}</span>
                  <span><strong>{copy.lot.sunVal}</strong> {copy.lot.sun}</span>
                </div>
                <span className="fs-lot-n">{copy.lot.lotNote}</span>
              </div>
            </div>
          </div>
        </section>

        <section>
          <div className="wrap mp-two">
            <div>
              <div className="kicker">{copy.fire.kicker}</div>
              <h2 style={{ margin: "8px 0 14px" }}>{copy.fire.h2}</h2>
              <p className="mp-lead" style={{ marginBottom: 18 }}>{copy.fire.lead}</p>
              <ol className="fs-ladder">
                {copy.fire.ladder.map((s, i) => (
                  <li key={s.t} style={{ ["--sc" as string]: FIRE_COLORS[i] } as React.CSSProperties}>
                    <b>{s.t}</b>
                    <span>{s.b}</span>
                  </li>
                ))}
              </ol>
            </div>
            <figure style={{ margin: 0 }}>
              <div className="fs-phone" role="img" aria-label={`${copy.fire.phone.official}. ${copy.fire.phone.order} ${copy.fire.phone.link}. ${copy.fire.phone.note}`}>
                <div className="fs-phone-from">{copy.fire.phone.from}</div>
                <div className="fs-phone-msg">
                  <b>{copy.fire.phone.official}</b>
                  <p>{copy.fire.phone.order}</p>
                  <span className="fs-phone-link">{copy.fire.phone.link} ›</span>
                </div>
                <div className="fs-phone-note">{copy.fire.phone.note}</div>
              </div>
              <figcaption className="mp-caption" style={{ textAlign: "center" }}>{copy.fire.caption}</figcaption>
            </figure>
          </div>
        </section>

        <section style={{ background: "var(--paper-2)" }}>
          <div className="wrap">
            <div className="kicker">{copy.stages.kicker}</div>
            <h2 style={{ margin: "8px 0 20px" }}>{copy.stages.h2}</h2>
            <div className="sa-stages">
              {copy.stages.list.map((s, i) => (
                <div key={s.t} className="sa-stage" style={{ ["--sc" as string]: STAGE_COLORS[i] } as React.CSSProperties}>
                  <h3>{s.t}</h3>
                  <p>{s.b}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section>
          <div className="wrap mp-two">
            <div>
              <div className="kicker">{copy.voice.kicker}</div>
              <h2 style={{ margin: "8px 0 16px" }}>{copy.voice.h2}</h2>
              <ul className="mp-tells">{copy.voice.tells.map((x) => <li key={x}>{x}</li>)}</ul>
              <div className="kicker" style={{ marginTop: 28 }}>{copy.voice.neverKicker}</div>
              <ul className="mp-tells mp-never" style={{ marginTop: 10 }}>{copy.voice.never.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
            <div className="card" style={{ padding: 24 }}>
              <div className="kicker">{copy.price.kicker}</div>
              <div className="sa-price" style={{ margin: "10px 0 6px" }}>
                <strong>{copy.price.free}</strong>
                <span>{copy.price.freeNote}</span>
              </div>
              <div className="sa-price">
                <strong>{copy.price.after}</strong>
                <span>{copy.price.afterNote}</span>
              </div>
              <p style={{ fontSize: 14, color: "var(--ink-2)", lineHeight: 1.6 }}>{copy.price.body}</p>
              <div className="row" style={{ gap: 10, flexWrap: "wrap", marginTop: 14 }}>
                <Link href="/start" className="btn btn-accent">
                  {copy.price.cta} <span className="arrow">→</span>
                </Link>
                <Link href="/pricing" className="btn">
                  {copy.price.plans}
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section style={{ background: "var(--paper-2)" }}>
          <div className="wrap">
            <div className="kicker">{copy.acorn.kicker}</div>
            <h2 style={{ margin: "8px 0 12px" }}>{copy.acorn.h2}</h2>
            <p className="mp-lead">
              {copy.acorn.b} <Link href="/acorn">{copy.acorn.link}</Link>.
            </p>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
