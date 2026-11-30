import type { Metadata } from "next";
import { withPage } from "@/lib/seo";
import { Nav, Footer } from "@/components/shell/Shell";

export const metadata: Metadata = withPage("/acorn", {
  title: "Acorn, the home sensor",
  description: "Acorn is SPARC Labs' small home sensor, for your own yard. Coming soon.",
});

// The sensor's page. Kyle, 30 Nov 2026: take off the animation, "because I'm
// not actually going to design it to look like an acorn ... a bristlecone
// designed page where it's the darker page and it literally just says coming
// soon. And maybe there's an illustrated acorn just lightly in the background,
// and that's it." So: the Bristlecone page's dark palette, the words "Coming
// soon", and a faint line drawing of an acorn (the name, not the product's
// shape). The 3D exploded viewer (AcornViewer) is gone. The sensor stays a
// separate future product and never takes the Field Kit name (CHI D65); no
// price and no date (Kyle, 23 Nov 2026: home sensors parked).

/** A faint line drawing of an acorn: a scaled cap and a nut with a few grain lines. */
function AcornDrawing() {
  const scales: string[] = [];
  for (let r = 0; r < 7; r++) {
    const y = 74 + r * 16;
    const off = r % 2 ? 13 : 0;
    for (let x = 52 + off; x < 352; x += 26) scales.push(`M${x - 13},${y} q13,15 26,0`);
  }
  return (
    <svg className="acorn-drawing" viewBox="0 0 400 480" aria-hidden focusable="false">
      <defs>
        <clipPath id="acorn-cap">
          <path d="M66,170 C66,96 128,52 200,52 C272,52 334,96 334,170 C300,184 100,184 66,170 Z" />
        </clipPath>
      </defs>
      <path d="M198,54 C196,34 200,16 214,4" />
      <path d="M90,176 C90,300 148,408 200,446 C252,408 310,300 310,176" />
      <path d="M200,446 L201,462" />
      <path d="M118,200 C122,284 152,356 186,404" className="acorn-thin" />
      <path d="M150,190 C154,270 172,334 196,382" className="acorn-thin" />
      <path d="M276,204 C270,268 252,324 230,366" className="acorn-thin" />
      <path d="M66,170 C66,96 128,52 200,52 C272,52 334,96 334,170 C300,184 100,184 66,170 Z" />
      <g clipPath="url(#acorn-cap)" className="acorn-thin">
        {scales.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </svg>
  );
}

export default function AcornPage() {
  return (
    <>
      <Nav />
      <main id="main" className="acorn-page">
        <AcornDrawing />
        <div className="acorn-words">
          <p className="acorn-name">Acorn · the home sensor</p>
          <h1>Coming soon.</h1>
        </div>
      </main>
      <Footer />
    </>
  );
}
