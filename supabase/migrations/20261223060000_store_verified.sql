-- "Verified" tick for stores the NodeBN admin has checked. Sellers update
-- their own store row, so a guard keeps them (and anyone else using the
-- public or logged-in roles) from turning it on: only the server's admin
-- route (service role) can change it. The guard runs with the caller's
-- rights on purpose, so current_user is the caller's role.
alter table public.stores add column if not exists is_verified boolean not null default false;

create or replace function public.stores_guard_verified()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.is_verified := false;
    elsif new.is_verified is distinct from old.is_verified then
      new.is_verified := old.is_verified;
    end if;
  end if;
  return new;
end
$$;

drop trigger if exists stores_guard_verified on public.stores;
create trigger stores_guard_verified
  before insert or update on public.stores
  for each row execute function public.stores_guard_verified();
