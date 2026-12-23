// Stock rules shared by the store page (+ button, option sheet), the product
// page and checkout, so they always agree. null stock means unlimited.

export type StockVariant = { id: string; stock_quantity: number | null; is_active?: boolean };
export type StockProduct = { stock_quantity: number | null; product_variants: StockVariant[] };
type CartLike = { productId: string; variant_id?: string | null; quantity: number }[];

export function activeVariants<V extends StockVariant>(p: { product_variants: V[] }): V[] {
  return p.product_variants.filter((v) => v.is_active !== false);
}

/** Stock for a product line: the variant's own stock, or the product's when it has no variants. */
export function lineStock(p: StockProduct, variantId: string | null | undefined): number | null {
  if (variantId) {
    const v = p.product_variants.find((x) => x.id === variantId);
    return v ? v.stock_quantity : 0;
  }
  return p.stock_quantity;
}

export function inCart(items: CartLike, productId: string, variantId: string | null | undefined) {
  return items.find((i) => i.productId === productId && (i.variant_id ?? null) === (variantId ?? null))?.quantity ?? 0;
}

/** How many more of this line can go in the cart (Infinity when unlimited). */
export function roomLeft(stock: number | null, alreadyInCart: number) {
  return stock === null ? Infinity : Math.max(0, stock - alreadyInCart);
}

export function isSoldOut(p: StockProduct) {
  const vs = activeVariants(p);
  if (vs.length > 0) return vs.every((v) => v.stock_quantity !== null && v.stock_quantity <= 0);
  return p.stock_quantity !== null && p.stock_quantity <= 0;
}

/** "Few left" when every option is limited and only a handful remain in total. */
export function isLowStock(p: StockProduct) {
  if (isSoldOut(p)) return false;
  const vs = activeVariants(p);
  const stocks = vs.length > 0 ? vs.map((v) => v.stock_quantity) : [p.stock_quantity];
  if (stocks.some((s) => s === null)) return false;
  return stocks.reduce<number>((sum, s) => sum + Math.max(0, s ?? 0), 0) <= 5;
}

/** Label for one option: only shown when it's worth knowing. */
export function optionStockLabel(stock: number | null) {
  if (stock === null || stock > 3) return null;
  if (stock <= 0) return "Sold out";
  return `${stock} left`;
}
