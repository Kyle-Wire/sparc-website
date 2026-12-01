-- 0027: privileges lockdown (security pass, 1 December 2026). Safe to run twice.
--
-- Supabase gives the anon and authenticated roles EXECUTE on every new
-- function and ALL on every new table in public, directly (not through
-- PUBLIC). "revoke ... from public" alone therefore leaves a function callable
-- through the REST API. Row level security covers rows for select, insert,
-- update and delete, but not TRUNCATE, and not what a SECURITY DEFINER
-- function does.
--
--   S4  Every SECURITY DEFINER function in public loses EXECUTE for anon,
--       authenticated and PUBLIC; only service_role keeps it. Today that
--       closes grant_buyer_order_columns() (0022), which anyone could call.
--       None of these is called through a buyer's own session.
--   S5  anon and authenticated lose TRUNCATE, TRIGGER and REFERENCES on every
--       table in public. The REST API never needs them.
--   S6  Functions and tables made by later migrations start without those
--       grants (default privileges of the role that runs migrations).
--   S7  The buyer's column grants on report_orders are made again, so the
--       columns 0026 added (lot_band, lot_fee_cents, use_check) can be read
--       on the buyer's own pages. The hidden columns stay hidden.
--
-- src/lib/ops/db-privileges.test.ts loads every migration and fails if any
-- public table lacks row level security or any SECURITY DEFINER function is
-- callable by anon or authenticated.

do $$
declare f record; t record;
begin
  for f in
    select p.oid::regprocedure as sig
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prosecdef
  loop
    execute format('revoke all on function %s from public', f.sig);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on function %s from anon', f.sig); end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then execute format('revoke all on function %s from authenticated', f.sig); end if;
    if exists (select 1 from pg_roles where rolname = 'service_role') then execute format('grant execute on function %s to service_role', f.sig); end if;
  end loop;

  for t in
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind in ('r', 'p')
  loop
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke truncate, trigger, references on public.%I from anon', t.relname);
    end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then
      execute format('revoke truncate, trigger, references on public.%I from authenticated', t.relname);
    end if;
  end loop;

  if exists (select 1 from pg_roles where rolname = 'anon') and exists (select 1 from pg_roles where rolname = 'authenticated') then
    alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
    alter default privileges in schema public revoke truncate, trigger, references on tables from anon, authenticated;
  end if;
end $$;

select public.grant_buyer_order_columns();

do $$ begin
  if to_regclass('public.schema_marks') is not null then
    insert into public.schema_marks (migration) values ('0027_privileges_lockdown') on conflict (migration) do nothing;
  end if;
end $$;
