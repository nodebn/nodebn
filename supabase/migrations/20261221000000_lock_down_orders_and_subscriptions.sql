-- Lock down tables that anyone with the public (anon) key could write to.
--
-- The website's server code uses the service-role key, which bypasses row
-- level security, so none of the policies removed here are needed by the app.
-- Safe to run more than once.

begin;

-- 1. Orders and order items: only the server may create them.
--    Removes policies such as "Anyone can create orders" (WITH CHECK true).
do $$
declare r record;
begin
  for r in
    select tablename, policyname from pg_policies
    where schemaname = 'public'
      and tablename in ('orders', 'order_items')
      and (cmd = 'INSERT' or (cmd = 'ALL' and (coalesce(qual, '') = 'true' or coalesce(with_check, '') = 'true')))
  loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
    raise notice 'Dropped policy % on %', r.policyname, r.tablename;
  end loop;
end $$;

alter table public.orders enable row level security;
alter table public.order_items enable row level security;
revoke insert on public.orders, public.order_items from anon, authenticated;

-- 2. Subscriptions: sellers may read their own plan but not change it.
--    Before, a logged-in seller could set their own plan to 'enterprise'.
do $$
declare r record;
begin
  for r in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'subscriptions'
      and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')
  loop
    execute format('drop policy %I on public.subscriptions', r.policyname);
    raise notice 'Dropped policy % on subscriptions', r.policyname;
  end loop;
end $$;

alter table public.subscriptions enable row level security;
drop policy if exists "subscriptions_select_own" on public.subscriptions;
create policy "subscriptions_select_own"
  on public.subscriptions for select
  to authenticated
  using (user_id = auth.uid());
revoke insert, update, delete on public.subscriptions from anon, authenticated;

-- 3. Seller verification tokens: server only.
--    RLS was disabled, so anyone could read every token through the API.
alter table public.seller_verification_tokens enable row level security;
revoke all on public.seller_verification_tokens from anon, authenticated;

-- 4. Order and stock functions: server only.
--    create_order_bypass_rls is SECURITY DEFINER, so anyone could call it
--    directly to create orders with any total.
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as fn from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('create_order_bypass_rls', 'decrement_product_stock', 'decrement_variant_stock',
                        'debug_decrement_variant_stock', 'decrement_scheduled_stock', 'expire_subscriptions')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', r.fn);
    execute format('grant execute on function %s to service_role', r.fn);
    raise notice 'Restricted %', r.fn;
  end loop;
end $$;

commit;
