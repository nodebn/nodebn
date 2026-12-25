-- Product categories in preview stores ("Kuih", "Drinks"…). They become the
-- seller's real categories when the preview is kept.
alter table public.preview_products
  add column if not exists category text check (category is null or char_length(category) between 1 and 60);
