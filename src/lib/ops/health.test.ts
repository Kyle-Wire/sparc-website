import { test } from "node:test";
import assert from "node:assert/strict";
import { healthFrom } from "./health";

test("health reports modes and booleans, never a key", () => {
  const env = { STRIPE_SECRET_KEY: "sk_live_secret", STRIPE_WEBHOOK_SECRET: "whsec_x", STRIPE_PRICE_REPORT: "price_1", RESEND_API_KEY: "re_x", CHECKOUT_ENABLED: "true", VERCEL_ENV: "production" };
  const h = healthFrom(env, { reachable: true, marks: ["0022_ops_hardening"] });
  assert.deepEqual(h, { ok: true, database: true, migration0022: true, stripe: { configured: true, mode: "live" }, email: true, checkout: true, environment: "production" });
  assert.ok(!JSON.stringify(h).includes("secret"));
  const down = healthFrom({}, { reachable: false, marks: [] });
  assert.equal(down.ok, false);
  assert.deepEqual(down.stripe, { configured: false, mode: "none" });
  assert.equal(healthFrom({ STRIPE_SECRET_KEY: "sk_test_1" }, { reachable: true, marks: [] }).stripe.mode, "test");
});
