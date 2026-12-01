import { test, before } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

// Security pass, 1 December 2026: every migration, in order, on a database
// that grants what Supabase grants by default (ALL on new tables and EXECUTE
// on new functions to anon and authenticated). Then the rules every later
// migration must keep:
//   - every table in public has row level security on;
//   - no SECURITY DEFINER function in public is callable by anon or
//     authenticated (only service_role, through the server);
//   - anon and authenticated hold no TRUNCATE on any public table;
//   - the reports bucket is private and storage has no policy that opens it;
//   - a buyer's session reads their own order but not the hidden columns.
// A failure here names the table or function to fix in a new migration.

const DIR = new URL("../../../supabase/migrations/", import.meta.url);
const db = new PGlite({ extensions: { pgcrypto } });
const BUYER = "11111111-1111-1111-1111-111111111111";
const OTHER = "22222222-2222-2222-2222-222222222222";

before(async () => {
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb, raw_app_meta_data jsonb);
    create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    create function auth.role() returns text language sql as $$ select current_setting('test.role', true) $$;
    create function auth.jwt() returns jsonb language sql as $$ select '{}'::jsonb $$;
    grant usage on schema auth to anon, authenticated, service_role;
    grant execute on all functions in schema auth to anon, authenticated, service_role;
    create schema vault;
    create table vault.secrets (id uuid primary key default gen_random_uuid(), secret text, name text, description text);
    create function vault.create_secret(a text, b text, c text) returns uuid language sql as $$ insert into vault.secrets (secret, name, description) values (a, b, c) returning id $$;
    create table vault.decrypted_secrets (id uuid, decrypted_secret text);
    create schema storage;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
    alter table storage.objects enable row level security;
    create function storage.foldername(name text) returns text[] language sql as $$ select string_to_array(name, '/') $$;
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    insert into auth.users (id, email) values ('${BUYER}', 'a@example.com'), ('${OTHER}', 'b@example.com');
  `);
  for (const f of readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(new URL(f, DIR), "utf8"));
  }
});

const rows = async <T>(sql: string) => (await db.query<T>(sql)).rows;

test("every table in public has row level security on", async () => {
  const open = await rows<{ relname: string }>(`
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity`);
  assert.deepEqual(open.map((r) => r.relname), []);
});

test("no SECURITY DEFINER function in public is callable by anon or authenticated", async () => {
  const callable = await rows<{ f: string }>(`
    select p.oid::regprocedure::text as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prosecdef
       and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))`);
  assert.deepEqual(callable.map((r) => r.f), []);
});

test("anon and authenticated cannot truncate any public table", async () => {
  const t = await rows<{ relname: string }>(`
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind in ('r', 'p')
       and (has_table_privilege('anon', c.oid, 'truncate') or has_table_privilege('authenticated', c.oid, 'truncate'))`);
  assert.deepEqual(t.map((r) => r.relname), []);
});

test("public views would bypass row level security, so there are none", async () => {
  const v = await rows<{ relname: string }>(`
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind in ('v', 'm')
       and coalesce(array_to_string(c.reloptions, ','), '') not like '%security_invoker=true%'`);
  assert.deepEqual(v.map((r) => r.relname), []);
});

test("the reports bucket is private and storage opens nothing to buyers", async () => {
  const b = await rows<{ public: boolean }>(`select public from storage.buckets where id = 'reports'`);
  assert.equal(b[0]?.public, false);
  const p = await rows<{ policyname: string }>(`select policyname from pg_policies where schemaname = 'storage'`);
  assert.deepEqual(p.map((r) => r.policyname), []);
});

test("a buyer's session reads only their own orders, and not the hidden columns", async () => {
  await db.exec(`
    insert into public.report_orders (user_id, price_cents, address) values
      ('${BUYER}', 19900, '1 Mine St, Philadelphia, PA'), ('${OTHER}', 19900, '2 Theirs St, Philadelphia, PA')`);
  await db.exec(`set role authenticated; select set_config('test.uid', '${BUYER}', false);`);
  try {
    const mine = await rows<{ address: string }>(`select address, lot_band from public.report_orders`);
    assert.deepEqual(mine.map((r) => r.address), ["1 Mine St, Philadelphia, PA"]);
    await assert.rejects(db.query(`select needs_review from public.report_orders`), /permission denied/);
    await assert.rejects(db.query(`select provider_customer_id from public.report_orders`), /permission denied/);
    await assert.rejects(db.query(`select public.grant_buyer_order_columns()`), /permission denied/);
    await assert.rejects(db.query(`update public.report_orders set status = 'delivered'`), /permission denied/);
  } finally {
    await db.exec(`reset role; select set_config('test.uid', '', false);`);
  }
});

test("anon reads no order, share or buyer row", async () => {
  await db.exec(`set role anon`);
  try {
    for (const t of ["report_orders", "report_shares", "profiles", "coverage_leads", "email_log", "payment_events"]) {
      const exists = (await db.query(`select to_regclass('public.${t}') as r`)).rows[0] as { r: string | null };
      if (!exists.r) continue;
      const r = await db.query(`select * from public.${t}`).catch((e: Error) => e);
      if (r instanceof Error) assert.match(r.message, /permission denied/, t);
      else assert.equal(r.rows.length, 0, t);
    }
  } finally {
    await db.exec(`reset role`);
  }
});
