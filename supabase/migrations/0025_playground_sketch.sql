-- Sketched projects (Kyle, 30 Nov 2026): a buyer draws a French drain, a rain
-- garden, a tree, a fence or a cool roof on their lot, with typical numbers or
-- their own. The request keeps what they drew and each model's input made from
-- it (src/lib/playground/sketch.ts: { sketch, models }), so the runner puts the
-- sketch on the ground as drawn.
--
-- Needs 0017. Adds one nullable column; nothing existing changes. Safe to run
-- more than once.

alter table public.playground_requests add column if not exists design jsonb;

alter table public.playground_requests drop constraint if exists playground_requests_design_check;
alter table public.playground_requests add constraint playground_requests_design_check
  check (design is null or (jsonb_typeof(design) = 'object' and pg_column_size(design) <= 65536));
