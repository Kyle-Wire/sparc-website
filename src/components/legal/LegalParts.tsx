import Link from "next/link";
import type { Route } from "next";
import { LEGAL_DOCS, pdfHref, type KeyPoint, type LegalDocInfo } from "@/lib/copy/legal";

/** The three long-form documents, each to read online or download as a PDF. */
export function LegalDownloads({ current }: { current?: LegalDocInfo["slug"] }) {
  return (
    <div className="legal-docs">
      {LEGAL_DOCS.filter((d) => d.slug !== current).map((d) => (
        <div key={d.slug} className="legal-docs__card">
          <h3>{d.title}</h3>
          <p>{d.blurb}</p>
          <div className="legal-docs__actions">
            <Link className="btn btn-sm" href={d.page}>Read it</Link>
            <a className="btn btn-sm" href={pdfHref(d)} download>Download PDF</a>
          </div>
        </div>
      ))}
    </div>
  );
}

export function KeyPoints({ points }: { points: KeyPoint[] }) {
  return (
    <div className="legal-points">
      {points.map((k) => (
        <section key={k.id} id={k.id} className="legal-point" aria-labelledby={`${k.id}-h`}>
          <h3 id={`${k.id}-h`}>{k.title}</h3>
          <ul>
            {k.points.map((p) => <li key={p}>{p}</li>)}
          </ul>
          <span className="legal-point__more">
            Full text: <Link href={k.more.href as Route}>{k.more.label}</Link>
          </span>
        </section>
      ))}
    </div>
  );
}

/** Top of a long-form page: back to the key points, and the PDF. */
export function LongFormBar({ doc }: { doc: LegalDocInfo }) {
  return (
    <div className="legal-bar">
      <span>
        The full text. In a hurry? <Link href="/terms">The key points</Link> fit on one page.
      </span>
      <a className="btn btn-sm" href={pdfHref(doc)} download>Download PDF</a>
    </div>
  );
}
