import { test } from "node:test";
import assert from "node:assert/strict";
import { confirmedEmail } from "./confirmed";

test("an unconfirmed email grants nothing", () => {
  assert.equal(confirmedEmail({ email: "kyle@example.com", email_confirmed_at: null }), null);
  assert.equal(confirmedEmail({ email: "kyle@example.com" }), null);
  assert.equal(confirmedEmail(null), null);
  assert.equal(confirmedEmail({ email: null, email_confirmed_at: "2026-12-01T00:00:00Z" }), null);
});

test("a confirmed email comes back lower-cased", () => {
  assert.equal(confirmedEmail({ email: " Kyle@Example.com ", email_confirmed_at: "2026-12-01T00:00:00Z" }), "kyle@example.com");
});
