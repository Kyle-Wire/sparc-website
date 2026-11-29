import { test } from "node:test";
import assert from "node:assert/strict";
import { openShareToken, shareSecret, signShare } from "./token";
import { parseShareForm, shareGreeting, shareLine, shareMessage, shareState, type ShareRow } from "./shares";
import { redactShareUrl } from "./redact";

const SECRET = "x".repeat(40);
const ID = "3f2a9c1e-7b44-4d0a-9e2f-0123456789ab";
const form = (o: Record<string, string>) => ({ get: (k: string) => (k in o ? o[k] : null) });

test("token: round trip, fixed length, and the same link every time", () => {
  const t = signShare(ID, SECRET);
  assert.match(t, /^[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{24}$/);
  assert.equal(openShareToken(t, SECRET), ID);
  assert.equal(signShare(ID, SECRET), t);
  assert.equal(signShare(ID.toUpperCase(), SECRET), t);
});

test("token: a forged, edited or other-secret token opens nothing", () => {
  const t = signShare(ID, SECRET);
  assert.equal(openShareToken(t, "y".repeat(40)), null);
  const other = signShare("3f2a9c1e-7b44-4d0a-9e2f-0123456789ac", SECRET);
  assert.equal(openShareToken(`${other.split(".")[0]}.${t.split(".")[1]}`, SECRET), null);
  const flipped = t.slice(0, -1) + (t.endsWith("A") ? "B" : "A");
  assert.equal(openShareToken(flipped, SECRET), null);
  for (const bad of ["", "abc", `${t}x`, t.replace(".", "-"), "../../etc", `${"A".repeat(22)}.${"A".repeat(24)}`]) {
    assert.equal(openShareToken(bad, SECRET), null, bad);
  }
});

test("token: no secret, or a short one, means sharing is off", () => {
  assert.equal(shareSecret({}), null);
  assert.equal(shareSecret({ SHARE_LINK_SECRET: "short" }), null);
  assert.equal(shareSecret({ SHARE_LINK_SECRET: SECRET }), SECRET);
});

test("form: private by default, and the full report needs the house shown", () => {
  const d = parseShareForm(form({}));
  assert.deepEqual(d, { audience: "other", recipient: null, note: null, showHouse: false, allowFull: false, days: 30 });
  assert.equal(parseShareForm(form({ allow_full: "on" })).allowFull, false);
  const full = parseShareForm(form({ audience: "insurer", show_house: "on", allow_full: "on", days: "90", recipient: "  Pat\n ", note: "a\u0000b" }));
  assert.deepEqual(full, { audience: "insurer", recipient: "Pat", note: "a b", showHouse: true, allowFull: true, days: 90 });
  assert.equal(parseShareForm(form({ days: "9999", audience: "hacker" })).days, 30);
  assert.equal(parseShareForm(form({ audience: "hacker" })).audience, "other");
  assert.equal(parseShareForm(form({ note: "n".repeat(900) })).note!.length, 300);
});

const row = (o: Partial<ShareRow>): ShareRow => ({
  id: ID, order_id: ID, audience: "agent", recipient: null, note: null, show_house: false, allow_full: false,
  expires_at: "2026-12-29T00:00:00Z", revoked_at: null, created_at: "2026-11-29T00:00:00Z", view_count: 0, last_viewed_at: null, ...o,
});
const NOW = new Date("2026-11-30T12:00:00Z");

test("state and list line", () => {
  assert.equal(shareState(row({}), NOW), "live");
  assert.equal(shareState(row({ expires_at: "2026-11-30T00:00:00Z" }), NOW), "expired");
  assert.equal(shareState(row({ revoked_at: "2026-11-30T00:00:00Z" }), NOW), "off");
  assert.equal(shareLine(row({}), NOW), "summary, house not shown · works until December 28, 2026 · not opened yet");
  assert.match(shareLine(row({ show_house: true, allow_full: true, view_count: 3, last_viewed_at: "2026-11-30T15:00:00Z" }), NOW), /^summary and full report · .* · opened 3 times, last November 30, 2026$/);
});

test("words: greeting and message never add an address the link doesn't show", () => {
  assert.equal(shareGreeting("Jordan", "Sam"), "Sam, Jordan shared this house with you.");
  assert.equal(shareGreeting(null, null), "The owner shared this house with you.");
  const hidden = shareMessage("https://sparclabs.co/s/t", { recipient: null, address: null, allowFull: false });
  assert.ok(!/South/.test(hidden.subject + hidden.body));
  assert.ok(hidden.body.includes("https://sparclabs.co/s/t"));
  const shown = shareMessage("u", { recipient: "Sam", address: "800 South St", allowFull: true });
  assert.match(shown.subject, /800 South St/);
  assert.match(shown.body, /^Hi Sam,/);
});

test("analytics never see a working token", () => {
  const t = signShare(ID, SECRET);
  assert.equal(redactShareUrl(`https://sparclabs.co/s/${t}`), "https://sparclabs.co/s/[link]");
  assert.equal(redactShareUrl(`/s/${t}/report?x=1`), "/s/[link]/report?x=1");
  assert.equal(redactShareUrl("/samples/a.pdf"), "/samples/a.pdf");
});
