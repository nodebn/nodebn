-- What a preview store shows at checkout: its delivery options and the banks
-- it accepts. Example only: previews never show account numbers and can't
-- take orders. Delivery options carry over to the real store when kept.
alter table public.store_previews
  add column if not exists delivery_options jsonb not null default '[]'::jsonb
    check (jsonb_typeof(delivery_options) = 'array' and jsonb_array_length(delivery_options) <= 6),
  add column if not exists banks text[] not null default '{}'
    check (cardinality(banks) <= 8);
