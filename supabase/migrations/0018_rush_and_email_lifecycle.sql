-- Rush orders and the buyer email lifecycle.
--
-- Kyle, 29 November 2026 (decision card, thread "Set turnaround promise and
-- buyer emails"): the report within 5 working days (was 10), or within 2
-- working days for $99 more, at most 2 rush orders in any seven days, and the
-- rush fee dropped if we are late. Numbers live in src/lib/payments/catalog.ts
-- (REPORT.deliveryDays, RUSH); this file only stores what each order chose.
--
-- Numbered 0015 because the referral thread holds 0014 (partners). Either may
-- be applied first: neither touches the other's columns.
--
-- report_orders.rush            the buyer chose rush at order.
-- report_orders.rush_fee_cents  the rush fee charged at delivery: RUSH.priceCents
--                               when on time, 0 when late (dropped), null before
--                               delivery and for standard orders. The pay link
--                               after a declined card reads it.
-- email_log                     every lifecycle email sent, once per key
--                               (src/lib/email/lifecycle.ts). The sender skips
--                               a key already here, so a rerun or two crons
--                               never send twice. Service role only.
-- profiles.email_lifecycle_opt_out
--                               the buyer used the unsubscribe link: no check-in,
--                               referral ask or "updates end soon" note. Order,
--                               delivery, late, payment and correction emails
--                               still go: they are about something they bought.

alter table public.report_orders
  add column if not exists rush boolean not null default false,
  add column if not exists rush_fee_cents int check (rush_fee_cents is null or rush_fee_cents >= 0);

create index if not exists report_orders_rush_idx on public.report_orders (rush, created_at) where rush;

create table if not exists public.email_log (
  key text primary key check (length(key) between 3 and 200),
  kind text not null check (length(kind) between 2 and 60),
  order_id uuid references public.report_orders (id) on delete set null,
  user_id uuid references auth.users (id) on delete cascade,
  provider_id text,
  test_mode boolean not null default false,
  sent_at timestamptz not null default now()
);
create index if not exists email_log_order_idx on public.email_log (order_id, kind);
alter table public.email_log enable row level security;
-- No policies: only the service role reads or writes.

alter table public.profiles
  add column if not exists email_lifecycle_opt_out boolean not null default false;
