import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getServerSupabase } from "@/lib/supabase/public";
import { notifyShopperOfStatus } from "@/lib/order-notify";

const STATUSES = new Set(["pending", "paid", "in_progress", "fulfilled", "cancelled", "completed"]);
const MAX_ORDERS = 200;

type Action = "status" | "archive" | "unarchive" | "delete";

/**
 * Seller order actions, for one or many orders:
 * - status:    change status; cancelling returns stock, un-cancelling takes it
 *              again; shoppers who asked for updates are notified
 * - archive:   hide from the order lists (no status change, no notification)
 * - unarchive: show again
 * - delete:    delete archived orders for good, returning their stock
 *
 * Only the logged-in owner of each order's store may act on it.
 */
export async function POST(request: NextRequest) {
  const { data: auth } = await createServerSupabaseClient().auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Not logged in" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const action = body?.action as Action;
  const status = body?.status as string | undefined;
  const ids: unknown = body?.orderIds;
  if (
    !["status", "archive", "unarchive", "delete"].includes(action) ||
    !Array.isArray(ids) || ids.length === 0 || ids.length > MAX_ORDERS ||
    !ids.every((id) => typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id)) ||
    (action === "status" && (!status || !STATUSES.has(status)))
  ) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const orderIds = Array.from(new Set(ids as string[]));

  const admin = getServerSupabase();
  const { data: rows, error } = await admin
    .from("orders")
    .select("id, archived_at, stores ( owner_id, name, slug )")
    .in("id", orderIds);
  if (error) return NextResponse.json({ error: "Could not load orders" }, { status: 500 });

  type Row = { id: string; archived_at: string | null; stores: { owner_id: string; name: string; slug: string } | null };
  // Act only on the orders the seller asked for, and only if they own the store.
  const wanted = new Set(orderIds);
  const owned = ((rows ?? []) as unknown as Row[]).filter(
    (r) => wanted.has(r.id) && r.stores?.owner_id === auth.user!.id,
  );
  const ownedIds = new Set(owned.map((r) => r.id));

  const results: { id: string; ok: boolean; error?: string }[] = orderIds
    .filter((id) => !ownedIds.has(id))
    .map((id) => ({ id, ok: false, error: "Order not found" }));
  const touchedStores = new Set<string>();

  for (const row of owned) {
    const store = row.stores!;
    try {
      if (action === "status") {
        const { error: e } = await admin.rpc("change_order_status", { p_order_id: row.id, p_status: status });
        if (e) throw new Error(e.message);
        touchedStores.add(store.slug);
        await notifyShopperOfStatus({ id: row.id, status: status! }, store);
      } else if (action === "archive" || action === "unarchive") {
        const { error: e } = await admin
          .from("orders")
          .update({ archived_at: action === "archive" ? new Date().toISOString() : null })
          .eq("id", row.id);
        if (e) throw new Error(e.message);
      } else if (action === "delete") {
        if (!row.archived_at) throw new Error("Archive the order before deleting it");
        const { error: e } = await admin.rpc("delete_archived_order", { p_order_id: row.id });
        if (e) throw new Error(e.message);
        touchedStores.add(store.slug);
      }
      results.push({ id: row.id, ok: true });
    } catch (e) {
      results.push({ id: row.id, ok: false, error: e instanceof Error ? e.message : "Failed" });
    }
  }

  // Stock may have changed: refresh those stores' cached pages.
  touchedStores.forEach((slug) => revalidatePath(`/${slug}`, "layout"));

  const failed = results.filter((r) => !r.ok);
  return NextResponse.json({ ok: failed.length === 0, results }, { status: failed.length === results.length ? 400 : 200 });
}
