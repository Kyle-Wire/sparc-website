-- The free address check's email opt-in (Kyle, 29 Nov 2026: a free check
-- that says whether we cover the house, and turns visitors into leads).
--
-- coverage_leads  one row per email. What we keep is the least that lets us
--                 keep our word to the person: the email, the rounded block
--                 (about 110 m by 85 m, the same slug the site's URLs carry),
--                 the check's answer, and whether they asked to hear when
--                 reports open or reach their area. Never the street address:
--                 the check is run on the block, so the address is never sent
--                 here.
--
-- Two kinds of email can follow, and the person picks:
--   * the check's result, once, because they asked for it (always);
--   * one note when reports open to them, or when we can cover a place we
--     could not, only if `wants_updates` is true. Nothing else.
-- Every email carries a "forget my email" link (unsubscribe_token), which
-- deletes the row. unsubscribed_at is there for a later admin tool that stops
-- the follow-up without deleting; the site itself deletes.
--
-- Row level security is on with no policies: only the service role (the
-- server) can read or write. The privacy page says so.

create table if not exists public.coverage_leads (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email) and length(email) between 3 and 320 and position('@' in email) > 1),
  place_slug text check (place_slug is null or place_slug ~ '^-?\d{1,2}\.\d{3},-?\d{1,3}\.\d{3}$'),
  verdict text check (verdict is null or verdict in ('yes', 'new_place', 'unknown', 'no')),
  wants_updates boolean not null default false,
  -- The words they agreed to, so a later reword cannot change what they said yes to.
  consent_text text,
  unsubscribe_token uuid not null default gen_random_uuid() unique,
  unsubscribed_at timestamptz,
  -- Set when the one follow-up has gone, so it is never sent twice.
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists coverage_leads_followup on public.coverage_leads (verdict, wants_updates) where unsubscribed_at is null;
alter table public.coverage_leads enable row level security;
