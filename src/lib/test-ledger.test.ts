import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { HAZARD_LINES, LEDGER, currentMisses, hazardForSlug } from "./test-ledger";
import { ENGINES } from "./engines";

test("every engine has a line from the ledger, with a decided latest result and a level", () => {
  for (const e of ENGINES) {
    const h = HAZARD_LINES.find((x) => x.id === e.id);
    assert.ok(h, e.id);
    assert.ok(h.tested_against && h.level.words, e.id);
    assert.ok(h.latest && h.latest.verdict !== "open" && /^\d{4}-\d{2}-\d{2}$/.test(h.latest.date), e.id);
  }
  assert.equal(hazardForSlug("wildfire")?.id, "fire");
});

test("the download exists and is the file the line links to", () => {
  assert.equal(LEDGER.pdf, "/downloads/sparc-test-history.pdf");
  assert.ok(existsSync(join(process.cwd(), "public", LEDGER.pdf)));
});

test("misses are shown: the plain list is built from the ledger, not typed", () => {
  assert.ok(currentMisses().length > 0);
  assert.ok(currentMisses().every((t) => t.verdict === "fail" && t.buyer));
});

test("no banned word in anything the site shows from the ledger", () => {
  const banned = /\b(validated|accurate|predicts?|guarantee|risk score|safe|sinking|rising|proven)\b/i;
  for (const h of HAZARD_LINES) {
    for (const s of [h.tested_against, h.level.words, h.latest?.test ?? "", h.latest?.result ?? "", h.latest?.gate ?? ""]) assert.doesNotMatch(s, banned, s);
  }
  for (const t of currentMisses()) for (const s of [t.test, t.result, t.gate]) assert.doesNotMatch(s, banned, s);
});
