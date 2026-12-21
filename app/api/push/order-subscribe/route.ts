import { NextRequest, NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/supabase/public";

const OPEN_STATUSES = new Set(["completed", "pending", "paid", "in_progress"]);
const MAX_DEVICES_PER_ORDER = 5;

/**
 * A shopper asks for updates about their order on this device.
 * No login: the order id itself (only shown to the shopper) is the key.
 */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const orderId = body?.orderId;
  const endpoint = body?.subscription?.endpoint;
  const p256dh = body?.subscription?.keys?.p256dh;
  const auth = body?.subscription?.keys?.auth;

  if (
    typeof orderId !== "string" || !/^[0-9a-f-]{36}$/i.test(orderId) ||
    typeof endpoint !== "string" || !endpoint.startsWith("https://") ||
    typeof p256dh !== "string" || typeof auth !== "string"
  ) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const admin = getServerSupabase();
  const { data: order } = await admin
    .from("orders")
    .select("id, status, created_at")
    .eq("id", orderId)
    .maybeSingle();

  const twoDaysAgo = Date.now() - 2 * 24 * 60 * 60 * 1000;
  if (!order || !OPEN_STATUSES.has(order.status) || new Date(order.created_at).getTime() < twoDaysAgo) {
    return NextResponse.json({ error: "This order can't receive updates" }, { status: 404 });
  }

  const { count } = await admin
    .from("order_push_subscriptions")
    .select("id", { count: "exact", head: true })
    .eq("order_id", orderId);
  if ((count ?? 0) >= MAX_DEVICES_PER_ORDER) {
    return NextResponse.json({ error: "Too many devices" }, { status: 429 });
  }

  const { error } = await admin
    .from("order_push_subscriptions")
    .upsert({ order_id: orderId, endpoint, p256dh, auth }, { onConflict: "order_id,endpoint" });
  if (error) {
    console.error("order-subscribe error:", error);
    return NextResponse.json({ error: "Could not save" }, { status: 500 });
  }

  // Housekeeping: forget devices linked to orders older than 30 days.
  await admin
    .from("order_push_subscriptions")
    .delete()
    .lt("created_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());

  return NextResponse.json({ ok: true });
}
