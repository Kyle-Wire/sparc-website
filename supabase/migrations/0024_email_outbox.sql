-- Buyer emails that follow an order's move go through an outbox (back-end review W3).
--
-- Before this, "your order is in", "your report is ready", "payment needed" and "we have started" were sent once,
-- after the order had already moved, and a Resend outage lost them for good (.catch(console.warn)). Now the row in
-- email_log (0018) is written first, as pending, with what is needed to send it again; it turns sent when Resend
-- accepts it. src/lib/email-outbox retries pending and failed rows from both daily crons and after each webhook,
-- with backoff, and emails the ops inbox when a row gives up after MAX_ATTEMPTS.
--
-- The recipient is not stored: a retry reads it from the buyer's account, so a changed address is followed and
-- the log holds no email addresses. Rows from before this migration read as sent.
--
-- Safe to run twice. Apply after 0023.

alter table public.email_log
  add column if not exists status text not null default 'sent',
  add column if not exists template text,
  add column if not exists props jsonb,
  add column if not exists attempts int not null default 0,
  add column if not exists last_error text,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists next_try_at timestamptz;

alter table public.email_log alter column sent_at drop not null;

do $$ begin
  alter table public.email_log add constraint email_log_status_chk check (status in ('pending', 'sent', 'failed', 'gave_up'));
exception when duplicate_object then null; end $$;

create index if not exists email_log_outbox_idx on public.email_log (next_try_at) where status in ('pending', 'failed');

insert into public.schema_marks (migration) values ('0024_email_outbox') on conflict (migration) do nothing;
