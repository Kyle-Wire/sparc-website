import { test } from "node:test";
import assert from "node:assert/strict";
import { CODE_RE, DO_NOT_SAY, PARTNER_SEES, PLEDGE, checkApplication, cleanCode, firstName, landingPath, landingTarget, makeCode, shownAs, visitSeries } from "./rules";

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const good = { name: "Jane Smith", email: "Jane@Example.com", kind: "agent", pledge: "yes" };

test("codes are cleaned to the database's shape, or refused", () => {
  assert.equal(cleanCode("  JSMI7K2Q "), "jsmi7k2q");
  assert.equal(cleanCode("abc"), null);
  assert.equal(cleanCode("a".repeat(17)), null);
  assert.equal(cleanCode("jane-smith"), null);
  assert.equal(cleanCode("x'; drop"), null);
  assert.equal(cleanCode(undefined), null);
});

test("made codes fit the shape, start from the name and avoid look-alike characters", () => {
  let i = 0;
  const r = () => [0.1, 0.5, 0.9, 0.3][i++ % 4];
  const c = makeCode("Jane Smith", r);
  assert.match(c, CODE_RE);
  assert.ok(c.startsWith("janesm".replace(/[ilo]/g, "").slice(0, 4)));
  for (let n = 0; n < 200; n++) {
    const k = makeCode("Lily O'Neil");
    assert.match(k, CODE_RE);
    assert.ok(!/[01ilo]/.test(k), k);
  }
  assert.match(makeCode("李"), CODE_RE, "a name with no Latin letters still gets a code");
});

test("an application needs a name, an email, a kind and the pledge", () => {
  const ok = checkApplication(form(good));
  assert.ok(ok.ok);
  if (ok.ok) {
    assert.equal(ok.value.email, "jane@example.com");
    assert.equal(ok.value.showName, false, "the name is not shown unless asked");
  }
  assert.deepEqual(checkApplication(form({ ...good, pledge: "" })), { ok: false, error: "pledge" });
  assert.deepEqual(checkApplication(form({ ...good, kind: "banker" })), { ok: false, error: "kind" });
  assert.deepEqual(checkApplication(form({ ...good, email: "nope" })), { ok: false, error: "email" });
  assert.deepEqual(checkApplication(form({ ...good, name: "J" })), { ok: false, error: "name" });
  assert.deepEqual(checkApplication(form({ ...good, phone: "call me" })), { ok: false, error: "phone" });
  const header = checkApplication(form({ ...good, name: "Jane\r\nBcc: x@y.z" }));
  assert.ok(header.ok && !/[\r\n]/.test(header.value.name), "no line breaks reach an email header");
});

test("the order page shows a partner's name only when they asked", () => {
  assert.equal(shownAs({ name: "Jane Smith", organization: "Smith Realty", show_name: true }), "Jane Smith, Smith Realty");
  assert.equal(shownAs({ name: "Jane Smith", organization: null, show_name: true }), "Jane Smith");
  assert.equal(shownAs({ name: "Jane Smith", organization: "Smith Realty", show_name: false }), null);
});

test("links land only on public pages, tagged for the funnel counts", () => {
  assert.equal(landingTarget("/report/sample"), "/report/sample");
  assert.equal(landingTarget("https://evil.example"), "/check");
  assert.equal(landingTarget("//evil.example"), "/check");
  assert.equal(landingTarget("/account"), "/check");
  assert.equal(landingTarget("/"), "/");
  assert.equal(landingPath("jsmi7k2q"), "/check?utm_source=partner&utm_medium=referral&utm_campaign=jsmi7k2q");
});

test("the visit chart fills empty days with zeros, oldest first", () => {
  const s = visitSeries([{ day: "2026-11-28", visits: 3 }], "2026-11-29", 3);
  assert.deepEqual(s, [
    { day: "2026-11-27", visits: 0 },
    { day: "2026-11-28", visits: 3 },
    { day: "2026-11-29", visits: 0 },
  ]);
});

test("a partner sees one first name, never a full name", () => {
  assert.equal(firstName("Sam", "Samuel Jones"), "Sam");
  assert.equal(firstName(null, "Samuel Jones"), "Samuel");
  assert.equal(firstName("", null), "A client");
});

test("the pledge says nothing of value passes, it is optional, and findings never change", () => {
  const text = PLEDGE.join(" ").toLowerCase();
  assert.match(text, /nothing of value/);
  assert.match(text, /optional/);
  assert.match(text, /not paid/);
  assert.match(text, /change, soften or hold back a finding/);
  assert.match(text, /not sparc labs' agent or employee/);
});

test("partners see status only: no counts, visits or charts (legal C2, P3)", () => {
  const text = PARTNER_SEES.join(" ").toLowerCase();
  assert.doesNotMatch(text, /visit|count|how many|delivered/);
  assert.ok(DO_NOT_SAY.some((x) => /will or will not flood/.test(x)));
});
