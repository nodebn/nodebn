import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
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
 * Called by the seller dashboard after changing an order's status.
 * Tells the shopper's devices, if they asked for updates.
 * The status is read from the database, not from the request.
 */
export async function POST(_request: Request, { params }: { params: { id: string } }) {
  const { data: auth } = await createServerSupabaseClient().auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Not logged in" }, { status: 401 });

  const admin = getServerSupabase();
  const { data: order } = await admin
    .from("orders")
    .select("id, status, stores ( owner_id, name, slug )")
    .eq("id", params.id)
    .maybeSingle();

  const store = order?.stores as unknown as { owner_id: string; name: string; slug: string } | null;
  if (!order || !store || store.owner_id !== auth.user.id) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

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
    await admin.from("order_push_subscriptions").delete().eq("order_id", order.id);
  }
  return NextResponse.json({ sent });
}
