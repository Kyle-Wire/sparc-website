// The small Markdown subset the legal pages use; see src/components/legal/LegalDoc.tsx.

export function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export interface Block {
  kind: "h2" | "h3" | "p" | "ul";
  id?: string;
  text?: string;
  items?: string[];
}

/** Splits the text into headings, paragraphs and lists. */
export function parseLegal(src: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  let list: string[] | null = null;
  const flush = () => {
    if (para.length) blocks.push({ kind: "p", text: para.join(" ") });
    if (list) blocks.push({ kind: "ul", items: list });
    para = [];
    list = null;
  };
  for (const raw of src.split("\n")) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const h = /^(#{2,3})\s+(.*?)(?:\s+\{#([a-z0-9-]+)\})?$/.exec(line);
    if (h) {
      flush();
      blocks.push({ kind: h[1] === "##" ? "h2" : "h3", text: h[2], id: h[3] ?? slug(h[2]) });
      continue;
    }
    if (line.startsWith("- ")) {
      if (para.length) {
        blocks.push({ kind: "p", text: para.join(" ") });
        para = [];
      }
      (list ??= []).push(line.slice(2));
      continue;
    }
    if (list) {
      // A line under a bullet that is not itself a bullet continues it.
      list[list.length - 1] += " " + line;
      continue;
    }
    para.push(line);
  }
  flush();
  return blocks;
}

