-- Homes only (Kyle, 30 Nov 2026): "if a person or lets say a university tries
-- to be sneaky and run the program for the whole school, we need to have a
-- way to block that ... sorry, we only support residential properties at this
-- moment, inquire for more info."
--
-- report_orders.use_check  What OpenStreetMap says is at the address when the
--                          order came in (src/lib/coverage/use.ts):
--                          {kind, reason, tag}. kind is home | unclear |
--                          unmapped | not_checked (a clear not_home is refused
--                          before the row is written). Tags and words only,
--                          never geometry. The order runner flags "unclear"
--                          for Kyle's review.
--
-- project_inquiries        Notes from the "We only cover homes right now"
--                          form: a campus, school, firm or landlord with a
--                          project, or someone saying the map is wrong and it
--                          is a home. The rounded block only, never the
--                          street address. Kyle writes back by hand.
--
-- Row level security is on with no policies: only the service role (the
-- server) can read or write. The privacy page says so.

alter table public.report_orders add column if not exists use_check jsonb
  check (use_check is null or (jsonb_typeof(use_check) = 'object' and use_check ->> 'kind' in ('home', 'not_home', 'unclear', 'unmapped', 'not_checked')));

create table if not exists public.project_inquiries (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('project', 'home')),
  email text not null check (email = lower(email) and length(email) between 3 and 320 and position('@' in email) > 1),
  name text check (name is null or length(name) <= 200),
  organization text check (organization is null or length(organization) <= 200),
  message text not null check (length(message) between 2 and 2000),
  place_slug text check (place_slug is null or place_slug ~ '^-?\d{1,2}\.\d{3},-?\d{1,3}\.\d{3}$'),
  use_tag text check (use_tag is null or length(use_tag) <= 80),
  -- Kyle's own bookkeeping: when he answered.
  answered_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists project_inquiries_open on public.project_inquiries (created_at desc) where answered_at is null;
alter table public.project_inquiries enable row level security;
