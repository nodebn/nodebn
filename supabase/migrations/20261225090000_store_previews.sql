-- Private "preview stores" that NodeBN builds from a seller's catalog to show
-- them before they sign up. Kept apart from real stores, so previews never
-- appear on Discover, the homepage, search or checkout. Only the server
-- (service role) reads or writes these tables; there are no public policies.

create table if not exists public.store_previews (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null check (char_length(name) between 2 and 60),
  category text,
  logo_url text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  views integer not null default 0,
  last_viewed_at timestamptz,
  accepted_at timestamptz,
  accepted_store_id uuid references public.stores(id) on delete set null
);

create table if not exists public.preview_products (
  id uuid primary key default gen_random_uuid(),
  preview_id uuid not null references public.store_previews(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  price_cents integer not null default 0 check (price_cents >= 0),
  description text,
  image_url text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists preview_products_preview_idx on public.preview_products (preview_id, sort_order);
create index if not exists store_previews_expires_idx on public.store_previews (expires_at) where accepted_at is null;

alter table public.store_previews enable row level security;
alter table public.preview_products enable row level security;

-- Counts a visit without a read-then-write race.
create or replace function public.count_preview_view(p_code text)
returns void
language sql
security definer
set search_path = public
as $$
  update store_previews set views = views + 1, last_viewed_at = now()
  where code = p_code and accepted_at is null and expires_at > now();
$$;
revoke all on function public.count_preview_view(text) from public, anon, authenticated;
