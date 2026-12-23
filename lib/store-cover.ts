type CoverProduct = {
  category_id: string | null;
  sort_order: number | null;
  created_at: string;
  product_images: { url: string; sort_order: number }[];
};

/**
 * The store's cover: the seller's own cover photo, or else the photo of the
 * product shown first on the store (first category, seller's order), or none.
 */
export function storeCover(
  coverUrl: string | null | undefined,
  products: CoverProduct[],
  categories: { id: string; sort_order: number }[],
): string | null {
  if (coverUrl && /^https?:\/\//.test(coverUrl)) return coverUrl;
  const catOrder = new Map(categories.map((c) => [c.id, c.sort_order]));
  const withImage = products.filter((p) => p.product_images.length > 0);
  withImage.sort((a, b) => {
    const ca = a.category_id ? catOrder.get(a.category_id) ?? 999 : 1000;
    const cb = b.category_id ? catOrder.get(b.category_id) ?? 999 : 1000;
    if (ca !== cb) return ca - cb;
    const sa = a.sort_order || 9999, sb = b.sort_order || 9999;
    if (sa !== sb) return sa - sb;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
  const first = withImage[0];
  if (!first) return null;
  return [...first.product_images].sort((a, b) => a.sort_order - b.sort_order)[0].url;
}
