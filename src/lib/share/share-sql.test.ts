import { test, before } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

// Migration 0015 on PGlite, after 0007 and the columns later migrations add to
// report_orders that it reads. Checks every rule a link depends on.

const dir = new URL("../../../supabase/migrations/", import.meta.url);
const db = new PGlite();
const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const O = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const P = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const make = async (user: string, order: string, opts: { show?: boolean; full?: boolean; days?: number } = {}) =>
  (
    await db.query<{ v: string }>("select public.create_report_share($1, $2, 'agent', 'Sam', '', $3, $4, $5) as v", [
      user, order, opts.show ?? false, opts.full ?? false, opts.days ?? 30,
    ])
  ).rows[0].v;
const open = async (id: string, count = true) =>
  (await db.query<{ address: string; allow_full: boolean }>("select * from public.open_report_share($1, $2)", [id, count])).rows;

before(async () => {
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql as $$ select null::uuid $$;
  `);
  // 0007 makes report_orders with a status check that later migrations widen; only the table matters here.
  await db.exec(readFileSync(new URL("0007_report_orders.sql", dir), "utf8"));
  await db.exec(`alter table public.report_orders drop constraint if exists report_orders_status_check`);
  await db.exec(readFileSync(new URL("0015_report_shares.sql", dir), "utf8"));
  await db.exec(`insert into auth.users values ('${A}'), ('${B}')`);
  await db.exec(`insert into public.report_orders (id, user_id, status, price_cents, address, report_path)
                 values ('${O}', '${A}', 'delivered', 14900, '800 South St', '${A}/${O}.pdf'),
                        ('${P}', '${A}', 'in_progress', 14900, '1 Other St', null)`);
});

test("0015 runs again without error", async () => {
  await db.exec(readFileSync(new URL("0015_report_shares.sql", dir), "utf8"));
});

test("only the owner, only a delivered report, only the offered lengths", async () => {
  assert.equal(await make(B, O), "not_found");
  assert.equal(await make(A, P), "not_delivered");
  assert.equal(await make(A, O, { days: 3 }), "bad_days");
});

test("a link opens, counts its visits, and never offers the full report without the house", async () => {
  const id = await make(A, O, { show: false, full: true });
  assert.match(id, /^[0-9a-f-]{36}$/);
  const r = await open(id);
  assert.equal(r.length, 1);
  assert.equal(r[0].allow_full, false);
  await open(id, false);
  const c = await db.query<{ view_count: number }>("select view_count from public.report_shares where id = $1", [id]);
  assert.equal(c.rows[0].view_count, 1);
  await assert.rejects(db.query("update public.report_shares set allow_full = true where id = $1", [id]));
});

test("turned off, run out, or refunded: the link opens nothing", async () => {
  const off = await make(A, O);
  await db.query("update public.report_shares set revoked_at = now() where id = $1", [off]);
  assert.equal((await open(off)).length, 0);
  const old = await make(A, O);
  await db.query("update public.report_shares set created_at = now() - interval '40 days', expires_at = now() - interval '1 day' where id = $1", [old]);
  assert.equal((await open(old)).length, 0);
  const live = await make(A, O, { show: true, full: true });
  assert.equal((await open(live))[0].address, "800 South St");
  await db.query(`update public.report_orders set status = 'refunded' where id = '${O}'`);
  assert.equal((await open(live)).length, 0);
  await db.query(`update public.report_orders set status = 'delivered' where id = '${O}'`);
});

test("at most 20 live links per house", async () => {
  await db.query(`update public.report_shares set revoked_at = now() where order_id = '${O}'`);
  for (let i = 0; i < 20; i++) assert.match(await make(A, O), /^[0-9a-f-]{36}$/);
  assert.equal(await make(A, O), "too_many");
});

test("nobody but the server writes", async () => {
  const g = await db.query<{ ok: boolean }>("select has_table_privilege('authenticated', 'public.report_shares', 'insert') as ok");
  assert.equal(g.rows[0].ok, false);
  const f = await db.query<{ ok: boolean }>("select has_function_privilege('anon', 'public.open_report_share(uuid, boolean)', 'execute') as ok");
  assert.equal(f.rows[0].ok, false);
});
