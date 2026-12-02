"use client";

import { useEffect, useRef, useState } from "react";
import type { ToyTown } from "@/lib/toytown/engine";
import { BEATS } from "@/lib/toytown/engine";
import "@/styles/heromodel.css";

// The alternative hero (engine: src/lib/toytown/engine.ts): a made-up toy town
// in the What If playground's architect's-model look, living through every
// hazard we model and folding into the SPARC Labs cube. An illustration, like
// the time-lapse, and said under it. Shown on the home page with ?hero=model
// and beside the time-lapse on /preview/hero; the time-lapse stays the default
// until Kyle picks.
//
// Same manners as the time-lapse: never autoplays for a reader who asked for
// reduced motion (they get a still per beat and can step through), stops off
// screen and in a hidden tab, and anyone can pause it (WCAG 2.2.2).

export function HeroModel() {
  const hostRef = useRef<HTMLDivElement>(null);
  const townRef = useRef<ToyTown | null>(null);
  const [beat, setBeat] = useState(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [reduced, setReduced] = useState(false);
  const wantPlay = useRef(true);
  const visible = useRef(true);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let town: ToyTown | null = null;
    let cancelled = false;
    const cleanups: (() => void)[] = [];
    const scroll = () => {
      const r = host.getBoundingClientRect();
      return Math.max(0, Math.min(1, -r.top / Math.max(1, r.height)));
    };
    (async () => {
      try {
        const { ToyTown: Town } = await import("@/lib/toytown/engine");
        if (cancelled) return;
        town = new Town(host, { onBeat: setBeat, scroll });
        townRef.current = town;
        if (process.env.NODE_ENV !== "production") (window as unknown as { __town?: ToyTown }).__town = town; // recordings in dev
        await town.ready;
        if (cancelled) return;
      } catch {
        setFailed(true);
        return;
      }
      const s = town!;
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
          s.setTime(BEATS[1].still, 60);
          setBeat(1);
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
      town?.destroy();
      townRef.current = null;
    };
  }, []);

  const toggle = () => {
    const s = townRef.current;
    if (!s) return;
    const next = !playing;
    wantPlay.current = next;
    setPlaying(next);
    if (next && visible.current) s.start();
    else s.stop();
  };

  const jump = (i: number) => {
    const s = townRef.current;
    if (!s) return;
    const b = BEATS[i];
    if (playing) s.setTime(b.t0 + 0.01);
    else s.setTime(b.still, 60);
    setBeat(i);
  };

  const b = BEATS[beat];
  return (
    <figure className="hm" aria-labelledby="hm-cap" data-beat={b.id} data-ready={ready || undefined}>
      <div className="hm-stage" ref={hostRef}>
        <div
          className="hm-a11y"
          role="img"
          aria-label="A toy-like architect's model of a made-up town on a floating block, with white gable houses, round trees, a creek and a forest on a hill. Houses pop up for the day. Then a cloudburst floods the creek into the street, a heat wave bakes the pavement, a wind storm bends the trees, the ground shakes and a sinkhole opens in the square, a wildfire burns through the forest, and snow covers every roof. At night the windows light and the whole block folds into the SPARC Labs cube."
        />
        {!ready && <div className="hm-wait">{failed ? "This picture needs WebGL." : "Building the town…"}</div>}
        {ready && (
          <div className="hm-read" aria-hidden="true">
            <div className="hm-now">
              <span className="hm-dot" data-beat={b.id} />
              {b.label}
            </div>
            <div className="hm-sub">{b.sub}</div>
          </div>
        )}
        <button type="button" className="hm-play" onClick={toggle} aria-pressed={!playing} disabled={!ready}>
          {playing ? "Pause" : reduced ? "Play anyway" : "Play"}
        </button>
      </div>
      <div className="hm-chips" role="group" aria-label="Go to a moment in the animation">
        {BEATS.slice(1, -1).map((x, k) => (
          <button key={x.id} type="button" className="hm-chip" data-beat={x.id} aria-current={beat === k + 1 ? "step" : undefined} onClick={() => jump(k + 1)} disabled={!ready}>
            {x.label}
          </button>
        ))}
      </div>
      <figcaption id="hm-cap" className="hm-cap">
        An illustration of what we model, not a model result. The real thing is a <a href="/example">worked example of one block</a>.
      </figcaption>
    </figure>
  );
}
