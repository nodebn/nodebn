import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getServerSupabase } from "@/lib/supabase/public";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "private, no-store" };

/**
 * Which of the signed-in seller's orders have a customer following order
 * updates. Returns only order ids, never the customer's device details.
 */
export async function GET(request: NextRequest) {
  const { data } = await createServerSupabaseClient().auth.getUser();
  if (!data.user) return NextResponse.json({ error: "Not logged in" }, { status: 401, headers: noStore });

  const storeId = request.nextUrl.searchParams.get("storeId");
  if (!storeId) return NextResponse.json({ error: "Missing store" }, { status: 400, headers: noStore });

  const admin = getServerSupabase();
  const { data: store } = await admin.from("stores").select("id").eq("id", storeId).eq("owner_id", data.user.id).maybeSingle();
  if (!store) return NextResponse.json({ error: "Not your store" }, { status: 403, headers: noStore });

  const { data: rows, error } = await admin
    .from("order_push_subscriptions")
    .select("order_id, orders!inner(store_id)")
    .eq("orders.store_id", storeId);
  if (error) {
    console.error("order updates lookup:", error.message);
    return NextResponse.json({ error: "Could not load" }, { status: 500, headers: noStore });
  }

  const orderIds = Array.from(new Set((rows ?? []).map((r) => r.order_id as string)));
  return NextResponse.json({ orderIds }, { headers: noStore });
}
