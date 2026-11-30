-- Funnel counts and the buyer survey.
--
-- Kyle, 29 November 2026: "funnel analytics (visits, address checks,
-- purchases, refunds) and a simple post-report survey, so we know what to
-- fix." Read on his phone at /hq.
--
-- funnel_events   one row per counted moment: a page view, an address
--                 search, a coverage check, a checkout start, a waitlist join.
--                 No cookie, no account id, no address, no IP. `visitor` is a
--                 16-character hash of (IP, browser, day) keyed with a server
--                 secret (src/lib/funnel/track.ts), so one person on one day
--                 counts once, and the same person on two days cannot be
--                 linked. Rows older than 400 days are deleted
--                 (prune_funnel_events, run when /hq is opened).
--                 Purchases and refunds are NOT copied here: they are read
--                 from report_orders, which is the record of truth.
-- report_surveys  one row per delivered order: the buyer's answers to the
--                 post-report survey (/report/survey/<order>). Answering
--                 again replaces the row. A quote goes on the site only with
--                 quote_ok and the exact text (business/17-reviews-and-consent.md).
--
-- Nothing here is readable from the browser: row level security is on with
-- no policies, so only the service role (the server) reads or writes.
-- Numbered 0019 in the merge order 93, 94, 96, 97, 99, 100, 101; it depends only
-- on 0007 (report_orders).

create table if not exists public.funnel_events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  event text not null check (event in (
    'visit', 'address_check', 'coverage_check', 'lead', 'checkout_start',
    'waitlist_join', 'survey_open', 'email_sent'
  )),
  -- The page, without query string or anything after a place slug's block.
  path text check (path is null or length(path) <= 200),
  -- Where the visit came from: 'direct', a referrer host such as 'google.com',
  -- or a utm_source such as 'partner'. Never the full referring URL.
  source text check (source is null or length(source) <= 80),
  visitor text check (visitor is null or visitor ~ '^[0-9a-f]{16}$'),
  -- Small facts about the moment, e.g. {"found": true} or {"verdict": "yes"}.
  props jsonb not null default '{}'::jsonb check (pg_column_size(props) <= 1024)
);
create index if not exists funnel_events_at on public.funnel_events (at);
create index if not exists funnel_events_event_at on public.funnel_events (event, at);
alter table public.funnel_events enable row level security;

-- Counts per New York day and event, plus distinct visitors, since p_since.
create or replace function public.funnel_daily(p_since timestamptz)
returns table (day date, event text, n int, visitors int)
language sql stable
set search_path = public
as $$
  select (e.at at time zone 'America/New_York')::date as day,
         e.event,
         count(*)::int as n,
         count(distinct e.visitor)::int as visitors
  from public.funnel_events e
  where e.at >= p_since
  group by 1, 2
  order by 1, 2;
$$;

-- The pages people saw and where they came from, since p_since.
create or replace function public.funnel_top(p_since timestamptz, p_limit int default 12)
returns table (kind text, label text, n int, visitors int)
language sql stable
set search_path = public
as $$
  (select 'path'::text, e.path, count(*)::int, count(distinct e.visitor)::int
     from public.funnel_events e
    where e.at >= p_since and e.event = 'visit' and e.path is not null
    group by e.path order by 4 desc, 3 desc limit p_limit)
  union all
  (select 'source'::text, coalesce(e.source, 'direct'), count(*)::int, count(distinct e.visitor)::int
     from public.funnel_events e
    where e.at >= p_since and e.event = 'visit'
    group by 2 order by 4 desc, 3 desc limit p_limit);
$$;

-- Visitors to one page, summed over New York days (one person per day once).
create or replace function public.funnel_path_visitors(p_since timestamptz, p_path text)
returns int
language sql stable
set search_path = public
as $$
  select coalesce(sum(v), 0)::int from (
    select count(distinct e.visitor) as v
    from public.funnel_events e
    where e.at >= p_since and e.event = 'visit' and e.path = p_path
    group by (e.at at time zone 'America/New_York')::date
  ) d;
$$;

-- How the small facts split, e.g. address_check found=true/false, since p_since.
create or replace function public.funnel_facets(p_since timestamptz)
returns table (event text, key text, value text, n int)
language sql stable
set search_path = public
as $$
  select e.event, p.key, p.value, count(*)::int
  from public.funnel_events e, jsonb_each_text(e.props) p
  where e.at >= p_since
  group by 1, 2, 3;
$$;

create or replace function public.prune_funnel_events()
returns int
language sql
set search_path = public
as $$
  with gone as (delete from public.funnel_events where at < now() - interval '400 days' returning 1)
  select count(*)::int from gone;
$$;

revoke all on function public.funnel_daily(timestamptz) from public, anon, authenticated;
revoke all on function public.funnel_top(timestamptz, int) from public, anon, authenticated;
revoke all on function public.funnel_path_visitors(timestamptz, text) from public, anon, authenticated;
revoke all on function public.funnel_facets(timestamptz) from public, anon, authenticated;
revoke all on function public.prune_funnel_events() from public, anon, authenticated;

create table if not exists public.report_surveys (
  order_id uuid primary key references public.report_orders(id) on delete cascade,
  -- How useful was the report? 1 (not at all) to 5 (very).
  useful smallint not null check (useful between 1 and 5),
  -- How likely to recommend us to a friend buying a home? 0 to 10.
  recommend smallint check (recommend is null or recommend between 0 and 10),
  -- Did it change a question asked or a decision made?
  changed text check (changed is null or changed in ('asked', 'decided', 'both', 'no', 'not_yet')),
  -- What would you have paid?
  price_band text check (price_band is null or price_band in ('under_50', '50_99', '100_149', '150_249', '250_plus')),
  unclear text check (unclear is null or length(unclear) <= 2000),
  who_else text check (who_else is null or length(who_else) <= 1000),
  anything_else text check (anything_else is null or length(anything_else) <= 2000),
  quote_ok boolean not null default false,
  quote_name text check (quote_name is null or length(quote_name) <= 60),
  quote_city text check (quote_city is null or length(quote_city) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists report_surveys_created on public.report_surveys (created_at);
alter table public.report_surveys enable row level security;
