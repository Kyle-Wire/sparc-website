-- The household's own notes on their house (thread "Build the homeowner live
-- dashboard", Kyle 29 Nov 2026; CHI docs/product/HOME-PORTAL.md §3, §4, §6).
--
-- house_projects mirrors the home record's project_built / project_removed
-- events (CHI tools/home/record.py): a project the household says they built,
-- keyed by the catalog id (CHI configs/projects/catalog.json). The runner reads
-- new rows (scripts/report-order.ts notes) and writes them into the record; the
-- models take a built project from the next run. Nothing is deleted: removing a
-- project sets removed_on, as the record writes project_removed.
--
-- house_observations is what the household saw. It never changes a reading; it
-- goes into the validation ledger as an independent check at the house.
--
-- New tables only; touches nothing that exists. Safe to run more than once.

create table if not exists public.house_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  order_id uuid not null references public.report_orders(id) on delete cascade,
  project text not null check (project ~ '^[a-z0-9_]{1,40}$'),
  built_on date not null,
  params jsonb not null default '{}'::jsonb check (jsonb_typeof(params) = 'object' and pg_column_size(params) <= 2000),
  proof text not null default 'none' check (proof in ('none', 'photo', 'receipt', 'permit', 'inspected')),
  note text check (note is null or char_length(note) <= 300),
  via text not null default 'site' check (char_length(via) <= 60),
  removed_on date,
  recorded_seq integer,
  created_at timestamptz not null default now()
);
create index if not exists house_projects_order_idx on public.house_projects (order_id, created_at desc);

create table if not exists public.house_observations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  order_id uuid not null references public.report_orders(id) on delete cascade,
  seen_on date not null,
  kind text not null check (kind in ('flood', 'heat', 'wind', 'winter', 'ground', 'fire', 'other')),
  what text not null check (char_length(what) between 3 and 1000),
  via text not null default 'site' check (char_length(via) <= 60),
  recorded_seq integer,
  created_at timestamptz not null default now()
);
create index if not exists house_observations_order_idx on public.house_observations (order_id, created_at desc);

alter table public.house_projects enable row level security;
alter table public.house_observations enable row level security;

drop policy if exists "house_projects_self_read" on public.house_projects;
create policy "house_projects_self_read" on public.house_projects
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "house_observations_self_read" on public.house_observations;
create policy "house_observations_self_read" on public.house_observations
  for select to authenticated using ((select auth.uid()) = user_id);

-- Only for the household's own delivered house, never already marked as recorded or removed.
drop policy if exists "house_projects_self_insert" on public.house_projects;
create policy "house_projects_self_insert" on public.house_projects
  for insert to authenticated with check (
    (select auth.uid()) = user_id and removed_on is null and recorded_seq is null
    and exists (select 1 from public.report_orders o where o.id = order_id and o.user_id = (select auth.uid()) and o.status = 'delivered')
  );
drop policy if exists "house_observations_self_insert" on public.house_observations;
create policy "house_observations_self_insert" on public.house_observations
  for insert to authenticated with check (
    (select auth.uid()) = user_id and recorded_seq is null
    and exists (select 1 from public.report_orders o where o.id = order_id and o.user_id = (select auth.uid()) and o.status = 'delivered')
  );

-- The funnel counts a note added (src/lib/funnel/events.ts "home_note"): one more allowed event name.
do $$
begin
  if to_regclass('public.funnel_events') is not null then
    alter table public.funnel_events drop constraint if exists funnel_events_event_check;
    alter table public.funnel_events add constraint funnel_events_event_check check (event in (
      'visit', 'address_check', 'coverage_check', 'lead', 'checkout_start',
      'waitlist_join', 'survey_open', 'email_sent', 'home_note'
    ));
  end if;
end $$;
