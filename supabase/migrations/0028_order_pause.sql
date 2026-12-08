-- A pause switch for orders (Kyle, 8 December 2026).
--
-- One person makes every report on one machine. When that person is ill or
-- the machine is down, orders must stop without a deploy. Until now the
-- weekly cap could not be 0 (0012: weekly_cap is null or weekly_cap > 0).
--
-- order_settings.weekly_cap  0 now means paused: every week reads as full, so
--                  /report/buy shows the waitlist to everyone and no card is
--                  saved. An open waitlist invite can still order. null still
--                  means no cap. Set it with
--                  `npx tsx scripts/waitlist.ts cap 0`, and open again with
--                  `cap 10`; the site reads it on every page view.
--
-- Only the check constraint changes: no table, column, function or grant.
-- claim_report_capacity (0022) already refuses every claim at a cap of 0.
-- Safe to run twice.

do $$
declare c record;
begin
  if to_regclass('public.order_settings') is null then
    return; -- 0012 is not applied yet; it must run first
  end if;
  -- 0012 wrote the check inline, so Postgres named it; find it by what it checks.
  for c in
    select conname from pg_constraint
     where conrelid = 'public.order_settings'::regclass and contype = 'c'
       and pg_get_constraintdef(oid) ilike '%weekly_cap%'
       and conname <> 'order_settings_weekly_cap_not_negative'
  loop
    execute format('alter table public.order_settings drop constraint %I', c.conname);
  end loop;
  if not exists (select 1 from pg_constraint where conname = 'order_settings_weekly_cap_not_negative') then
    alter table public.order_settings add constraint order_settings_weekly_cap_not_negative
      check (weekly_cap is null or weekly_cap >= 0);
  end if;
end $$;

do $$ begin
  if to_regclass('public.schema_marks') is not null
     and exists (select 1 from pg_constraint where conname = 'order_settings_weekly_cap_not_negative') then
    insert into public.schema_marks (migration) values ('0028_order_pause') on conflict (migration) do nothing;
  end if;
end $$;
