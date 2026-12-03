import Link from "next/link";
import type { Route } from "next";
import type { ReactNode } from "react";
import { parseLegal } from "@/lib/copy/legal/parse";

// Renders the legal pages (/terms, /terms/report, /refunds) from the plain
// text in src/lib/copy/legal/. The text is a small subset of Markdown, kept to
// what a contract needs and nothing a reader could inject (the text is ours, in
// the repo, but it is rendered as React elements, never as raw HTML):
//
//   ## Heading {#id}     a section heading; the id is the anchor
//   ### Heading          a sub-heading
//   - item               a bullet (consecutive lines make one list)
//   **bold**, [text](/path or https://... or mailto:...)
//   a blank line         ends a paragraph or a list

const h2 = { fontSize: 24, fontWeight: 700, color: "var(--ink)", margin: "14px 0 0", scrollMarginTop: 90 } as const;
const h3 = { fontSize: 18, fontWeight: 700, color: "var(--ink)", margin: "6px 0 0" } as const;

function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1] !== undefined) {
      out.push(<strong key={`${key}-b${i++}`}>{inline(m[1], `${key}-${i}`)}</strong>);
    } else {
      const href = m[3];
      const label = inline(m[2], `${key}-${i}`);
      out.push(
        href.startsWith("/") || href.startsWith("#") ? (
          <Link key={`${key}-a${i++}`} href={href as Route}>{label}</Link>
        ) : (
          <a key={`${key}-a${i++}`} href={href}>{label}</a>
        ),
      );
    }
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function LegalDoc({ text, updated }: { text: string; updated: string }) {
  const blocks = parseLegal(text);
  const contents = blocks.filter((b) => b.kind === "h2");
  return (
    <article className="legal-doc" style={{ maxWidth: 760, margin: "0 auto", display: "grid", gap: 14, color: "var(--ink-2)", fontSize: 15, lineHeight: 1.7 }}>
      <p style={{ fontSize: 13, color: "var(--muted)", margin: 0 }}>Last updated {updated}.</p>
      {contents.length > 3 ? (
        <nav aria-label="Contents" className="legal-toc" style={{ fontSize: 14, lineHeight: 1.8 }}>
          {contents.map((b, i) => (
            <span key={b.id}>
              {i ? " · " : null}
              <a href={`#${b.id}`}>{b.text}</a>
            </span>
          ))}
        </nav>
      ) : null}
      {blocks.map((b, i) => {
        const k = `b${i}`;
        if (b.kind === "h2") return <h2 key={k} id={b.id} style={h2}>{inline(b.text!, k)}</h2>;
        if (b.kind === "h3") return <h3 key={k} id={b.id} style={h3}>{inline(b.text!, k)}</h3>;
        if (b.kind === "ul")
          return (
            <ul key={k} style={{ margin: 0, paddingLeft: 22, display: "grid", gap: 6 }}>
              {b.items!.map((it, j) => <li key={`${k}-${j}`}>{inline(it, `${k}-${j}`)}</li>)}
            </ul>
          );
        return <p key={k} style={{ margin: 0 }}>{inline(b.text!, k)}</p>;
      })}
    </article>
  );
}
