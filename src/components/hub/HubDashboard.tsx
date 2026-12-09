"use client";

import * as React from "react";
import { StormAheadScene, type StormSceneWords } from "@/components/stormahead/StormAheadScene";
import type { HubCopy, HubHazard, HubKey } from "@/lib/copy/hub";

// The sample Field Station dashboard: what a subscriber sees, with the key tabs across the top (like the Field Kit
// page's air/surface/street/ground tabs, components/example/BlockViewer.tsx). Every picture is the report's
// bird's-eye view: label-free SVG scenes from public/hub (scripts/hub-scenes/build.py), and for rain the
// top-down three.js storm scene. The house and its readings are made up and say so.

const STAGE_COLORS = ["var(--muted)", "var(--amber-ink)", "var(--fire)", "var(--heat)", "var(--flood)"];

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

type Tab = "overview" | HubKey;

function stageName(copy: HubCopy, h: HubHazard) {
  return (h.key === "fire" ? copy.fireStages : copy.stages)[h.stage];
}

function Thumb({ h }: { h: HubHazard }) {
  const src = h.img ?? "/hub/block-rain.svg";
  // eslint-disable-next-line @next/next/no-img-element -- animated SVG scene, served as is
  return <img className="fd-thumb" src={src} alt="" loading="lazy" />;
}

function Overview({ copy, go }: { copy: HubCopy; go: (t: Tab) => void }) {
  return (
    <div className="fd-over">
      <div className="fd-tiles">
        {copy.hazards.map((h) => (
          <button key={h.key} type="button" className="fd-tile" data-stage={h.stage} style={{ ["--hc" as string]: h.color, ["--sc" as string]: STAGE_COLORS[h.stage] } as React.CSSProperties} onClick={() => go(h.key)}>
            <Thumb h={h} />
            <span className="fd-stage"><i aria-hidden />{stageName(copy, h)}</span>
            <span className="fd-tname">{h.name}</span>
            <span className="fd-big">{h.big} <small>{h.bigUnit}</small></span>
            <span className="fd-tline">{h.tile}</span>
            <span className="fd-open">{copy.dash.openTab} →</span>
          </button>
        ))}
      </div>
      <div className="fd-changed">
        <h3>{copy.dash.changedTitle}</h3>
        <ol>
          {copy.dash.changed.map((c) => (
            <li key={c.t}>
              <time>{c.t}</time>
              <div>
                <p>{c.b}</p>
                <span className="fd-src">{c.src}</span>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function HazardPanel({ copy, h, sceneLabel }: { copy: HubCopy; h: HubHazard; sceneLabel: string }) {
  const names = h.key === "fire" ? copy.fireStages : copy.stages;
  return (
    <div className="fd-hz" style={{ ["--hc" as string]: h.color } as React.CSSProperties}>
      <div className="fd-art">
        {h.key === "rain" ? (
          <StormAheadScene label={sceneLabel} words={copy.lang === "es" ? SCENE_ES : undefined} />
        ) : (
          <div className={`fd-imgs${h.img2 ? " fd-imgs2" : ""}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- animated SVG scene, served as is */}
            <img src={h.img} alt={h.alt} />
            {h.img2 && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={h.img2} alt={h.alt2 ?? ""} />
            )}
          </div>
        )}
        <p className="fd-key">{h.legend}</p>
        {h.key !== "rain" && (
          <ol className="fd-track" aria-label={copy.dash.stagesLabel}>
            {names.map((n, i) => (
              <li key={n} data-on={i === h.stage ? "" : undefined} data-past={i < h.stage ? "" : undefined} style={{ ["--sc" as string]: STAGE_COLORS[i] } as React.CSSProperties}>
                {n}
              </li>
            ))}
          </ol>
        )}
      </div>
      <div className="fd-side">
        <div className="fd-head">
          <span className="fd-stage" style={{ ["--sc" as string]: STAGE_COLORS[h.stage] } as React.CSSProperties}><i aria-hidden />{stageName(copy, h)}</span>
          <h3>{h.name}</h3>
          <div className="fd-big">{h.big} <small>{h.bigUnit}</small></div>
          {h.key !== "rain" && <p className="fd-sline">{copy.stageLines[h.stage]}</p>}
        </div>
        {h.range && (
          <div className="fd-range">
            <div className="fd-bar" aria-hidden><span style={{ left: "8%" }} /><span style={{ left: "90%" }} /></div>
            <div className="fd-ends">
              <span><b>{h.range.lo}</b> {h.range.loLabel}</span>
              <span><b>{h.range.hi}</b> {h.range.hiLabel}</span>
            </div>
            <p>{h.range.note}</p>
          </div>
        )}
        <dl className="fd-facts">
          <div className="fd-off"><dt>{copy.dash.official}</dt><dd>{h.official}</dd></div>
          <div><dt>{copy.dash.house_}</dt><dd>{h.house}</dd></div>
          <div className="fd-do"><dt>{copy.dash.todo}</dt><dd>{h.todo}</dd></div>
        </dl>
        <div className="fd-lists">
          <div>
            <div className="fd-tag fd-now">{copy.dash.atLaunch}</div>
            <ul>{h.now.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
          <div>
            <div className="fd-tag fd-soon">{copy.dash.coming}</div>
            <ul>{h.coming.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
        </div>
        <p className="fd-src">{copy.dash.sources}: {h.src}</p>
      </div>
    </div>
  );
}

export function HubDashboard({ copy }: { copy: HubCopy }) {
  const [tab, setTab] = React.useState<Tab>("overview");
  const tabsRef = React.useRef<HTMLDivElement>(null);
  const go = (t: Tab) => {
    setTab(t);
    tabsRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };
  const tabs: { id: Tab; label: string; h?: HubHazard }[] = [
    { id: "overview", label: copy.dash.overview },
    ...copy.hazards.map((h) => ({ id: h.key as Tab, label: h.name, h })),
  ];
  const cur = copy.hazards.find((h) => h.key === tab);
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const i = tabs.findIndex((t) => t.id === tab);
    const n = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length].id;
    setTab(n);
    (tabsRef.current?.querySelector(`[data-tab="${n}"]`) as HTMLButtonElement | null)?.focus();
  };
  return (
    <div className="fd" aria-label={copy.dash.label} role="region">
      <div className="fd-top">
        <div>
          <div className="fd-meta">FIELD STATION · {copy.dash.updated}</div>
          <div className="fd-house">{copy.dash.house}</div>
          <p className="fd-hsub">{copy.dash.houseSub}</p>
        </div>
        <span className="fd-sample">{copy.dash.sample}</span>
      </div>
      <div className="fd-official">
        <span className="fd-otag">{copy.dash.officialTag}</span>
        <div>
          <b>{copy.dash.officialLine}</b>
          <p>{copy.dash.officialSub}</p>
        </div>
        <div className="fd-olinks">
          <span className="fd-btn">{copy.dash.weather}</span>
          <span className="fd-btn fd-btn-dark">{copy.dash.county} ↗</span>
        </div>
      </div>
      <div className="fd-tabs" role="tablist" aria-label={copy.dash.label} ref={tabsRef} onKeyDown={onKey}>
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`fd-tab-${t.id}`}
            data-tab={t.id}
            aria-selected={tab === t.id}
            aria-controls="fd-panel"
            tabIndex={tab === t.id ? 0 : -1}
            className="fd-tab"
            style={t.h ? ({ ["--sc" as string]: STAGE_COLORS[t.h.stage] } as React.CSSProperties) : undefined}
            onClick={() => setTab(t.id)}
          >
            {t.h && <i className="fd-dot" aria-hidden />}
            {t.label}
          </button>
        ))}
      </div>
      <div className="fd-panel" id="fd-panel" role="tabpanel" aria-labelledby={`fd-tab-${tab}`}>
        {cur ? <HazardPanel copy={copy} h={cur} sceneLabel={copy.sceneLabel} /> : <Overview copy={copy} go={go} />}
      </div>
      <p className="fd-foot">{copy.dash.footer}</p>
    </div>
  );
}
