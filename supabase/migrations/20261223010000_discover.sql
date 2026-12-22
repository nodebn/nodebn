-- Discover page: a category for each store, and a switch to be listed.
-- Safe to run more than once.

begin;

alter table public.stores add column if not exists category text;
alter table public.stores add column if not exists show_in_discover boolean not null default true;

alter table public.stores drop constraint if exists stores_category_check;
alter table public.stores add constraint stores_category_check check (
  category is null or category in ('food', 'drinks', 'fashion', 'beauty', 'topup', 'thrift', 'home', 'gifts', 'services', 'other')
);

commit;
