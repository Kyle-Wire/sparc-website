import { test } from "node:test";
import assert from "node:assert/strict";
import { AGREE_STATEMENT, REPORT, REPORT_TERMS_VERSION, formatPrice } from "../../payments/catalog";
import { agreementText } from "./agreement";
import { FIELD_STATION_MONTH, FIELD_STATION_YEAR, legalContext } from "./context";
import { parseLegal } from "./parse";
import { refundsText } from "./refunds";
import { termsText } from "./terms";
import { keyPoints } from "./keypoints";
import { LEGAL_DOCS } from "./docs";
import { legalPdf } from "./pdf";

const offEnv = {};
const onEnv = { RUSH_ENABLED: "true", STRIPE_PRICE_RUSH: "price_x", STRIPE_PRICE_LOT_LARGE: "p1", STRIPE_PRICE_LOT_ESTATE: "p2" };
const docs = (env: Record<string, string>) => {
  const c = legalContext(env);
  return { terms: termsText(c), agreement: agreementText(c), refunds: refundsText(c) };
};
// Link text and targets removed, so "[" left over can only be an unfilled blank.
const bare = (s: string) => s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, "$1");

for (const env of [offEnv, onEnv]) {
  for (const [name, text] of Object.entries(docs(env))) {
    test(`${name}: no drafting blanks, attorney notes or internal steps`, () => {
      assert.doesNotMatch(bare(text), /\[|\]/, "an unfilled [blank]");
      assert.doesNotMatch(text, /attorney|Option for the|Internal steps|draft v0|\.md\b/i);
      assert.doesNotMatch(text, /\bmodelled\b|\blicence/i, "US spelling");
      assert.doesNotMatch(text, /FieldKit|Climate Home Inspection/);
    });
    test(`${name}: every price is the catalog price, never an old one`, () => {
      for (const m of text.matchAll(/\$\d+(?:,\d{3})*/g)) {
        const ok = [formatPrice(REPORT.priceCents), FIELD_STATION_MONTH, FIELD_STATION_YEAR, "$1,500", "$99", "$100", "$300"].includes(m[0]);
        assert.ok(ok, `unexpected figure ${m[0]}`);
      }
    });
    test(`${name}: every link goes to a page that exists, and every #anchor to a heading`, () => {
      const all = docs(env);
      const ids: Record<string, Set<string>> = {
        "/terms/full": new Set(parseLegal(all.terms).flatMap((b) => (b.id ? [b.id] : []))),
        "/terms/report": new Set(parseLegal(all.agreement).flatMap((b) => (b.id ? [b.id] : []))),
        "/refunds": new Set(parseLegal(all.refunds).flatMap((b) => (b.id ? [b.id] : []))),
      };
      const pages = new Set([...Object.keys(ids), "/terms", "/privacy", "/data", "/field-station"]);
      for (const m of text.matchAll(/\]\(([^)\s]+)\)/g)) {
        const href = m[1];
        if (href.startsWith("mailto:")) continue;
        const [path, hash] = href.split("#");
        assert.ok(pages.has(path), `link to ${path}`);
        if (hash) assert.ok(ids[path]?.has(hash), `anchor ${href}`);
      }
    });
  }
}

test("headings have unique ids, and the terms keep #reports for old links", () => {
  for (const text of Object.values(docs(offEnv))) {
    const ids = parseLegal(text).flatMap((b) => (b.id ? [b.id] : []));
    assert.equal(new Set(ids).size, ids.length);
  }
  assert.ok(parseLegal(docs(offEnv).terms).some((b) => b.id === "reports"));
});

test("rush and lot fees appear only when they are switched on", () => {
  assert.doesNotMatch(docs(offEnv).agreement, /rush|acres/i);
  const on = docs(onEnv).agreement;
  assert.match(on, /rush/);
  assert.match(on, /acres/);
});

test("the tick box sentence is the one the agreement quotes, and names screening", () => {
  assert.ok(docs(offEnv).agreement.includes(AGREE_STATEMENT));
  assert.match(AGREE_STATEMENT, /environmental screening report/);
  assert.match(AGREE_STATEMENT, /not a home inspection, engineering, geology, surveying or a design/);
  assert.match(AGREE_STATEMENT, /read the Report Purchase Agreement and the Terms of Service/);
  assert.equal(REPORT_TERMS_VERSION, "2026-12-09-draft");
});

test("no physical box anywhere in the legal text (Kyle, 3 December 2026)", () => {
  for (const text of Object.values(docs(onEnv))) assert.doesNotMatch(text.replace(/tick(?:ing)? (?:the |a separate )?box/gi, ""), /\bbox\b|\bdrive\b|shipped|ships/i);
});

test("every key point links to a heading in the long form it summarizes", () => {
  const all = docs(offEnv);
  const ids: Record<string, Set<string>> = {
    "/terms/full": new Set(parseLegal(all.terms).flatMap((b) => (b.id ? [b.id] : []))),
    "/terms/report": new Set(parseLegal(all.agreement).flatMap((b) => (b.id ? [b.id] : []))),
    "/refunds": new Set(parseLegal(all.refunds).flatMap((b) => (b.id ? [b.id] : []))),
    "/privacy": new Set(),
  };
  const kp = keyPoints(legalContext(offEnv));
  assert.ok(kp.length >= 8);
  for (const k of kp) {
    const [path, hash] = k.more.href.split("#");
    assert.ok(path in ids, k.more.href);
    if (hash) assert.ok(ids[path].has(hash), k.more.href);
  }
  assert.ok(kp.some((k) => k.points.some((p) => p.includes(formatPrice(REPORT.priceCents)))));
});

test("each long form builds as a PDF", async () => {
  for (const d of LEGAL_DOCS) {
    const bytes = await legalPdf(d.title, d.text(legalContext(onEnv)), "3 December 2026");
    assert.equal(Buffer.from(bytes.slice(0, 5)).toString(), "%PDF-");
    assert.ok(bytes.length > 3000);
  }
});
