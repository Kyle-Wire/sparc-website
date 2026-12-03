import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { REPORT_TERMS_VERSION } from "@/lib/payments";
import { parseLegal } from "./parse";

// Turns a legal text (the same text the long-form pages show) into a PDF the
// buyer can download and keep. Built on each request from the current text, so
// a price change in the catalog reaches the PDF too. Standard fonts only.

const PAGE = { w: 612, h: 792 }; // US Letter, points
const M = { x: 64, top: 70, bottom: 64 };
const INK = rgb(0.1, 0.08, 0.09);
const MUTED = rgb(0.38, 0.35, 0.33);

/** Standard PDF fonts cover WinAnsi only; swap the few characters outside it. */
function plain(s: string): string {
  return s
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/→/g, "->")
    .replace(/×/g, "x")
    .replace(/[^\x20-\x7E -ÿ]/g, "");
}

interface Run {
  text: string;
  bold: boolean;
  /** Joined to the word before with no space, e.g. a comma after bold text. */
  glue?: boolean;
}

/** Splits inline text into bold and plain words; links keep their text only. */
function runs(text: string, boldAll = false): Run[] {
  const out: Run[] = [];
  const noLinks = text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t: string, href: string) => (href.startsWith("mailto:") ? href.slice(7) : t));
  noLinks.split(/(\*\*[^*]+\*\*)/).forEach((part) => {
    const bold = boldAll || /^\*\*[^*]+\*\*$/.test(part);
    const body = plain(bold && !boldAll ? part.slice(2, -2) : part);
    const words = body.split(/\s+/).filter(Boolean);
    const glueFirst = out.length > 0 && body.length > 0 && !/^\s/.test(body);
    words.forEach((w, i) => out.push({ text: w, bold, glue: i === 0 && glueFirst }));
  });
  return out;
}

export async function legalPdf(title: string, text: string, updated: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`${title} - SPARC Labs`);
  doc.setAuthor("SPARC Labs LLC");
  const reg = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  let page: PDFPage = doc.addPage([PAGE.w, PAGE.h]);
  let y = PAGE.h - M.top;
  const width = PAGE.w - 2 * M.x;

  const room = (h: number) => {
    if (y - h < M.bottom) {
      page = doc.addPage([PAGE.w, PAGE.h]);
      y = PAGE.h - M.top;
    }
  };

  const para = (rs: Run[], size: number, indent = 0, gapAfter = 6, color = INK) => {
    const lh = size * 1.42;
    const maxW = width - indent;
    let line: Run[] = [];
    let lineW = 0;
    const flush = () => {
      room(lh);
      let x = M.x + indent;
      line.forEach((r, i) => {
        const f: PDFFont = r.bold ? bold : reg;
        if (i && !r.glue) x += reg.widthOfTextAtSize(" ", size);
        page.drawText(r.text, { x, y: y - size, size, font: f, color });
        x += f.widthOfTextAtSize(r.text, size);
      });
      y -= lh;
      line = [];
      lineW = 0;
    };
    for (const r of rs) {
      const f = r.bold ? bold : reg;
      const w = f.widthOfTextAtSize(r.text, size) + (line.length && !r.glue ? reg.widthOfTextAtSize(" ", size) : 0);
      if (line.length && lineW + w > maxW && !r.glue) flush();
      line.push(r);
      lineW += w;
    }
    if (line.length) flush();
    y -= gapAfter;
  };

  para(runs(title, true), 20, 0, 4);
  para(runs(`SPARC Labs LLC, Philadelphia, Pennsylvania. Last updated ${updated}. Version ${REPORT_TERMS_VERSION}.`), 9, 0, 14, MUTED);

  for (const b of parseLegal(text)) {
    if (b.kind === "h2") {
      room(40);
      y -= 8;
      para(runs(b.text!, true), 13, 0, 4);
    } else if (b.kind === "h3") {
      room(30);
      para(runs(b.text!, true), 11, 0, 3);
    } else if (b.kind === "ul") {
      for (const it of b.items!) {
        room(15);
        page.drawText("-", { x: M.x + 6, y: y - 10.5, size: 10.5, font: reg, color: INK });
        para(runs(it), 10.5, 18, 3);
      }
      y -= 4;
    } else {
      para(runs(b.text!), 10.5, 0, 7);
    }
  }

  const pages = doc.getPages();
  pages.forEach((p, i) => {
    const label = plain(`${title} - SPARC Labs LLC - page ${i + 1} of ${pages.length}`);
    p.drawText(label, { x: M.x, y: 36, size: 8, font: reg, color: MUTED });
  });
  return doc.save();
}
