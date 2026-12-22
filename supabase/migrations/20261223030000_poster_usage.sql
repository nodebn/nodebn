-- Story posters: Free plans get one a week. Server only. Safe to re-run.
begin;

create table if not exists public.poster_usage (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  style text not null,
  created_at timestamptz not null default now()
);
create index if not exists poster_usage_store_created_idx on public.poster_usage(store_id, created_at desc);

alter table public.poster_usage enable row level security;
revoke all on public.poster_usage from anon, authenticated;

commit;
