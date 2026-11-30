import { describe, it } from "node:test";
import assert from "node:assert/strict";

// A small expect() over node:assert, so the cases read plainly under the repo's tsx --test runner.
function expect(actual: unknown) {
  return {
    toBe: (v: unknown) => assert.equal(actual, v),
    toEqual: (v: unknown) => assert.deepEqual(actual, v),
    toBeNull: () => assert.equal(actual, null),
    toHaveLength: (n: number) => assert.equal((actual as unknown[]).length, n),
    toMatch: (re: RegExp) => assert.match(String(actual), re),
    toMatchObject: (v: Record<string, unknown>) => {
      for (const [k, x] of Object.entries(v)) assert.deepEqual((actual as Record<string, unknown>)[k], x, k);
    },
  };
}
import { MAX_ATTEMPTS, nextTry, retryPending, sendOnce, type OutboxDeps, type OutboxRow } from "./index";

const order = { id: "o1", user_id: "u1", test_mode: false };
const email = { template: "report-delivered", props: { address: "1 Test St", accountUrl: "https://x/account" } } as const;

function fake(opts: { columns?: boolean; fail?: number; to?: string | null } = {}) {
  const rows = new Map<string, Partial<OutboxRow> & Record<string, unknown>>();
  const sent: string[] = [];
  const alerts: string[] = [];
  let fails = opts.fail ?? 0;
  let clock = new Date("2026-11-30T15:00:00Z");
  const deps: OutboxDeps = {
    async get(key) { return { row: (rows.get(key) as OutboxRow) ?? null, columns: opts.columns !== false }; },
    async insert(row) { if (rows.has(row.key)) return "exists"; rows.set(row.key, { ...row }); return "ok"; },
    async update(key, patch) { rows.set(key, { ...rows.get(key), ...patch }); },
    async due(now) {
      return [...rows.values()].filter((r) => (r.status === "pending" || r.status === "failed") && String(r.next_try_at) <= now) as OutboxRow[];
    },
    async legacyLog(key) { rows.set(key, { key }); },
    async emailOf() { return opts.to === undefined ? "buyer@example.com" : opts.to; },
    async send(a) {
      if (fails > 0) { fails -= 1; return { ok: false, error: "Resend down" }; }
      sent.push(`${a.template}->${a.to}:${a.refId}`);
      return { ok: true, id: `re_${sent.length}` };
    },
    async alert(key) { alerts.push(key); },
    now: () => clock,
  };
  return { deps, rows, sent, alerts, tick: (min: number) => { clock = new Date(clock.getTime() + min * 60_000); } };
}

describe("buyer email outbox (W3)", () => {
  it("logs, sends and never sends one key twice", async () => {
    const f = fake();
    expect(await sendOnce(f.deps, { key: "delivered:o1", kind: "delivered", order, email })).toBe("sent");
    expect(await sendOnce(f.deps, { key: "delivered:o1", kind: "delivered", order, email })).toBe("skipped");
    expect(f.sent).toEqual(["report-delivered->buyer@example.com:delivered:o1"]);
    expect(f.rows.get("delivered:o1")).toMatchObject({ status: "sent", attempts: 1, provider_id: "re_1" });
  });

  it("keeps a failed email and sends it on a later retry", async () => {
    const f = fake({ fail: 1 });
    expect(await sendOnce(f.deps, { key: "delivered:o1", kind: "delivered", order, email })).toBe("failed");
    expect(f.rows.get("delivered:o1")).toMatchObject({ status: "failed", attempts: 1, last_error: "Resend down", template: "report-delivered" });
    expect(await retryPending(f.deps)).toMatchObject({ sent: 0 });          // not yet: it waits 10 minutes
    f.tick(11);
    expect(await retryPending(f.deps)).toMatchObject({ sent: 1 });
    expect(f.sent).toHaveLength(1);
    expect(await sendOnce(f.deps, { key: "delivered:o1", kind: "delivered", order, email })).toBe("skipped");
  });

  it("gives up after MAX_ATTEMPTS and tells the ops inbox once", async () => {
    const f = fake({ fail: 99 });
    await sendOnce(f.deps, { key: "order_received:o1", kind: "order_received", order, email });
    for (let i = 0; i < 20; i++) { f.tick(3 * 24 * 60); await retryPending(f.deps); }
    expect(f.rows.get("order_received:o1")).toMatchObject({ status: "gave_up", attempts: MAX_ATTEMPTS, next_try_at: null });
    expect(f.alerts).toEqual(["email-gave-up:order_received:o1"]);
    expect(await sendOnce(f.deps, { key: "order_received:o1", kind: "order_received", order, email })).toBe("skipped");
  });

  it("a buyer with no email address is a failure to retry, not a crash", async () => {
    const f = fake({ to: null });
    expect(await sendOnce(f.deps, { key: "in_progress:o1", kind: "in_progress", order, email })).toBe("failed");
    expect(f.rows.get("in_progress:o1")?.last_error).toMatch(/no email/);
  });

  it("before migration 0024 it sends and logs the old way", async () => {
    const f = fake({ columns: false });
    expect(await sendOnce(f.deps, { key: "delivered:o1", kind: "delivered", order, email })).toBe("sent");
    expect(f.rows.get("delivered:o1")).toEqual({ key: "delivered:o1" });
  });

  it("a second process that finds the row being written does not send again", async () => {
    const f = fake();
    f.rows.set("delivered:o1", { key: "delivered:o1", status: "pending", attempts: 0 });
    // the row exists but is pending: this caller goes ahead only if it can claim the insert; here get() sees it
    // and sends, so the retry path must not also pick it before next_try_at
    expect(await retryPending(f.deps)).toMatchObject({ sent: 0 });
  });

  it("backs off longer each time", () => {
    const t0 = new Date("2026-11-30T00:00:00Z");
    const mins = [1, 2, 3, 4, 5].map((n) => (Date.parse(nextTry(n, t0)!) - t0.getTime()) / 60_000);
    expect(mins).toEqual([10, 60, 360, 1440, 2880]);
    expect(nextTry(MAX_ATTEMPTS, t0)).toBeNull();
  });
});
