-- Share links for a delivered house report (thread "Make reports easy to share",
-- 29 Nov 2026; Kyle approved view-only links the buyer can turn off, plus a
-- one-page summary). See src/lib/share/.
--
-- A link is /s/<token>. The token is the row's id plus an HMAC of it under the
-- server's SHARE_LINK_SECRET (src/lib/share/token.ts), so this table holds no
-- secret: reading it opens nothing. A link works only while
--   * it is not turned off (revoked_at is null),
--   * it has not run out (expires_at in the future), and
--   * its order is still delivered (a refund or a deleted account ends it).
--
-- The buyer reads their own rows. Every write goes through the two functions
-- below, called by the server with the service role after it has checked the
-- buyer's session.

create table if not exists public.report_shares (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.report_orders(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  audience text not null default 'other'
    check (audience in ('partner', 'family', 'agent', 'insurer', 'contractor', 'other')),
  recipient text check (recipient is null or char_length(recipient) <= 60),
  note text check (note is null or char_length(note) <= 300),
  -- Show which house it is: the street address, and the house marked on pictures.
  show_house boolean not null default false,
  -- Let them download the full report. The report names the house, so only with show_house.
  allow_full boolean not null default false,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  view_count int not null default 0,
  last_viewed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint report_shares_full_needs_house check (not allow_full or show_house),
  constraint report_shares_expiry_sane check (expires_at > created_at and expires_at <= created_at + interval '400 days')
);
create index if not exists report_shares_order_idx on public.report_shares (order_id, created_at desc);
create index if not exists report_shares_user_idx on public.report_shares (user_id);

alter table public.report_shares enable row level security;
drop policy if exists "report_shares_self_read" on public.report_shares;
create policy "report_shares_self_read" on public.report_shares
  for select to authenticated using ((select auth.uid()) = user_id);
revoke insert, update, delete on public.report_shares from anon, authenticated;

-- Make a link. Checks, under a lock on the order, that the order is the
-- buyer's and delivered, and that the house has fewer than 20 live links.
-- Returns the new id, or a word saying why not.
create or replace function public.create_report_share(
  p_user_id uuid,
  p_order_id uuid,
  p_audience text,
  p_recipient text,
  p_note text,
  p_show_house boolean,
  p_allow_full boolean,
  p_days int
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  o public.report_orders%rowtype;
  v_live int;
  v_id uuid;
begin
  select * into o from public.report_orders where id = p_order_id for update;
  if not found or o.user_id <> p_user_id then return 'not_found'; end if;
  if o.status <> 'delivered' then return 'not_delivered'; end if;
  if p_days not in (7, 30, 90, 365) then return 'bad_days'; end if;
  select count(*) into v_live from public.report_shares
   where order_id = o.id and revoked_at is null and expires_at > now();
  if v_live >= 20 then return 'too_many'; end if;
  insert into public.report_shares (order_id, user_id, audience, recipient, note, show_house, allow_full, expires_at)
  values (o.id, o.user_id, p_audience, nullif(p_recipient, ''), nullif(p_note, ''), p_show_house,
          p_allow_full and p_show_house, now() + make_interval(days => p_days))
  returning id into v_id;
  return v_id::text;
end $$;
revoke all on function public.create_report_share(uuid, uuid, text, text, text, boolean, boolean, int)
  from public, anon, authenticated;

-- Open a link: the share and what the page needs from its order, or no row if
-- the link is off, has run out, or its order is no longer delivered. Counts
-- the visit when p_count is true (not for the buyer's own preview).
create or replace function public.open_report_share(p_id uuid, p_count boolean default true)
returns table (
  id uuid, order_id uuid, user_id uuid, audience text, recipient text, note text,
  show_house boolean, allow_full boolean, expires_at timestamptz,
  address text, report_path text, delivered_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_count then
    update public.report_shares s
       set view_count = s.view_count + 1, last_viewed_at = now()
     where s.id = p_id and s.revoked_at is null and s.expires_at > now();
  end if;
  return query
    select s.id, s.order_id, s.user_id, s.audience, s.recipient, s.note,
           s.show_house, s.allow_full, s.expires_at,
           o.address, o.report_path, o.delivered_at
      from public.report_shares s
      join public.report_orders o on o.id = s.order_id
     where s.id = p_id
       and s.revoked_at is null
       and s.expires_at > now()
       and o.status = 'delivered'
       and o.user_id = s.user_id;
end $$;
revoke all on function public.open_report_share(uuid, boolean) from public, anon, authenticated;
