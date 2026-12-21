-- Push notifications for shoppers: updates about one order.
-- A shopper's device is linked to a single order, without an account.
-- Server-only, like push_subscriptions. Rows are deleted when the order is
-- fulfilled or cancelled, and old ones are cleaned up after 30 days.

begin;

create table if not exists public.order_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now(),
  unique (order_id, endpoint)
);
create index if not exists order_push_subscriptions_order_id_idx on public.order_push_subscriptions(order_id);

alter table public.order_push_subscriptions enable row level security;
revoke all on public.order_push_subscriptions from anon, authenticated;

commit;
