-- Online payments (Pocket Pay), per store. Off for every store unless a
-- NodeBN admin connects and switches it on. Only the server (service role)
-- reads or writes these tables: no public policies.

-- A store's payment gateway connection. Keys are encrypted by the app
-- (AES-256-GCM) before they are saved; only the last 4 characters of the
-- API key are kept readable, to show which key is connected.
create table if not exists public.store_payment_gateways (
  store_id uuid primary key references public.stores(id) on delete cascade,
  provider text not null default 'pocket' check (provider in ('pocket')),
  enabled boolean not null default false,
  mode text not null default 'test' check (mode in ('test', 'live')),
  api_key_enc text not null,
  salt_enc text not null,
  key_hint text,
  verified_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.store_payment_gateways enable row level security;

-- One online payment attempt for an order.
create table if not exists public.payment_sessions (
  order_id uuid primary key references public.orders(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  provider text not null default 'pocket',
  mode text not null check (mode in ('test', 'live')),
  provider_order_id bigint,
  order_ref text,
  success_indicator_hash text,
  amount_cents integer not null check (amount_cents > 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'expired')),
  payment_url text,
  status_detail jsonb,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists payment_sessions_pending_idx on public.payment_sessions (created_at) where status = 'pending';
alter table public.payment_sessions enable row level security;
