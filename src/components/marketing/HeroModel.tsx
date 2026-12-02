"use client";

import { useEffect, useRef, useState } from "react";
import type { HeroStage, Reading } from "@/lib/heromodel/stage";
import { BEATS } from "@/lib/heromodel/stage";
import "@/styles/heromodel.css";

// The alternative hero (engine: src/lib/heromodel/stage.ts): the worked
// example's real block as an architect's model, going through ground, flood,
// heat, wind and fire with our own model results. Shown on the home page with
// ?hero=model and beside the time-lapse on /preview/hero; the time-lapse stays
// the default until Kyle picks.
//
// Same manners as the time-lapse: never autoplays for a reader who asked for
// reduced motion (they get a still per beat and can step through), stops off
// screen and in a hidden tab, and anyone can pause it (WCAG 2.2.2).

export function HeroModel() {
  const hostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HeroStage | null>(null);
  const [beat, setBeat] = useState(0);
  const [reading, setReading] = useState<Reading | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [reduced, setReduced] = useState(false);
  const wantPlay = useRef(true);
  const visible = useRef(true);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let stage: HeroStage | null = null;
    let cancelled = false;
    const cleanups: (() => void)[] = [];
    const scroll = () => {
      const r = host.getBoundingClientRect();
      return Math.max(0, Math.min(1, -r.top / Math.max(1, r.height)));
    };
    (async () => {
      try {
        const { HeroStage: Stage } = await import("@/lib/heromodel/stage");
        if (cancelled) return;
        stage = new Stage(host, { onBeat: setBeat, onReading: setReading, scroll });
        stageRef.current = stage;
        if (process.env.NODE_ENV !== "production") (window as unknown as { __hm?: HeroStage }).__hm = stage; // screenshots in dev
        await stage.ready;
        if (cancelled) return;
      } catch {
        setFailed(true);
        return;
      }
      const s = stage!;
      setReady(true);
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      const sync = () => {
        if (wantPlay.current && visible.current && document.visibilityState === "visible") s.start();
        else s.stop();
      };
      const applyMotion = () => {
        setReduced(mq.matches);
        if (mq.matches) {
          wantPlay.current = false;
          setPlaying(false);
          s.stop();
          s.setTime(BEATS[2].still, 90);
          setBeat(2);
        }
        sync();
      };
      applyMotion();
      mq.addEventListener("change", applyMotion);
      const io = new IntersectionObserver(([e]) => {
        visible.current = e.isIntersecting;
        sync();
      });
      io.observe(host);
      const ro = new ResizeObserver(() => {
        s.resize();
        if (!wantPlay.current) s.setTime(s.time);
      });
      ro.observe(host);
      // a still frame follows the page's scroll too
      const onScroll = () => {
        if (!wantPlay.current && visible.current) s.setTime(s.time);
      };
      window.addEventListener("scroll", onScroll, { passive: true });
      document.addEventListener("visibilitychange", sync);
      cleanups.push(() => {
        mq.removeEventListener("change", applyMotion);
        io.disconnect();
        ro.disconnect();
        window.removeEventListener("scroll", onScroll);
        document.removeEventListener("visibilitychange", sync);
      });
    })();
    return () => {
      cancelled = true;
      cleanups.forEach((f) => f());
      stage?.destroy();
      stageRef.current = null;
    };
  }, []);

  const toggle = () => {
    const s = stageRef.current;
    if (!s) return;
    const next = !playing;
    wantPlay.current = next;
    setPlaying(next);
    if (next && visible.current) s.start();
    else s.stop();
  };

  const jump = (i: number) => {
    const s = stageRef.current;
    if (!s) return;
    const b = BEATS[i];
    if (playing) s.setTime(b.t0 + 0.01);
    else s.setTime(b.still, 90);
    setBeat(i);
  };

  const id = BEATS[beat].id;
  return (
    <figure className="hm" aria-labelledby="hm-cap" data-beat={id} data-ready={ready || undefined}>
      <div className="hm-stage" ref={hostRef}>
        <div
          className="hm-a11y"
          role="img"
          aria-label="A 3D architect's model of one real block in South Philadelphia, 1,438 buildings at their measured heights. It shows, in turn, the bare ground in contours, the water from six design storms rising in the streets, how hot it feels outdoors through a July day, the wind of Hurricane Sandy streaming between the buildings, and the base of every wall lit where embers would catch. Then night falls and the windows light."
        />
        {!ready && <div className="hm-wait">{failed ? "This picture needs WebGL." : "Building the block…"}</div>}
        {reading && (
          <div className="hm-read" aria-live="off">
            <div className="hm-now">
              <span className="hm-dot" data-beat={id} />
              {BEATS[beat].label}
            </div>
            <div className="hm-line">{reading.line}</div>
            <div className="hm-sub">{reading.sub}</div>
            {reading.legend && (
              <div className="hm-leg" aria-hidden="true">
                {reading.legend.colours.map((c, k) => (
                  <span key={c + k}>
                    <i style={{ background: c }} />
                    {reading.legend!.labels[k]}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
        <button type="button" className="hm-play" onClick={toggle} aria-pressed={!playing} disabled={!ready}>
          {playing ? "Pause" : reduced ? "Play anyway" : "Play"}
        </button>
      </div>
      <div className="hm-chips" role="group" aria-label="Go to a moment in the animation">
        {BEATS.slice(1, -1).map((b, k) => (
          <button key={b.id} type="button" className="hm-chip" data-beat={b.id} aria-current={beat === k + 1 ? "step" : undefined} onClick={() => jump(k + 1)} disabled={!ready}>
            {b.label}
          </button>
        ))}
      </div>
      <figcaption id="hm-cap" className="hm-cap">
        Not an illustration: our models&apos; real results for one sample block. See it up close in the{" "}
        <a href="/example">worked example</a>.
      </figcaption>
    </figure>
  );
}
