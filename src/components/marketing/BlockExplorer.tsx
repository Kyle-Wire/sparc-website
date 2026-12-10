"use client";

import * as React from "react";
import Image from "next/image";

// One real block, four layers (home page, 10 Dec 2026). The pictures are stills of the 3D block on /example
// (public/home/block-<layer>.jpg, captured from BlockViewer), so the home page shows the product itself without
// loading the viewer. Tabs follow the WAI-ARIA tabs pattern: arrow keys move, the panel is announced.

export type ExploreLayer = { id: string; hazard: string; tab: string; tag: string; record: string; view: string; headline: string; level: string };

export function BlockExplorer({ layers, words }: { layers: ExploreLayer[]; words: { record: string; ours: string; answer: string } }) {
  const [i, setI] = React.useState(0);
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const move = (d: number) => {
    const n = (i + d + layers.length) % layers.length;
    setI(n);
    refs.current[n]?.focus();
  };
  const l = layers[i];
  return (
    <div className="bx" data-hazard={l.hazard}>
      <div className="bx-tabs" role="tablist" aria-label="Layer">
        {layers.map((t, k) => (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[k] = el;
            }}
            type="button"
            role="tab"
            id={`bx-tab-${t.id}`}
            aria-selected={k === i}
            aria-controls="bx-panel"
            tabIndex={k === i ? 0 : -1}
            data-hazard={t.hazard}
            onClick={() => setI(k)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); move(1); }
              if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); move(-1); }
            }}
          >
            <span className="bx-tab-name">
              <i className="hazard-mark" data-hazard={t.hazard} aria-hidden />
              {t.tab}
              <small>{t.tag}</small>
            </span>
            <span className="bx-tab-say">{t.headline}</span>
          </button>
        ))}
      </div>
      <div className="bx-panel" role="tabpanel" id="bx-panel" aria-labelledby={`bx-tab-${l.id}`}>
        <div className="bx-stage">
          {layers.map((t, k) => (
            <Image key={t.id} src={`/home/layer-${t.id}.jpg`} alt={k === i ? t.view : ""} width={1040} height={892} data-on={k === i ? "" : undefined} priority={k === 0} />
          ))}
        </div>
        <dl className="bx-read" key={l.id}>
          <div>
            <dt>{words.record}</dt>
            <dd>{l.record}</dd>
          </div>
          <div>
            <dt>{words.ours}</dt>
            <dd>{l.view}</dd>
          </div>
          <div className="bx-answer">
            <dt>{words.answer}</dt>
            <dd>
              <strong>{l.headline}</strong>
              <small>{l.level}</small>
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
