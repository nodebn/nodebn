import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getServerSupabase } from "@/lib/supabase/public";
import { notifyShopperOfStatus } from "@/lib/order-notify";

/**
 * Tells the shopper's devices about an order's status (read from the
 * database). Kept for older dashboards; the dashboard now uses
 * /api/orders/manage, which notifies on its own.
 */
export async function POST(_request: Request, { params }: { params: { id: string } }) {
  const { data: auth } = await createServerSupabaseClient().auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Not logged in" }, { status: 401 });

  const { data: order } = await getServerSupabase()
    .from("orders")
    .select("id, status, stores ( owner_id, name, slug )")
    .eq("id", params.id)
    .maybeSingle();

  const store = order?.stores as unknown as { owner_id: string; name: string; slug: string } | null;
  if (!order || !store || store.owner_id !== auth.user.id) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const sent = await notifyShopperOfStatus(order, store);
  return NextResponse.json({ sent });
}
