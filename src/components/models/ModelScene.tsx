"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ModelScene as Engine, type SceneSlug } from "@/lib/model-scenes/engine";

// The live overview scene for one model (engine: src/lib/model-scenes/engine.ts).
// On the grove cards it shows a still and plays only while the card is hovered
// or focused, so seven scenes never run at once. On a model's own page it plays
// while on screen, with a pause button (WCAG 2.2.2, motion over five seconds).
// A reader who asked for reduced motion always gets the still.

const RM = "(prefers-reduced-motion: reduce)";
const subscribeRM = (cb: () => void) => {
  const mq = window.matchMedia(RM);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

export function ModelScene({ slug, label, mode, quiet = false }: { slug: SceneSlug; label: string; mode: "hover" | "auto"; quiet?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine | null>(null);
  const [playing, setPlaying] = useState(false);
  const reduced = useSyncExternalStore(subscribeRM, () => window.matchMedia(RM).matches, () => false);
  const userPaused = useRef(false);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let e: Engine;
    try {
      e = new Engine(canvas, slug, { quiet });
    } catch {
      return; // no canvas: the label still says what it shows
    }
    engine.current = e;
    const mq = window.matchMedia(RM);
    const ro = new ResizeObserver(() => e.resize());
    ro.observe(canvas);

    const go = () => {
      if (mq.matches || userPaused.current) return;
      e.play();
      setPlaying(true);
    };
    const stop = () => {
      e.pause();
      setPlaying(false);
    };
    const cleanups: (() => void)[] = [];

    if (mode === "hover") {
      const host = (canvas.closest("a") as HTMLElement | null) ?? canvas;
      const leave = () => {
        stop();
        e.still();
      };
      host.addEventListener("pointerenter", go);
      host.addEventListener("pointerleave", leave);
      host.addEventListener("focusin", go);
      host.addEventListener("focusout", leave);
      cleanups.push(() => {
        host.removeEventListener("pointerenter", go);
        host.removeEventListener("pointerleave", leave);
        host.removeEventListener("focusin", go);
        host.removeEventListener("focusout", leave);
      });
    } else {
      let onScreen = false;
      const io = new IntersectionObserver(([en]) => {
        onScreen = en.isIntersecting;
        if (onScreen && !document.hidden) go();
        else stop();
      });
      io.observe(canvas);
      const vis = () => (document.hidden || !onScreen ? stop() : go());
      document.addEventListener("visibilitychange", vis);
      cleanups.push(() => {
        io.disconnect();
        document.removeEventListener("visibilitychange", vis);
      });
    }
    return () => {
      cleanups.forEach((c) => c());
      ro.disconnect();
      e.destroy();
      engine.current = null;
    };
  }, [slug, mode, quiet]);

  const toggle = () => {
    const e = engine.current;
    if (!e) return;
    if (playing) {
      userPaused.current = true;
      e.pause();
      setPlaying(false);
    } else {
      userPaused.current = false;
      e.play();
      setPlaying(true);
    }
  };

  return (
    <div className={`model-scene${slug === "bristlecone" ? " model-scene-dark" : ""}`}>
      <canvas ref={ref} role="img" aria-label={label} className="model-art model-scene-canvas" />
      {mode === "auto" && !reduced && (
        <button type="button" className="model-scene-btn" onClick={toggle} aria-pressed={!playing}>
          {playing ? "Pause" : "Play"}
        </button>
      )}
    </div>
  );
}
