-- The partner program (thread "Build a referral partner program", 29 Nov 2026;
-- plan: docs/partners.md).
--
-- Agents, home inspectors, mortgage brokers and insurance agents can send their
-- clients to SPARC Labs with a link of their own, /r/<code>. We pay them
-- nothing, in money or in kind: federal mortgage law (RESPA, Regulation X,
-- 12 CFR 1024.14) bans any "thing of value" for referring settlement-service
-- business, and inspections are on its list. So these tables only remember who
-- sent a buyer, for our own counts and, when the buyer agrees, so the partner
-- can be told the report is ready. Nothing here pays, credits or ranks anyone.
--
-- 1. public.partners: one row per person who applied on /partners. A row starts
--    'applied'; Kyle approves it with scripts/partners.ts, which gives it a
--    code. Only an 'active' partner's link sets the cookie.
-- 2. public.partner_visits: link visits counted per partner per day. A count,
--    not a log: no IP address, no user agent, no person.
-- 3. report_orders.partner_id and share_status_with_partner: which partner's
--    link the buyer came through, and whether the buyer ticked "let them know
--    when my report is ready" (status only, never the findings).
--
-- The browser reads none of it. Every read and write is the server's, with the
-- service role. Safe to run more than once.

create table if not exists public.partners (
  id uuid primary key default gen_random_uuid(),
  code text unique,                              -- lower-case letters and digits; set on approval
  status text not null default 'applied'
    check (status in ('applied', 'active', 'paused', 'declined', 'closed')),
  kind text not null
    check (kind in ('agent', 'inspector', 'lender', 'insurance', 'community', 'other')),
  name text not null check (char_length(name) between 2 and 120),
  email text not null check (email = lower(email) and char_length(email) between 5 and 320),
  organization text check (organization is null or char_length(organization) <= 160),
  licence text check (licence is null or char_length(licence) <= 80),   -- licence or member number, if they gave one
  area text check (area is null or char_length(area) <= 160),           -- where they work, in their words
  phone text check (phone is null or phone ~ '^[0-9+() .-]{7,24}$'),
  note text check (note is null or char_length(note) <= 2000),
  -- What the buyer sees on the order page when they came through this link.
  -- Off unless the partner asked for it on the form.
  show_name boolean not null default false,
  -- The partner pledge (src/lib/partners/rules.ts PLEDGE_VERSION): they ticked it
  -- on the form, and this is the version they saw.
  pledge_version text not null,
  pledged_at timestamptz not null default now(),
  -- A signed-in account with this email sees /account/partner.
  user_id uuid references auth.users(id) on delete set null,
  approved_at timestamptz,
  status_note text check (status_note is null or char_length(status_note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint partners_code_chk check (code is null or code ~ '^[a-z0-9]{4,16}$'),
  constraint partners_active_has_code check (status <> 'active' or code is not null)
);
-- One live application per email; a declined or closed one may apply again.
create unique index if not exists partners_live_email_idx
  on public.partners (email) where status in ('applied', 'active', 'paused');
create index if not exists partners_status_idx on public.partners (status, created_at);

alter table public.partners enable row level security;
revoke all on public.partners from anon, authenticated;

create table if not exists public.partner_visits (
  partner_id uuid not null references public.partners(id) on delete cascade,
  day date not null,
  visits int not null default 0 check (visits >= 0),
  primary key (partner_id, day)
);
alter table public.partner_visits enable row level security;
revoke all on public.partner_visits from anon, authenticated;

-- Count one link visit for an active partner and say whether the code is live.
-- Returns the partner's id, or null for an unknown, paused or closed code.
create or replace function public.record_partner_visit(p_code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  select id into v_id from public.partners where code = lower(p_code) and status = 'active';
  if v_id is null then
    return null;
  end if;
  insert into public.partner_visits (partner_id, day, visits)
  values (v_id, (now() at time zone 'America/New_York')::date, 1)
  on conflict (partner_id, day) do update set visits = public.partner_visits.visits + 1;
  return v_id;
end $$;
revoke all on function public.record_partner_visit(text) from public, anon, authenticated;
grant execute on function public.record_partner_visit(text) to service_role;

alter table public.report_orders
  add column if not exists partner_id uuid references public.partners(id) on delete set null,
  add column if not exists share_status_with_partner boolean not null default false;
alter table public.report_orders drop constraint if exists report_orders_share_needs_partner;
alter table public.report_orders add constraint report_orders_share_needs_partner
  check (not share_status_with_partner or partner_id is not null);
create index if not exists report_orders_partner_idx on public.report_orders (partner_id, created_at desc)
  where partner_id is not null;
