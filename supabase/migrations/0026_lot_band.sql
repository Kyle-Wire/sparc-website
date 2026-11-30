-- Lot size bands (Kyle, 30 November 2026, decision card in the thread "Crop
-- reports to the buyer's house"; CHI decision D85).
--
-- Up to 2 acres is the normal report. 2 to 20 acres is the report plus $100;
-- 20 to 100 acres is plus $300; over 100 acres is not sold. The fees live in
-- src/lib/payments/catalog.ts (LOT_BANDS); this file stores what each order chose.
--
-- report_orders.lot_band       the band the buyer chose at order.
-- report_orders.lot_fee_cents  the lot fee charged at delivery (the band's fee
--                              once Kyle has confirmed the lot), null before
--                              delivery. The pay link after a declined card
--                              reads it. Never more than the chosen band's fee.

alter table public.report_orders
  add column if not exists lot_band text not null default 'standard'
    check (lot_band in ('standard', 'large', 'estate')),
  add column if not exists lot_fee_cents int check (lot_fee_cents is null or lot_fee_cents >= 0);

create index if not exists report_orders_lot_band_idx on public.report_orders (lot_band, created_at) where lot_band <> 'standard';
