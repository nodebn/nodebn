-- Real archive for orders, and returning stock when orders are cancelled.
-- Safe to run more than once.

begin;

-- Archived orders are hidden from the seller's order lists, nothing else changes.
alter table public.orders add column if not exists archived_at timestamptz;

-- What happened to this order's stock:
--   'taken'     items were taken from stock at checkout
--   'returned'  items were put back (the order was cancelled)
--   'untracked' leave stock alone (orders cancelled before this change, whose
--               stock was never returned)
alter table public.orders add column if not exists stock_state text not null default 'taken';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'orders_stock_state_check') then
    alter table public.orders add constraint orders_stock_state_check
      check (stock_state in ('taken', 'returned', 'untracked'));
  end if;
end $$;
-- Only on the first run: earlier cancellations never returned stock.
update public.orders set stock_state = 'untracked'
where status = 'cancelled' and stock_state = 'taken'
  and not exists (select 1 from pg_proc where proname = 'change_order_status');

create index if not exists orders_store_archived_idx on public.orders (store_id, archived_at);

-- Put an order's items back into stock (only for products that track stock).
create or replace function public.return_order_stock(p_order_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare it record;
begin
  for it in select product_id, variant_id, quantity from order_items where order_id = p_order_id loop
    if it.variant_id is not null then
      update product_variants set stock_quantity = stock_quantity + it.quantity
      where id = it.variant_id and stock_quantity is not null;
    elsif it.product_id is not null then
      update products set stock_quantity = stock_quantity + it.quantity
      where id = it.product_id and stock_quantity is not null;
    end if;
  end loop;
end $$;

-- Take an order's items from stock again; fails if there isn't enough.
create or replace function public.take_order_stock(p_order_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare it record;
begin
  for it in select product_id, variant_id, quantity, name from order_items where order_id = p_order_id loop
    if it.variant_id is not null then
      update product_variants set stock_quantity = stock_quantity - it.quantity
      where id = it.variant_id and stock_quantity is not null and stock_quantity >= it.quantity;
      if not found and exists (select 1 from product_variants where id = it.variant_id and stock_quantity is not null) then
        raise exception 'Not enough stock for %', it.name using errcode = 'P0001';
      end if;
    elsif it.product_id is not null then
      update products set stock_quantity = stock_quantity - it.quantity
      where id = it.product_id and stock_quantity is not null and stock_quantity >= it.quantity;
      if not found and exists (select 1 from products where id = it.product_id and stock_quantity is not null) then
        raise exception 'Not enough stock for %', it.name using errcode = 'P0001';
      end if;
    end if;
  end loop;
end $$;

-- Change an order's status, returning or re-taking stock as needed.
-- Runs in one transaction with the order row locked, so a double tap can't
-- return stock twice.
create or replace function public.change_order_status(p_order_id uuid, p_status text)
returns text language plpgsql security definer set search_path = public as $$
declare o record;
begin
  if p_status not in ('pending', 'paid', 'in_progress', 'fulfilled', 'cancelled', 'completed') then
    raise exception 'Invalid status %', p_status using errcode = 'P0001';
  end if;
  select id, status, stock_state into o from orders where id = p_order_id for update;
  if not found then raise exception 'Order not found' using errcode = 'P0001'; end if;

  if p_status = 'cancelled' and o.status <> 'cancelled' and o.stock_state = 'taken' then
    perform return_order_stock(p_order_id);
    update orders set stock_state = 'returned' where id = p_order_id;
  elsif p_status <> 'cancelled' and o.status = 'cancelled' and o.stock_state = 'returned' then
    perform take_order_stock(p_order_id);
    update orders set stock_state = 'taken' where id = p_order_id;
  end if;

  update orders set status = p_status, updated_at = now() where id = p_order_id;
  return p_status;
end $$;

-- Delete an archived order for good, putting its items back into stock first.
create or replace function public.delete_archived_order(p_order_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare o record;
begin
  select id, archived_at, stock_state into o from orders where id = p_order_id for update;
  if not found then raise exception 'Order not found' using errcode = 'P0001'; end if;
  if o.archived_at is null then raise exception 'Only archived orders can be deleted' using errcode = 'P0001'; end if;
  if o.stock_state = 'taken' then perform return_order_stock(p_order_id); end if;
  delete from orders where id = p_order_id;
end $$;

-- Server only: the website calls these after checking the seller owns the order.
revoke execute on function public.return_order_stock(uuid), public.take_order_stock(uuid),
  public.change_order_status(uuid, text), public.delete_archived_order(uuid) from public, anon, authenticated;
grant execute on function public.return_order_stock(uuid), public.take_order_stock(uuid),
  public.change_order_status(uuid, text), public.delete_archived_order(uuid) to service_role;

commit;
