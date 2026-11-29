-- 0022: running the order book like a business (back-end review, 29 November 2026).
--
-- Numbered 0022 because unmerged branches hold 0015 to 0021. Nothing here
-- touches their tables or columns, so any order of applying works, but apply
-- it after them where you can: the column grants below (W19) are computed
-- from the columns that exist when this runs. A later migration that adds a
-- column the buyer's own pages read calls public.grant_buyer_order_columns().
--
-- Safe to run twice.
--
--   W2   report_orders.pay_session_id: the open pay-link Checkout Session, so
--        the deliver step and a cancel can expire it before charging again.
--   W5   (code only) deliver looks for a payment Stripe already took.
--   W7   report_orders.user_id may be null: a closed account's paid orders
--        stay (amounts, tax, payment ids) with the person detached;
--        erase_after says when the address, house facts and files go.
--   W8   report_capacity_used(since, statuses, include_test): test orders do
--        not fill a live week. The order route stamps test_mode at insert.
--   W9   request_counts + hit_request_count(): a per-IP counter in the
--        database (the IP is hashed with a server secret before it gets here).
--   W4   ops_alerts + ops_alert_due(): one alert email per key per window.
--   W11  apply_payment_event learns partial refunds and disputes, each
--        recorded once in payment_events like every other event.
--   W18  claim_report_capacity(): the weekly cap is checked and the place
--        taken under one lock, and a card page opened in the last hour counts.
--   W19  the buyer can read their own orders but not needs_review or the
--        provider's ids (column grants).
--   W12  schema_marks: each migration from here on records itself, for
--        `npm run db:status`.

-- ---------------------------------------------------------------- columns
alter table public.report_orders
  add column if not exists pay_session_id text,             -- Stripe: the open pay-link Checkout Session (cs_…)
  add column if not exists cap_claimed_at timestamptz,      -- when this order took a place in the week (W18)
  add column if not exists amount_refunded_cents int check (amount_refunded_cents is null or amount_refunded_cents >= 0),
  add column if not exists dispute_status text,             -- null, or the latest dispute state: open, won, lost, funds_withdrawn …
  add column if not exists purged_at timestamptz,           -- buyer details removed (housekeeping or account closed)
  add column if not exists stripe_customer_deleted_at timestamptz,
  add column if not exists former_user_id uuid,             -- set when the account closed; for file paths until erase_after
  add column if not exists erase_after timestamptz;         -- a detached paid order keeps its details until then (disputes)

alter table public.report_orders alter column user_id drop not null;
-- An order with no user is only ever a paid order whose account was closed.
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'report_orders_detached_only_paid') then
    alter table public.report_orders add constraint report_orders_detached_only_paid
      check (user_id is not null or (former_user_id is not null and status in ('delivered', 'refunded')));
  end if;
end $$;

create index if not exists report_orders_housekeeping_idx on public.report_orders (status, updated_at) where purged_at is null;
create index if not exists report_orders_cap_idx on public.report_orders (cap_claimed_at) where cap_claimed_at is not null;

-- ---------------------------------------------------------------- W12 marks
create table if not exists public.schema_marks (
  migration text primary key,
  applied_at timestamptz not null default now()
);
alter table public.schema_marks enable row level security;
-- No policies: the service role reads it (scripts/db-status.ts).

-- ---------------------------------------------------------------- W8 + W18 capacity
-- The 0012 two-argument form stays for older callers; this one leaves test
-- orders out unless asked, and counts card pages opened in the last hour.
create or replace function public.report_capacity_used(p_since timestamptz, p_statuses text[], p_include_test boolean)
returns table (orders int, held int)
language sql stable
set search_path = public
as $$
  select
    (select count(*) from public.report_orders o
       where (p_include_test or o.test_mode is not true)
         and ((o.status = any (p_statuses) and o.created_at >= p_since)
              or (o.status = 'awaiting_card' and o.cap_claimed_at >= now() - interval '1 hour')))::int,
    (select count(*) from public.report_waitlist w
       where w.status = 'invited' and w.invite_expires_at > now()
         and not exists (select 1 from public.report_orders o
                          where o.id = w.order_id
                            and (o.status = any (p_statuses)
                                 or (o.status = 'awaiting_card' and o.cap_claimed_at >= now() - interval '1 hour'))))::int
$$;

-- Take a place in the week for an order just written, or say the week is
-- full. Serialised by an advisory lock held to the end of the transaction, so
-- two buyers at the last place cannot both get it. p_skip_cap: the buyer holds
-- a waitlist invite (their place is already counted as held).
create or replace function public.claim_report_capacity(
  p_order_id uuid, p_cap int, p_since timestamptz, p_statuses text[], p_include_test boolean, p_skip_cap boolean default false
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  used int;
  held int;
begin
  perform pg_advisory_xact_lock(hashtext('report_capacity'));
  if not p_skip_cap and p_cap is not null then
    select u.orders, u.held into used, held from public.report_capacity_used(p_since, p_statuses, p_include_test) u;
    if used + held >= p_cap then
      return false;
    end if;
  end if;
  update public.report_orders set cap_claimed_at = now() where id = p_order_id and cap_claimed_at is null;
  return true;
end $$;

-- ---------------------------------------------------------------- W9 counter
create table if not exists public.request_counts (
  bucket text not null check (length(bucket) between 1 and 40),
  key_hash text not null check (length(key_hash) between 16 and 128),
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (bucket, key_hash, window_start)
);
alter table public.request_counts enable row level security;

-- Count one request and say whether it is within p_limit for the window.
create or replace function public.hit_request_count(p_bucket text, p_key_hash text, p_window_seconds int, p_limit int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  n int;
begin
  insert into public.request_counts as r (bucket, key_hash, window_start, hits)
  values (p_bucket, p_key_hash, w, 1)
  on conflict (bucket, key_hash, window_start) do update set hits = r.hits + 1
  returning hits into n;
  return n <= p_limit;
end $$;

-- ---------------------------------------------------------------- W4 alerts
create table if not exists public.ops_alerts (
  key text primary key check (length(key) between 1 and 200),
  last_sent_at timestamptz not null,
  times int not null default 1
);
alter table public.ops_alerts enable row level security;

-- True when the alert under p_key may go now (none in the last p_hours), and
-- records it. False means one went recently: count it and stay quiet.
create or replace function public.ops_alert_due(p_key text, p_hours int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  last timestamptz;
begin
  select last_sent_at into last from public.ops_alerts where key = p_key for update;
  if last is null then
    insert into public.ops_alerts (key, last_sent_at) values (p_key, now())
      on conflict (key) do nothing;
    return found;
  end if;
  if last > now() - make_interval(hours => p_hours) then
    update public.ops_alerts set times = times + 1 where key = p_key;
    return false;
  end if;
  update public.ops_alerts set last_sent_at = now(), times = times + 1 where key = p_key;
  return true;
end $$;

-- ---------------------------------------------------------------- W11 events
-- 0008's function with three kinds added. Everything else is unchanged.
--   'partial_refund'   charge.refunded with refunded = false: recorded, order stays delivered.
--   'dispute'          charge.dispute.created / updated / closed / funds_*: p_error carries
--                      the dispute's state (open, won, lost, funds_withdrawn, funds_reinstated).
-- Both, like order_refunded, may arrive without our order id and are matched
-- on the payment (provider_order_id).
create or replace function public.apply_payment_event(
  p_provider text,
  p_event_key text,
  p_event_name text,
  p_kind text,
  p_order_id uuid,
  p_user_id uuid,
  p_provider_order_id text,
  p_provider_order_number text,
  p_amount_cents int,
  p_currency text,
  p_test_mode boolean,
  p_receipt_url text,
  p_customer_id text default null,
  p_setup_id text default null,
  p_error text default null
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  o public.report_orders%rowtype;
  v_outcome text;
begin
  begin
    insert into public.payment_events (provider, event_key, event_name, order_id, outcome)
    values (p_provider, p_event_key, p_event_name, null, 'pending');
  exception when unique_violation then
    return 'duplicate';
  end;

  if p_order_id is not null then
    select * into o from public.report_orders where id = p_order_id for update;
  elsif p_kind in ('order_refunded', 'partial_refund', 'dispute') then
    select * into o from public.report_orders
     where provider = p_provider and provider_order_id = p_provider_order_id for update;
  end if;

  if o.id is null then
    v_outcome := 'unknown_order';
  elsif p_user_id is not null and o.user_id is distinct from p_user_id then
    v_outcome := 'wrong_user';

  elsif p_kind = 'card_saved' then
    if o.status in ('awaiting_card', 'abandoned') then
      update public.report_orders set
        status = 'card_saved',
        provider = p_provider,
        provider_customer_id = p_customer_id,
        provider_setup_id = p_setup_id,
        provider_order_number = p_provider_order_number,
        test_mode = p_test_mode,
        card_saved_at = now(),
        updated_at = now()
      where id = o.id;
      v_outcome := 'card_saved';
    elsif o.provider_setup_id is not distinct from p_setup_id then
      v_outcome := 'duplicate';
    else
      update public.report_orders set
        needs_review = format('a second card (%s) was saved for an order already %s', p_setup_id, o.status),
        updated_at = now()
      where id = o.id;
      v_outcome := 'review';
    end if;

  elsif p_kind = 'order_paid' then
    if exists (select 1 from public.report_orders
                where provider = p_provider and provider_order_id = p_provider_order_id and id <> o.id) then
      update public.report_orders set
        needs_review = format('payment %s is already on another order', p_provider_order_id),
        updated_at = now()
      where id = o.id;
      v_outcome := 'review';
    elsif o.provider_order_id = p_provider_order_id and o.status in ('delivered', 'refunded') then
      update public.report_orders set receipt_url = coalesce(receipt_url, p_receipt_url) where id = o.id and receipt_url is null;
      v_outcome := 'duplicate';
    elsif o.status in ('charging', 'payment_failed') and o.report_path is not null then
      update public.report_orders set
        status = 'delivered',
        provider_order_id = p_provider_order_id,
        amount_paid_cents = p_amount_cents,
        currency = coalesce(upper(p_currency), currency),
        receipt_url = coalesce(p_receipt_url, receipt_url),
        test_mode = coalesce(test_mode, p_test_mode),
        charge_error = null,
        pay_session_id = null,
        needs_review = case
          when upper(coalesce(p_currency, o.currency)) <> upper(o.currency) then 'paid in another currency'
          when p_amount_cents is not null and p_amount_cents < o.price_cents then 'paid less than the price shown'
          else null end,
        paid_at = now(),
        delivered_at = now(),
        updated_at = now()
      where id = o.id;
      v_outcome := 'delivered';
    else
      update public.report_orders set
        needs_review = format('payment %s arrived while the order was %s', p_provider_order_id, o.status),
        updated_at = now()
      where id = o.id;
      v_outcome := 'review';
    end if;

  elsif p_kind = 'charge_failed' then
    if o.status = 'charging' then
      update public.report_orders set
        status = 'payment_failed',
        charge_error = left(coalesce(p_error, 'The card was declined.'), 500),
        charge_attempts = charge_attempts + 1,
        updated_at = now()
      where id = o.id;
      v_outcome := 'charge_failed';
    elsif o.status = 'payment_failed' then
      update public.report_orders set
        charge_error = left(coalesce(p_error, charge_error), 500),
        updated_at = now()
      where id = o.id;
      v_outcome := 'noted';
    else
      v_outcome := 'ignored';
    end if;

  elsif p_kind = 'order_refunded' then
    if o.status = 'refunded' then
      v_outcome := 'duplicate';
    elsif o.provider_order_id is null then
      v_outcome := 'review';
    elsif o.provider_order_id is distinct from p_provider_order_id then
      update public.report_orders set
        needs_review = format('refund for payment %s, which is not the payment on record', p_provider_order_id),
        updated_at = now()
      where id = o.id;
      v_outcome := 'review';
    else
      update public.report_orders set status = 'refunded', refunded_at = now(),
        amount_refunded_cents = coalesce(p_amount_cents, amount_refunded_cents, amount_paid_cents),
        updated_at = now() where id = o.id;
      v_outcome := 'refunded';
    end if;

  elsif p_kind = 'partial_refund' then
    if o.provider_order_id is distinct from p_provider_order_id then
      update public.report_orders set
        needs_review = format('partial refund for payment %s, which is not the payment on record', p_provider_order_id),
        updated_at = now()
      where id = o.id;
      v_outcome := 'review';
    else
      -- Stripe's amount_refunded is the running total, so a resend or a
      -- second partial refund simply lands the latest figure.
      update public.report_orders set amount_refunded_cents = greatest(coalesce(amount_refunded_cents, 0), coalesce(p_amount_cents, 0)),
        updated_at = now() where id = o.id;
      v_outcome := 'partially_refunded';
    end if;

  elsif p_kind = 'dispute' then
    if o.provider_order_id is distinct from p_provider_order_id then
      v_outcome := 'review';
    else
      update public.report_orders set
        dispute_status = left(coalesce(p_error, 'open'), 60),
        needs_review = case when coalesce(p_error, 'open') in ('won', 'funds_reinstated', 'warning_closed')
                              then case when needs_review like 'dispute %' then null else needs_review end
                            else format('dispute %s: %s', coalesce(p_provider_order_number, '?'), coalesce(p_error, 'open')) end,
        updated_at = now()
      where id = o.id;
      v_outcome := 'dispute_' || regexp_replace(lower(coalesce(p_error, 'open')), '[^a-z_]', '', 'g');
    end if;
  else
    v_outcome := 'ignored';
  end if;

  update public.payment_events
     set outcome = v_outcome,
         order_id = o.id
   where provider = p_provider and event_key = p_event_key;
  return v_outcome;
end $$;

-- ---------------------------------------------------------------- W19 columns
-- The buyer's session may read every column of their own rows except the
-- ones that are for us: why a person must look, and the provider's ids.
create or replace function public.grant_buyer_order_columns()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare cols text;
begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then return; end if;
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into cols
    from information_schema.columns
   where table_schema = 'public' and table_name = 'report_orders'
     and column_name not in ('needs_review', 'provider_customer_id', 'provider_setup_id', 'provider_order_id',
                             'provider_order_number', 'pay_session_id', 'former_user_id');
  execute 'revoke select on public.report_orders from authenticated';
  execute format('grant select (%s) on public.report_orders to authenticated', cols);
end $$;
revoke all on function public.grant_buyer_order_columns() from public;
select public.grant_buyer_order_columns();

-- ---------------------------------------------------------------- privileges
do $$
declare f text;
begin
  foreach f in array array[
    'public.report_capacity_used(timestamptz, text[], boolean)',
    'public.claim_report_capacity(uuid, int, timestamptz, text[], boolean, boolean)',
    'public.hit_request_count(text, text, int, int)',
    'public.ops_alert_due(text, int)',
    'public.apply_payment_event(text, text, text, text, uuid, uuid, text, text, int, text, boolean, text, text, text, text)'
  ] loop
    execute format('revoke all on function %s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on function %s from anon', f); end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then execute format('revoke all on function %s from authenticated', f); end if;
    if exists (select 1 from pg_roles where rolname = 'service_role') then execute format('grant execute on function %s to service_role', f); end if;
  end loop;
  foreach f in array array['public.schema_marks', 'public.request_counts', 'public.ops_alerts'] loop
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on %s from anon', f); end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then execute format('revoke all on %s from authenticated', f); end if;
  end loop;
end $$;

insert into public.schema_marks (migration) values ('0022_ops_hardening') on conflict (migration) do nothing;
