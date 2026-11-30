import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AUDIENCES, SCORE_ROWS, audience } from "./audiences";
import { PORTFOLIO, REPORT, portfolioEnabled } from "./payments/catalog";

// The audience pages sell the same report to new groups. These checks keep
// their words inside the voice rules (docs/copy/VOICE.md) and the legal
// research (project files legal/research2): no claim words, no discount or
// referral promise, and the contractor page never offers to recommend anyone.

const BANNED = /\b(accurate|accuracy|validated|verified|predicts?|prediction|risk score|guarantee[sd]?|discount|referral fee|commission)\b/i;

function claims(): string[] {
  const out: string[] = [];
  for (const a of AUDIENCES) {
    out.push(a.title, a.lead, a.description, a.momentsTitle, a.getsTitle);
    for (const c of [...a.moments, ...a.gets]) out.push(c.t, c.b);
    for (const f of a.faq) out.push(f.a, f.aPortfolio ?? "");
  }
  for (const r of SCORE_ROWS) out.push(r.ours);
  return out;
}

test("slugs are unique and resolve", () => {
  const slugs = AUDIENCES.map((a) => a.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const s of slugs) assert.equal(audience(s)?.slug, s);
  assert.equal(audience("nobody"), undefined);
});

test("claims avoid the banned words", () => {
  for (const line of claims()) assert.doesNotMatch(line, BANNED, line);
});

test("no page promises the house is safe or will flood", () => {
  for (const line of claims()) {
    assert.doesNotMatch(line, /\b(is|are|stay|stays) safe\b/i, line);
    assert.doesNotMatch(line, /\bwill flood\b/i, line);
  }
});

test("every page says what we never do, and the contractor page refuses referrals", () => {
  for (const a of AUDIENCES) assert.ok(a.never.length >= 3, a.slug);
  const c = audience("contractors")!;
  assert.ok(c.never.some((n) => /recommend/i.test(n) && /leads/i.test(n)));
  assert.ok(c.never.some((n) => /design/i.test(n)));
});

test("llms.txt carries the limit and the agent rules", () => {
  const t = readFileSync(new URL("../../public/llms.txt", import.meta.url), "utf8");
  assert.match(t, /not a home inspection/);
  assert.match(t, /never order or pay/);
  assert.match(t, /Nobody visits the house/);
});

test("several homes at once is one public table, off unless switched on in open sale", () => {
  assert.ok(PORTFOLIO.priceCents < REPORT.priceCents);
  assert.equal(portfolioEnabled({}), false);
  assert.equal(portfolioEnabled({ PORTFOLIO_ENABLED: "true", STRIPE_PRICE_PORTFOLIO: "price_x" }), false); // checkout off
  assert.equal(
    portfolioEnabled({ PORTFOLIO_ENABLED: "true", STRIPE_PRICE_PORTFOLIO: "price_x", CHECKOUT_ENABLED: "true", ORDERS_OPEN: "true" }),
    true,
  );
});

test("the landlord several-homes answer says it is the same for everyone and nobody is paid", () => {
  const f = audience("landlords")!.faq.find((x) => x.aPortfolio)!;
  assert.match(f.aPortfolio!, /same for everyone/);
  assert.match(f.aPortfolio!, /nobody is paid/);
  assert.ok(f.aPortfolio!.includes("{portfolio}"));
});
