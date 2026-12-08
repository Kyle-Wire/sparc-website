import { test } from "node:test";
import assert from "node:assert/strict";
import { BAD_SIGNATURE_ALERT, alertBody, opsAlert, outcomeNeedsPerson } from "./alert";

const env = { RESEND_API_KEY: "re_x", OPS_ALERT_EMAIL: "ops@example.com", VERCEL_ENV: "production" };

test("outcomes a person must see", () => {
  for (const o of ["review", "apply_failed", "unknown_order", "wrong_user", "dispute_needs_response", "dispute_lost", "dispute_funds_withdrawn"]) assert.ok(outcomeNeedsPerson(o), o);
  for (const o of ["delivered", "duplicate", "ignored", "card_saved", "dispute_won", "partially_refunded"]) assert.ok(!outcomeNeedsPerson(o), o);
});

test("an alert names the environment and the key, and needs somewhere to go", () => {
  const b = alertBody({ key: "review:o1", subject: "Order needs a look", lines: ["Order: o1", null, false] }, env);
  assert.equal(b?.to, "ops@example.com");
  assert.equal(b?.subject, "[SPARC ops] [production] Order needs a look");
  assert.match(b!.text, /^Order: o1\n\nAlert key: review:o1/);
  assert.equal(alertBody({ key: "k", subject: "s", lines: [] }, { RESEND_API_KEY: "re_x" }), null);
  assert.equal(alertBody({ key: "k", subject: "s", lines: [] }, { RESEND_API_KEY: "re_x", WAITLIST_NOTIFY_EMAIL: "in@example.com" })?.to, "in@example.com");
});

function deps(due: boolean | "missing") {
  const sent: string[] = [];
  const quiet = console.error;
  return {
    sent,
    quiet,
    d: {
      env,
      admin: { rpc: async () => (due === "missing" ? { data: null, error: { message: "no function" } } : { data: due, error: null }) } as never,
      fetchFn: (async (_u: unknown, init?: RequestInit) => {
        sent.push(String(init?.body));
        return new Response("{}", { status: 200 });
      }) as typeof fetch,
    },
  };
}

test("an alert sends once per window, and still sends before migration 0022", async () => {
  const orig = console.error;
  console.error = () => {};
  try {
    const a = { key: "k", subject: "s", lines: ["x"] };
    const yes = deps(true);
    assert.equal(await opsAlert(a, yes.d), true);
    assert.equal(yes.sent.length, 1);
    const held = deps(false);
    assert.equal(await opsAlert(a, held.d), false);
    assert.equal(held.sent.length, 0);
    const old = deps("missing");
    assert.equal(await opsAlert(a, old.d), true);
    const broken = { ...yes.d, fetchFn: (async () => { throw new Error("down"); }) as typeof fetch };
    assert.equal(await opsAlert(a, broken), false, "never throws");
  } finally {
    console.error = orig;
  }
});

test("a bad webhook signature alerts under one fixed key, so the window holds repeats back", async () => {
  assert.equal(BAD_SIGNATURE_ALERT.key, "webhook:bad-signature");
  assert.match(BAD_SIGNATURE_ALERT.lines.join(" "), /STRIPE_WEBHOOK_SECRET/);
  const orig = console.error;
  console.error = () => {};
  try {
    const keys: unknown[] = [];
    const sent: string[] = [];
    let due = true;
    const d = {
      env,
      admin: { rpc: async (_f: string, args: { p_key: string }) => { keys.push(args.p_key); const r = { data: due, error: null }; due = false; return r; } } as never,
      fetchFn: (async (_u: unknown, init?: RequestInit) => { sent.push(String(init?.body)); return new Response("{}", { status: 200 }); }) as typeof fetch,
    };
    assert.equal(await opsAlert(BAD_SIGNATURE_ALERT, d), true);
    assert.equal(await opsAlert(BAD_SIGNATURE_ALERT, d), false);
    assert.deepEqual(keys, ["webhook:bad-signature", "webhook:bad-signature"]);
    assert.equal(sent.length, 1);
  } finally {
    console.error = orig;
  }
});
