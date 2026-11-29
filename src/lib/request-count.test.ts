import { test } from "node:test";
import assert from "node:assert/strict";
import { hashKey, withinLimit } from "./request-count";

const env = { RATE_LIMIT_SECRET: "s3cret-for-tests" };

test("the IP is hashed with the server secret and never stored as typed", () => {
  const h = hashKey("203.0.113.7", env)!;
  assert.match(h, /^[0-9a-f]{40}$/);
  assert.ok(!h.includes("203"));
  assert.equal(hashKey(" 203.0.113.7 ", env), h);
  assert.notEqual(hashKey("203.0.113.7", { RATE_LIMIT_SECRET: "other" }), h);
  assert.equal(hashKey("203.0.113.7", {}), null);
});

test("over the limit says no; errors and unknown addresses fail open", async () => {
  const calls: Record<string, unknown>[] = [];
  const db = (data: unknown, error: unknown = null) => ({ rpc: async (_f: string, args: Record<string, unknown>) => { calls.push(args); return { data, error }; } }) as never;
  assert.equal(await withinLimit(db(true), "waitlist", "203.0.113.7", env), true);
  assert.equal(await withinLimit(db(false), "waitlist", "203.0.113.7", env), false);
  assert.deepEqual(Object.keys(calls[0]).sort(), ["p_bucket", "p_key_hash", "p_limit", "p_window_seconds"]);
  assert.equal(calls[0].p_limit, 5);
  assert.equal(await withinLimit(db(null, { message: "no function" }), "inspect", "203.0.113.7", env), true);
  assert.equal(await withinLimit({ rpc: async () => { throw new Error("down"); } } as never, "inspect", "203.0.113.7", env), true);
  const before = calls.length;
  assert.equal(await withinLimit(db(false), "inspect", "unknown", env), true);
  assert.equal(calls.length, before, "no row for an unknown address");
});
