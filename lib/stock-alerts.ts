import { getServerSupabase } from "@/lib/supabase/public";
import { sendPushToUser } from "@/lib/push";
import { getStorePlan } from "@/lib/store-plan";
import { hasOrderAlerts } from "@/lib/plans";

import { crossedLowStock, lowStockMessage, type StockLine } from "@/lib/stock-alert-level";
export { LOW_STOCK_AT } from "@/lib/stock-alert-level";

/** Tell the seller (bell, and phone on plans with alerts) when an order ran stock low. Never throws. */
export async function alertLowStock(store: { id: string; owner_id: string | null; name: string }, lines: StockLine[]) {
  try {
    if (!store.owner_id) return;
    const db = getServerSupabase();
    const variantIds = Array.from(new Set(lines.map((l) => l.variant_id).filter(Boolean))) as string[];
    const productIds = Array.from(new Set(lines.filter((l) => !l.variant_id).map((l) => l.productId)));
    const stockNow = new Map<string, number | null>();
    if (variantIds.length) {
      const { data } = await db.from("product_variants").select("id, stock_quantity").in("id", variantIds);
      for (const v of data ?? []) stockNow.set(`v:${v.id}`, v.stock_quantity as number | null);
    }
    if (productIds.length) {
      const { data } = await db.from("products").select("id, stock_quantity").in("id", productIds);
      for (const p of data ?? []) stockNow.set(`p:${p.id}`, p.stock_quantity as number | null);
    }
    const items = crossedLowStock(lines, stockNow);
    if (!items.length) return;
    const { title, message } = lowStockMessage(items);
    await db.from("notifications").insert({
      user_id: store.owner_id,
      type: "low_stock",
      title: `📦 ${title}`,
      message,
      data: { url: "/dashboard?tab=products", items },
    });
    const plan = await getStorePlan(store.owner_id);
    if (hasOrderAlerts(plan.plan, plan.freeAlerts)) {
      await sendPushToUser(store.owner_id, { title: `📦 ${store.name}: ${title.toLowerCase()}`, body: message, url: "/dashboard?tab=products", tag: `stock-${store.id}` });
    }
  } catch (error) {
    console.error("alertLowStock error:", error);
  }
}
