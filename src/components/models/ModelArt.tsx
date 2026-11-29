/**
 * The overview graphic on each model page (Kyle, 25 Nov 2026: "some cool
 * graphics for each model that are kind of just like an overview of each
 * model, but in a fun way").
 *
 * Each one is an illustration, not a result: no numbers, no map of a real
 * place, and a caption under it says so. Every label is in words, so the
 * picture reads with no background (Kyle, 23 Nov 2026: charts readable by
 * anyone). Motion is CSS only and stops for prefers-reduced-motion
 * (src/styles/models.css). No circular map crops anywhere (Kyle, 23 Nov 2026).
 */
import * as React from "react";
import type { ModelSlug } from "@/lib/model-pages";

import { ModelScene } from "./ModelScene";

/* ---------------- the model scenes ----------------
 * Each model shows a small live scene (src/lib/model-scenes/engine.ts), drawn
 * from the same kind of physics the model uses on one made-up block of row
 * houses. Kyle (29 Nov 2026) will replace these with his own pictures.
 *
 * TO USE YOUR OWN PICTURE for a model: put it in public/models/ and add a line
 * to MODEL_IMAGES below, e.g.
 *   flood: { src: "/models/flood-new.jpg", w: 1600, h: 560 },
 * A model with a line shows the picture; a model without one shows its scene.
 * Any size works: it fills the frame's width and keeps its own shape.
 * (Kyle's 25 Nov drawings stay in public/models/<slug>.jpg if he wants one back.) */
const MODEL_IMAGES: Partial<Record<ModelSlug, { src: string; w: number; h: number }>> = {};

/* What each scene shows, in words, for screen readers and for any picture that replaces it. */
const MODEL_ALT: Record<ModelSlug, string> = {
  flood: "Illustration: rain falls on a sloping block of row houses; streaks of runoff flow downhill and water pools, deepest in the low corner.",
  heat: "Illustration: a block of row houses through a day and a night. By day paving and roofs warm while tree shade stays cooler and shadows swing with the sun; at night the dense blocks hold their heat.",
  ground: "Illustration: a radar pass from orbit sweeps across a block and paints bands of colour where the ground moves; the bands crowd together over a patch that is sinking faster.",
  wind: "Illustration: wind blows from the west through a block of row houses; it speeds up down the open streets and goes calm in the sheltered yards behind the buildings.",
  wildfire: "Illustration: a fire front burns east through a forest toward a row of houses; embers blow ahead of it and start small fires in the yards.",
  hurricane: "Illustration: a hurricane seen from above, its cloud spinning around a clear eye, moves along its track toward the coast.",
  bristlecone: "Illustration: the growth rings of an ancient bristlecone pine, laid down one by one with a fire scar, then read one at a time by a sweeping line.",
};

export function ModelArt({ slug, mode = "hover" }: { slug: ModelSlug; mode?: "hover" | "auto" }) {
  const img = MODEL_IMAGES[slug];
  if (img) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={img.src} width={img.w} height={img.h} alt={MODEL_ALT[slug]} className="model-art model-art-img" loading="lazy" decoding="async" />;
  }
  return <ModelScene slug={slug} label={MODEL_ALT[slug]} mode={mode} />;
}

/* ---------------- Storm Ahead: the five stages ---------------- */
export const STORM_STAGES = [
  { t: "Quiet", b: "Nothing threatening. We keep watching the official forecasts." },
  { t: "Watching", b: "A forecast puts your area in a storm's possible path. Your house's pre-run storms are ready." },
  { t: "Preparing", b: "The odds climb. We run the models for your block on the storm as forecast: lighter, middle and heavier." },
  { t: "Storm here", b: "What the models showed, beside the official word. Follow your local officials." },
  { t: "After", b: "We run the rain that actually fell and compare. Your photos make the models better." },
];

export function StormAheadArt() {
  return (
    <svg viewBox="0 0 960 300" role="img" aria-label="Illustration: a storm moves from the left toward a house on the right, passing five stages: quiet, watching, preparing, storm here, and after." className="model-art ma-storm">
      <title>Storm Ahead: a storm approaches a house through five stages</title>
      <rect width={960} height={300} fill="#e9edf3" />
      <path d="M0 230 L960 230 L960 300 L0 300 Z" fill="#c9bfa6" />
      <g className="ma-sa-storm">
        <ellipse cx={0} cy={0} rx={60} ry={24} fill="#5c6670" />
        <ellipse cx={40} cy={-10} rx={46} ry={20} fill="#4a535c" />
        {Array.from({ length: 7 }, (_, i) => (
          <line key={i} className="ma-sa-rain" x1={-40 + i * 14} y1={22} x2={-46 + i * 14} y2={44} stroke="#0b6a88" strokeWidth={2.5} strokeLinecap="round" />
        ))}
        <path d="M18 18 L6 46 L20 46 L10 72" stroke="#f2a516" strokeWidth={3.5} fill="none" strokeLinejoin="round" className="ma-sa-bolt" />
      </g>
      <g transform="translate(880 230) scale(1.6)">
        <rect x={-18} y={-26} width={36} height={26} fill="#f3efe6" stroke="#2a2a2a" strokeWidth={1.2} />
        <path d="M-22 -26 L0 -44 L22 -26 Z" fill="#3b3b3a" />
        <rect x={-5} y={-14} width={10} height={14} fill="#6b5a44" />
      </g>
      {STORM_STAGES.map((s, i) => (
        <g key={s.t} transform={`translate(${90 + i * 170} 262)`} className="ma-sa-stage" style={{ animationDelay: `${i * 1.6}s` }}>
          <rect x={-70} y={-18} width={140} height={34} rx={17} className="ma-sa-chip" />
          <text x={0} y={5} textAnchor="middle" className="ma-label ma-sa-chip-text">{s.t}</text>
        </g>
      ))}
      <path d="M20 200 L 820 200" stroke="#5c5c5b" strokeWidth={1.5} strokeDasharray="3 8" />
      <text x={20} y={30} className="ma-label">Official forecasts, read every ten minutes</text>
      <text x={940} y={30} textAnchor="end" className="ma-label">Your house&apos;s own models</text>
    </svg>
  );
}
