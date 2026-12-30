/** At or below this many left, the seller is told (matches the store's "3 left" label). Browser-safe. */
export const LOW_STOCK_AT = 3;

export type StockLine = { productId: string; variant_id?: string | null; name: string; variant_name?: string | null; quantity: number };
export type StockAlertItem = { label: string; left: number };

/**
 * Which lines of an order just crossed into "low" or "sold out". Stock is read
 * after the order took it, so "before" is now + what this order took: each
 * level is reported once, when an order crosses it, never on every order.
 */
export function crossedLowStock(lines: StockLine[], stockNow: Map<string, number | null>): StockAlertItem[] {
  const seen = new Set<string>();
  const out: StockAlertItem[] = [];
  for (const l of lines) {
    const key = l.variant_id ? `v:${l.variant_id}` : `p:${l.productId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const now = stockNow.get(key);
    if (now === null || now === undefined) continue; // unlimited or unknown
    const taken = lines.filter((x) => (x.variant_id ? `v:${x.variant_id}` : `p:${x.productId}`) === key).reduce((s, x) => s + x.quantity, 0);
    const before = now + taken;
    const soldOut = now <= 0 && before > 0;
    const low = now > 0 && now <= LOW_STOCK_AT && before > LOW_STOCK_AT;
    if (soldOut || low) out.push({ label: l.variant_name ? `${l.name} (${l.variant_name})` : l.name, left: Math.max(0, now) });
  }
  return out;
}

export function lowStockMessage(items: StockAlertItem[]) {
  const soldOut = items.filter((i) => i.left === 0);
  const title = soldOut.length === items.length
    ? (items.length === 1 ? "Sold out" : `${items.length} items sold out`)
    : (items.length === 1 ? "Running low" : `${items.length} items running low`);
  const shown = items.slice(0, 3).map((i) => `${i.label}: ${i.left === 0 ? "sold out" : `${i.left} left`}`);
  if (items.length > 3) shown.push(`+${items.length - 3} more`);
  return { title, message: `${shown.join(" · ")}. Restock in Products.` };
}
