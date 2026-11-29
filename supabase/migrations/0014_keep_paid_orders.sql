-- 0014: a paid order outlives the account that placed it.
--
-- 0007 made report_orders.user_id `on delete cascade`, so deleting a user in
-- the Supabase dashboard silently erased their orders: amounts, tax, payment
-- ids and agreement times that sales-tax filings, refunds and disputes need.
-- Now deleting a user who has orders is refused; close an account by
-- anonymising it (email and name in auth.users) instead, and purge buyer
-- details on the order rows by an explicit, logged step.
--
-- Safe to run twice.
do $$
declare c text;
begin
  select conname into c
    from pg_constraint
   where conrelid = 'public.report_orders'::regclass
     and contype = 'f'
     and confrelid = 'auth.users'::regclass
     and confdeltype = 'c'
   limit 1;
  if c is not null then
    execute format('alter table public.report_orders drop constraint %I', c);
    alter table public.report_orders
      add constraint report_orders_user_id_fkey
      foreign key (user_id) references auth.users(id) on delete restrict;
  end if;
end $$;
