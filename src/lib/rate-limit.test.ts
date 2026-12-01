import { test } from "node:test";
import assert from "node:assert/strict";
import { checkDbLimit, DB_WINDOWS } from "./rate-limit";

// Security pass S1 (1 December 2026): without Upstash, checkRateLimit falls
// back to the database counter instead of letting everything through.

function memoryCounter() {
  const hits = new Map<string, number>();
  const seen: string[] = [];
  const counter = async (bucket: string, keyHash: string, _w: number, limit: number) => {
    const k = `${bucket}|${keyHash}`;
    seen.push(k);
    const n = (hits.get(k) ?? 0) + 1;
    hits.set(k, n);
    return n <= limit;
  };
  return { counter, seen };
}
const ENV = { RATE_LIMIT_SECRET: "x".repeat(32) };

test("the public form bucket refuses the sixth try in a minute", async () => {
  const { counter } = memoryCounter();
  const results = [];
  for (let i = 0; i < DB_WINDOWS.publicForm.limit + 1; i++) results.push((await checkDbLimit("publicForm", "coverage-lead:1.2.3.4", counter, ENV)).ok);
  assert.deepEqual(results, [true, true, true, true, true, false]);
});

test("different keys and buckets count apart, and the key never reaches the database in the clear", async () => {
  const { counter, seen } = memoryCounter();
  await checkDbLimit("publicForm", "a:1.2.3.4", counter, ENV);
  await checkDbLimit("publicForm", "a:5.6.7.8", counter, ENV);
  await checkDbLimit("apiWrite", "a:1.2.3.4", counter, ENV);
  assert.equal(new Set(seen).size, 3);
  assert.ok(seen.every((k) => !k.includes("1.2.3.4") && !k.includes("5.6.7.8")));
});

test("it fails open: no counter, no secret, an unknown IP, or a database error", async () => {
  const { counter } = memoryCounter();
  assert.equal((await checkDbLimit("publicForm", "k", null, ENV)).ok, true);
  assert.equal((await checkDbLimit("publicForm", "k", counter, {})).ok, true);
  assert.equal((await checkDbLimit("publicForm", "coverage-lead:unknown", counter, ENV)).ok, true);
  assert.equal((await checkDbLimit("publicForm", "k", async () => { throw new Error("down"); }, ENV)).ok, true);
  assert.equal((await checkDbLimit("publicForm", "k", async () => null, ENV)).ok, true);
});
