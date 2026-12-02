import type { Metadata } from "next";
import Link from "next/link";
import { HeroTimelapse } from "@/components/marketing/HeroTimelapse";
import { HeroModelLazy } from "./lazy";
import "@/styles/heromodel.css";

// The two home page heroes side by side, for Kyle to pick (2 Dec 2026). Not
// linked from anywhere and not indexed. The landing page shows the same
// alternative in place with /?hero=model.

export const metadata: Metadata = {
  title: "Hero preview",
  robots: { index: false, follow: false },
};

export default function HeroPreview() {
  return (
    <main id="main" className="hero-preview">
      <section className="hiw-hero">
        <div className="wrap">
          <h1 style={{ marginBottom: 6 }}>Two heroes, side by side</h1>
          <p className="lead" style={{ marginTop: 0 }}>
            Left is the home page today. Right is the alternative: the same idea, a made-up town living through every hazard, built as a toy architect&apos;s model in the What If look.
            See it in place on the <Link href="/?hero=model">home page</Link>.
          </p>
          <div className="hero-preview-grid">
            <div>
              <p className="hero-preview-tag">A · Today: the time-lapse</p>
              <HeroTimelapse />
            </div>
            <div>
              <p className="hero-preview-tag">B · New: the toy town</p>
              <HeroModelLazy />
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
