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
  ground: "Illustration: a radar pass from orbit sweeps across a block and paints bands of color where the ground moves; the bands crowd together over a patch that is sinking faster.",
  wind: "Illustration: wind blows from the west through a block of row houses; it speeds up down the open streets and goes calm in the sheltered yards behind the buildings.",
  wildfire: "Illustration: a fire front burns east through a forest toward a row of houses; embers blow ahead of it and start small fires in the yards.",
  hurricane: "Illustration: a weather-radar view of a hurricane coming ashore. Spiral rain bands, coloured from light rain to the heaviest, wind into a ring of heavy rain around a clear eye, as the storm moves along its track and comes ashore.",
  bristlecone: "Illustration: a grid of numbers, a model's misses, rains in square by square. Physics formulas are tried on them one at a time; every number a formula explains drops out to a black square, until only a few glowing surprises are left.",
};

export function ModelArt({ slug, mode = "hover", quiet = false }: { slug: ModelSlug; mode?: "hover" | "auto"; quiet?: boolean }) {
  const img = MODEL_IMAGES[slug];
  if (img) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={img.src} width={img.w} height={img.h} alt={MODEL_ALT[slug]} className="model-art model-art-img" loading="lazy" decoding="async" />;
  }
  return <ModelScene slug={slug} label={MODEL_ALT[slug]} mode={mode} quiet={quiet} />;
}

/* ---------------- Field Station: the five stages ---------------- */
export const STORM_STAGES = [
  { t: "Quiet", b: "Nothing threatening. We keep watching the official forecasts." },
  { t: "Watching", b: "A forecast puts your area in a storm's possible path. Your house's pre-run storms are ready." },
  { t: "Preparing", b: "The odds climb. We run the models for your block on the storm as forecast: lighter, middle and heavier." },
  { t: "Storm here", b: "What the models showed, beside the official word. Follow your local officials." },
  { t: "After", b: "We run the rain that actually fell and compare. Your photos make the models better." },
];

