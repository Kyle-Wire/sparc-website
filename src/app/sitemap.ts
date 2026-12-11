import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/brand";
import { MODEL_PAGES } from "@/lib/model-pages";
import { AUDIENCES } from "@/lib/audiences";

// The public pages a search engine may list. Keep this to pages that are
// indexable (no robots noindex) and true today; robots.ts keeps the rest out.
const PAGES: { path: string; priority: number; changeFrequency: "weekly" | "monthly" | "yearly" }[] = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/how-it-works", priority: 0.7, changeFrequency: "monthly" },
  { path: "/principles", priority: 0.5, changeFrequency: "monthly" },
  { path: "/map", priority: 0.9, changeFrequency: "weekly" },
  { path: "/field-station", priority: 0.7, changeFrequency: "monthly" },
  { path: "/es/field-station", priority: 0.5, changeFrequency: "monthly" },
  { path: "/acorn", priority: 0.4, changeFrequency: "monthly" },
  { path: "/report/sample", priority: 0.8, changeFrequency: "weekly" },
  { path: "/es", priority: 0.8, changeFrequency: "weekly" },
  { path: "/es/muestra", priority: 0.7, changeFrequency: "weekly" },
  { path: "/check", priority: 0.8, changeFrequency: "monthly" },
  { path: "/example", priority: 0.8, changeFrequency: "monthly" },
  { path: "/what-if", priority: 0.7, changeFrequency: "monthly" },
  { path: "/models", priority: 0.7, changeFrequency: "monthly" },
  ...MODEL_PAGES.map((m) => ({ path: `/models/${m.slug}`, priority: 0.6, changeFrequency: "monthly" as const })),
  { path: "/how-we-test", priority: 0.3, changeFrequency: "monthly" },
  { path: "/pricing", priority: 0.7, changeFrequency: "monthly" },
  { path: "/faq", priority: 0.7, changeFrequency: "monthly" },
  { path: "/next-steps", priority: 0.5, changeFrequency: "monthly" },
  { path: "/data", priority: 0.5, changeFrequency: "monthly" },
  { path: "/glossary", priority: 0.5, changeFrequency: "monthly" },
  { path: "/partners", priority: 0.5, changeFrequency: "monthly" },
  { path: "/for", priority: 0.6, changeFrequency: "monthly" },
  ...AUDIENCES.map((a) => ({ path: `/for/${a.slug}`, priority: 0.6, changeFrequency: "monthly" as const })),
  { path: "/free-scores", priority: 0.6, changeFrequency: "monthly" },
  { path: "/about", priority: 0.5, changeFrequency: "monthly" },
  { path: "/contact", priority: 0.4, changeFrequency: "yearly" },
  { path: "/privacy", priority: 0.3, changeFrequency: "monthly" },
  { path: "/terms", priority: 0.3, changeFrequency: "monthly" },
  { path: "/terms/full", priority: 0.3, changeFrequency: "monthly" },
  { path: "/terms/report", priority: 0.3, changeFrequency: "monthly" },
  { path: "/refunds", priority: 0.3, changeFrequency: "monthly" },
  { path: "/data-use", priority: 0.3, changeFrequency: "monthly" },
];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((p) => ({ url: `${SITE_URL}${p.path === "/" ? "" : p.path}`, changeFrequency: p.changeFrequency, priority: p.priority }));
}
