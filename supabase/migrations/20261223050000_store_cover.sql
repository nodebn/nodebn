-- Store cover photo (optional) and a safe store colour.
-- theme_color is used in the storefront's styling, so it may only ever be a
-- 6-digit hex colour. All existing rows hold the default '#3b82f6'.
alter table public.stores add column if not exists cover_url text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'stores_theme_color_hex') then
    alter table public.stores
      add constraint stores_theme_color_hex check (theme_color is null or theme_color ~ '^#[0-9a-fA-F]{6}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'stores_cover_url_https') then
    alter table public.stores
      add constraint stores_cover_url_https check (cover_url is null or (cover_url ~ '^https://' and length(cover_url) < 600));
  end if;
end $$;
