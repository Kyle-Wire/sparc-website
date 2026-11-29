import { test, before } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { PLEDGE_VERSION } from "./rules";

// Migration 0016 on PGlite: codes, one live application per email, the visit
// counter, and the order columns.

const dir = new URL("../../../supabase/migrations/", import.meta.url);
const db = new PGlite();
const BUYER = "22222222-2222-2222-2222-222222222222";

before(async () => {
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql as $$ select null::uuid $$;
    insert into auth.users values ('${BUYER}');
  `);
  for (const f of ["0007_report_orders.sql", "0008_charge_on_delivery.sql", "0016_partners.sql", "0016_partners.sql"]) {
    await db.exec(readFileSync(new URL(f, dir), "utf8")); // 0016 twice: it must be safe to re-run
  }
});

const apply = (email: string, extra = "") =>
  db.exec(`insert into public.partners (kind, name, email, pledge_version${extra ? ", " + extra.split("=")[0] : ""})
           values ('agent', 'Jane Smith', '${email}', '${PLEDGE_VERSION}'${extra ? ", " + extra.split("=")[1] : ""})`);

test("an application starts as applied, with no code", async () => {
  await apply("jane@x.com");
  const r = await db.query<{ status: string; code: string | null; show_name: boolean }>("select status, code, show_name from public.partners");
  assert.deepEqual(r.rows, [{ status: "applied", code: null, show_name: false }]);
});

test("one live application per email, lower-case only", async () => {
  await assert.rejects(apply("jane@x.com"));
  await assert.rejects(apply("Bob@x.com"), "emails are stored lower-case");
  await db.exec("update public.partners set status = 'declined' where email = 'jane@x.com'");
  await apply("jane@x.com");
});

test("an active partner needs a code of the right shape", async () => {
  await assert.rejects(db.exec("update public.partners set status = 'active' where email = 'jane@x.com' and status = 'applied'"));
  await assert.rejects(db.exec("update public.partners set code = 'Jane-1', status = 'active' where email = 'jane@x.com' and status = 'applied'"));
  await db.exec("update public.partners set code = 'jane7k2q', status = 'active' where email = 'jane@x.com' and status = 'applied'");
});

test("a visit counts only for an active code, per day", async () => {
  const live = await db.query<{ id: string | null }>("select public.record_partner_visit('JANE7K2Q') as id");
  assert.ok(live.rows[0].id);
  await db.query("select public.record_partner_visit('jane7k2q')");
  const none = await db.query<{ id: string | null }>("select public.record_partner_visit('nobody12') as id");
  assert.equal(none.rows[0].id, null);
  const v = await db.query<{ visits: number }>("select visits from public.partner_visits");
  assert.deepEqual(v.rows, [{ visits: 2 }]);

  await db.exec("update public.partners set status = 'paused' where code = 'jane7k2q'");
  const paused = await db.query<{ id: string | null }>("select public.record_partner_visit('jane7k2q') as id");
  assert.equal(paused.rows[0].id, null, "a paused link counts nothing");
  await db.exec("update public.partners set status = 'active' where code = 'jane7k2q'");
});

test("an order can share its status only when it came through a partner", async () => {
  const pid = (await db.query<{ id: string }>("select id from public.partners where code = 'jane7k2q'")).rows[0].id;
  await assert.rejects(
    db.exec(`insert into public.report_orders (user_id, price_cents, address, share_status_with_partner) values ('${BUYER}', 14900, '1 Test St, Philadelphia', true)`),
  );
  await db.exec(`insert into public.report_orders (user_id, price_cents, address, partner_id, share_status_with_partner) values ('${BUYER}', 14900, '1 Test St, Philadelphia', '${pid}', true)`);
  const plain = await db.query<{ s: boolean }>(`insert into public.report_orders (user_id, price_cents, address) values ('${BUYER}', 14900, '2 Test St, Philadelphia') returning share_status_with_partner as s`);
  assert.equal(plain.rows[0].s, false, "nothing is shared by default");
});

test("browsers can read none of it", async () => {
  const r = await db.query<{ priv: boolean }>("select has_table_privilege('anon', 'public.partners', 'select') as priv");
  assert.equal(r.rows[0].priv, false);
  const f = await db.query<{ priv: boolean }>("select has_function_privilege('anon', 'public.record_partner_visit(text)', 'execute') as priv");
  assert.equal(f.rows[0].priv, false);
});
