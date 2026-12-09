import { test } from "node:test";
import assert from "node:assert/strict";
import { renderEmail } from "../email";
import { inBox } from "./run";

// CHI tools/stormahead/messages.py BANNED (D59 item 3): words our own text
// never uses. The NWS product's own name is allowed only in the official line.
const BANNED = [/\bsafe\b/i, /\ball[- ]clear\b/i, /\bstay\b/i, /\bleave\b/i, /\bevacuate\b/i, /\bvalidated\b/i, /\baccurate\b/i, /\bguarantee/i, /\bwarning\b/i, /\bwatch\b/i, /\badvisory\b/i, /\bwon't flood\b/i];
const HEADLINE = "OFFICIAL-HEADLINE-PLACEHOLDER";

test("storm alert emails keep Field Station's voice rules for every hazard and stage, official line first", async () => {
  for (const hazard of ["flood", "wind", "heat", "winter"] as const) {
    for (const stage of ["watching", "preparing"] as const) {
      const r = await renderEmail({
        template: "report-storm-alert",
        props: { address: "1 Main St", stage, hazard, headline: HEADLINE, issuedBy: "NWS Mount Holly", officialUrl: "https://example.gov/a", sectionUrl: "https://s/a", preferencesUrl: "https://s/p" },
      });
      const ours = r.text.replace(HEADLINE, "");
      for (const b of BANNED) assert.doesNotMatch(ours, b, `${hazard}/${stage}: ${b}`);
      const t = r.text.toLowerCase();
      assert.ok(t.indexOf(HEADLINE.toLowerCase()) < t.indexOf("near your house"), `${hazard}/${stage}: official line first`);
    }
  }
});

test("storm-place matches orders whose house lies in the place's box", () => {
  const box: [number, number, number, number] = [-75.159, 39.9405, -75.1525, 39.944];
  assert.equal(inBox("39.942,-75.156", box), true);
  assert.equal(inBox("39.950,-75.156", box), false);
  assert.equal(inBox(null, box), false);
  assert.equal(inBox("not a place", box), false);
});
