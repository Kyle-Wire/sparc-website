-- The language of a report (29 November 2026).
--
-- Climate Home Inspection D74 builds a Spanish copy of each report from the
-- English one with every number unchanged (tools/report/i18n.py there). The
-- buyer picks on /report/buy: 'en' is the English report, 'es' is the English
-- report plus its Spanish translation. The English copy always goes out,
-- because it is the one that governs if the two ever differ.
--
-- Delivery stores the Spanish PDF beside the English one, at
-- <user_id>/<order_id>.es.pdf (scripts/report-order.ts deliver --es=<file>),
-- and the download route serves it with ?lang=es.

alter table public.report_orders
  add column if not exists report_language text not null default 'en';
alter table public.report_orders
  drop constraint if exists report_orders_report_language_check;
alter table public.report_orders
  add constraint report_orders_report_language_check check (report_language in ('en', 'es'));

comment on column public.report_orders.report_language is
  'en: English report. es: English report plus its Spanish translation (CHI D74).';
