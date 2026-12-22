-- Devices that get NodeBN Admin alerts (e.g. "New store"). Server only:
-- no browser access. Each send also re-checks ADMIN_EMAILS.
-- Safe to run more than once.

begin;

create table if not exists public.admin_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

alter table public.admin_push_subscriptions enable row level security;
revoke all on public.admin_push_subscriptions from anon, authenticated;

commit;
