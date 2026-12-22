-- Fix for 20261222000000: order_items.variant_id is TEXT on the live
-- database while product_variants.id is UUID, so "id = variant_id" failed
-- with "operator does not exist: uuid = text". Compare as text instead,
-- and treat an empty variant_id as "no variant". Safe to run more than once.

begin;

create or replace function public.return_order_stock(p_order_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare it record;
begin
  for it in
    select product_id, nullif(variant_id::text, '') as variant_id, quantity
    from order_items where order_id = p_order_id
  loop
    if it.variant_id is not null then
      update product_variants set stock_quantity = stock_quantity + it.quantity
      where id::text = it.variant_id and stock_quantity is not null;
    elsif it.product_id is not null then
      update products set stock_quantity = stock_quantity + it.quantity
      where id = it.product_id and stock_quantity is not null;
    end if;
  end loop;
end $$;

create or replace function public.take_order_stock(p_order_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare it record;
begin
  for it in
    select product_id, nullif(variant_id::text, '') as variant_id, quantity, name
    from order_items where order_id = p_order_id
  loop
    if it.variant_id is not null then
      update product_variants set stock_quantity = stock_quantity - it.quantity
      where id::text = it.variant_id and stock_quantity is not null and stock_quantity >= it.quantity;
      if not found and exists (select 1 from product_variants where id::text = it.variant_id and stock_quantity is not null) then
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

revoke execute on function public.return_order_stock(uuid), public.take_order_stock(uuid) from public, anon, authenticated;
grant execute on function public.return_order_stock(uuid), public.take_order_stock(uuid) to service_role;

commit;
