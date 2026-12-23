-- Order dates: sellers choose the dates (and time slots) customers can pick
-- for scheduled products, with an optional cut-off. Server only (RLS on, no
-- policies): sellers save through /api/fulfilment-settings. Safe to re-run.

begin;

alter table public.store_fulfillment_settings add column if not exists available_dates date[] not null default '{}';
alter table public.store_fulfillment_settings add column if not exists time_slots text[] not null default '{}';
alter table public.store_fulfillment_settings alter column calendar_enabled set default false;
alter table public.store_fulfillment_settings alter column cutoff_days set default 0;

alter table public.store_fulfillment_settings enable row level security;
revoke all on public.store_fulfillment_settings from anon, authenticated;

commit;
