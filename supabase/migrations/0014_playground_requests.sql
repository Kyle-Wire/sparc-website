-- The home playground (thread "Build the home playground for buyers", Kyle
-- 29 Nov 2026). A buyer picks projects for their house; projects a model can
-- test but hasn't run yet are asked for here, and run with the house's next
-- update (free for the first 12 months). The runner reads this table with the
-- service role and marks each row as it goes.
--
-- New table only; touches nothing that exists. Safe to run more than once.

create table if not exists public.playground_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  order_id uuid not null references public.report_orders(id) on delete cascade,
  projects text[] not null check (cardinality(projects) between 1 and 12),
  status text not null default 'asked' check (status in ('asked', 'running', 'done', 'declined')),
  status_note text check (status_note is null or char_length(status_note) <= 300),
  created_at timestamptz not null default now(),
  done_at timestamptz
);

create index if not exists playground_requests_order_idx on public.playground_requests (order_id, created_at desc);

alter table public.playground_requests enable row level security;

drop policy if exists "playground_requests_self_read" on public.playground_requests;
create policy "playground_requests_self_read" on public.playground_requests
  for select to authenticated using ((select auth.uid()) = user_id);

-- A buyer may ask only for their own delivered house, and only as 'asked'.
drop policy if exists "playground_requests_self_insert" on public.playground_requests;
create policy "playground_requests_self_insert" on public.playground_requests
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and status = 'asked'
    and exists (
      select 1 from public.report_orders o
      where o.id = order_id and o.user_id = (select auth.uid()) and o.status = 'delivered'
    )
  );
