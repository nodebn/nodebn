import { getServerSupabase } from "@/lib/supabase/public";
import { sendPushToOrder } from "@/lib/push";
import { storeIconUrl } from "@/lib/store-icons";
import { orderNumber } from "@/lib/last-order";

const MESSAGES: Record<string, (store: string, no: string) => { title: string; body: string }> = {
  paid: (s, no) => ({ title: `✅ ${s}: order ${no} paid`, body: "Thanks! Your payment for this order has been confirmed." }),
  in_progress: (s, no) => ({ title: `⏳ ${s}: order ${no} in progress`, body: "Your order is being prepared." }),
  fulfilled: (s, no) => ({ title: `🎉 ${s}: order ${no} is complete`, body: "Your order has been fulfilled. Thank you for shopping!" }),
  cancelled: (s, no) => ({ title: `${s}: order ${no} cancelled`, body: "Your order was cancelled. Message the store on WhatsApp if you have questions." }),
};
const FINAL = new Set(["fulfilled", "cancelled"]);

/**
 * Tell the shopper's devices about an order's current status, if they asked
 * for updates. Reads the status from the database. Never throws.
 */
export async function notifyShopperOfStatus(
  order: { id: string; status: string },
  store: { name: string; slug: string },
): Promise<number> {
  try {
    const message = MESSAGES[order.status];
    let sent = 0;
    if (message) {
      sent = await sendPushToOrder(order.id, {
        ...message(store.name, orderNumber(order.id)),
        url: `/${store.slug}`,
        tag: `order-${order.id}`,
        icon: storeIconUrl(store.slug, 192),
      });
    }
    if (FINAL.has(order.status)) {
      // The order is finished: stop following it.
      await getServerSupabase().from("order_push_subscriptions").delete().eq("order_id", order.id);
    }
    return sent;
  } catch (error) {
    console.error("notifyShopperOfStatus error:", error);
    return 0;
  }
}
