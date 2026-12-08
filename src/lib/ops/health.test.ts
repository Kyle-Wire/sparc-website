import { test } from "node:test";
import assert from "node:assert/strict";
import { healthFrom } from "./health";

test("health reports modes and booleans, never a key", () => {
  const env = { STRIPE_SECRET_KEY: "sk_live_secret", STRIPE_WEBHOOK_SECRET: "whsec_x", STRIPE_PRICE_REPORT: "price_1", RESEND_API_KEY: "re_x", CHECKOUT_ENABLED: "true", VERCEL_ENV: "production" };
  const h = healthFrom(env, { reachable: true, marks: ["0022_ops_hardening"] });
  assert.deepEqual(h, { ok: false, database: true, migration0022: true, stripe: { configured: true, mode: "live" }, email: true, checkout: true, emailFrom: false, cronSecret: false, lifecycleSend: false, keyFitsEnvironment: true, environment: "production" });
  assert.ok(!JSON.stringify(h).includes("secret"));
  const down = healthFrom({}, { reachable: false, marks: [] });
  assert.equal(down.ok, false);
  assert.deepEqual(down.stripe, { configured: false, mode: "none" });
  assert.equal(healthFrom({ STRIPE_SECRET_KEY: "sk_test_1" }, { reachable: true, marks: [] }).stripe.mode, "test");
});

const READY = { STRIPE_SECRET_KEY: "sk_live_secret", CHECKOUT_ENABLED: "true", VERCEL_ENV: "production", RESEND_FROM: "SPARC Labs <hello@sparclabs.co>", CRON_SECRET: "0123456789abcdef-secret", LIFECYCLE_SEND: "true" };
const up = { reachable: true, marks: [] };

test("with checkout on, every launch-day switch must be set for health to read ok", () => {
  const h = healthFrom(READY, up);
  assert.deepEqual([h.ok, h.emailFrom, h.cronSecret, h.lifecycleSend, h.keyFitsEnvironment], [true, true, true, true, true]);
  const text = JSON.stringify(h);
  assert.ok(!text.includes("0123456789abcdef") && !text.includes("hello@") && !text.includes("sk_live"), "booleans only, never a value");

  const not = (over: Record<string, string | undefined>) => healthFrom({ ...READY, ...over }, up);
  assert.deepEqual([not({ RESEND_FROM: undefined }).emailFrom, not({ RESEND_FROM: undefined }).ok], [false, false]);
  assert.equal(not({ RESEND_FROM: "SPARC Labs <onboarding@resend.dev>" }).emailFrom, false, "the sandbox sender is not a sender");
  assert.equal(not({ RESEND_FROM: "SPARC Labs <onboarding@resend.dev>" }).ok, false);
  assert.deepEqual([not({ CRON_SECRET: undefined }).cronSecret, not({ CRON_SECRET: "short" }).cronSecret, not({ CRON_SECRET: "short" }).ok], [false, false, false]);
  assert.deepEqual([not({ LIFECYCLE_SEND: "1" }).lifecycleSend, not({ LIFECYCLE_SEND: "1" }).ok], [false, false]);
  const testKey = not({ STRIPE_SECRET_KEY: "sk_test_1" });
  assert.deepEqual([testKey.keyFitsEnvironment, testKey.ok, testKey.stripe.mode], [false, false, "test"]);
  assert.equal(not({ STRIPE_SECRET_KEY: "sk_test_1", VERCEL_ENV: "preview" }).keyFitsEnvironment, true, "a test key on a preview is as it should be");
  assert.equal(healthFrom(READY, { reachable: false, marks: [] }).ok, false);
});

test("with checkout off, the switches are reported but do not fail health", () => {
  const h = healthFrom({ VERCEL_ENV: "production" }, up);
  assert.deepEqual([h.ok, h.checkout, h.emailFrom, h.cronSecret, h.lifecycleSend], [true, false, false, false, false]);
});
