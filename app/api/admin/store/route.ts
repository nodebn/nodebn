import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getAdminUser } from "@/lib/admin";
import { getServerSupabase } from "@/lib/supabase/public";
import { STORE_CATEGORIES } from "@/lib/store-categories";
import { refreshStorePages } from "@/lib/refresh-store";
import { sendPushToUser } from "@/lib/push";
import { getStorePlan } from "@/lib/store-plan";
import { showsBranding } from "@/lib/plans";

/** Dashboard bell and phone alert for the seller. Best effort. */
async function tellVerified(userId: string, storeName: string) {
  const onFree = showsBranding((await getStorePlan(userId)).plan);
  const title = `${storeName} is now Verified ✓`;
  const message = onFree
    ? "NodeBN has checked your store. The ✓ tick shows on Pro and Business: upgrade to show it next to your store name."
    : "NodeBN has checked your store. Shoppers now see the ✓ tick next to your store name, and your store is shown first on Discover.";
  const url = onFree ? "/dashboard?tab=upgrade" : "/dashboard";
  const { error } = await getServerSupabase().from("notifications").insert({ user_id: userId, type: "store_verified", title, message, data: { url } });
  if (error) console.error("verified notification:", error.message);
  await sendPushToUser(userId, { title: `🎉 ${title}`, body: message, url, tag: "store-verified" }).catch(() => 0);
}

export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "private, no-store" };

/** Set a store's Discover category, visibility and Verified tick. Admins only (ADMIN_EMAILS). */
export async function POST(request: NextRequest) {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ error: "Not allowed" }, { status: 403, headers: noStore });

  const body = await request.json().catch(() => null);
  const userId = typeof body?.userId === "string" ? body.userId : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
    return NextResponse.json({ error: "Choose a store." }, { status: 400, headers: noStore });
  }

  const update: { category?: string | null; show_in_discover?: boolean; is_verified?: boolean } = {};
  if ("category" in (body ?? {})) {
    const c = body.category;
    if (c !== null && !STORE_CATEGORIES.some((x) => x.id === c)) {
      return NextResponse.json({ error: "Unknown category." }, { status: 400, headers: noStore });
    }
    update.category = c;
  }
  if (typeof body?.showInDiscover === "boolean") update.show_in_discover = body.showInDiscover;
  if (typeof body?.verified === "boolean") update.is_verified = body.verified;
  if (!Object.keys(update).length) return NextResponse.json({ error: "Nothing to change." }, { status: 400, headers: noStore });

  // Was it already verified? (only a change from off to on tells the seller)
  const { data: before } = update.is_verified === true
    ? await getServerSupabase().from("stores").select("is_verified").eq("owner_id", userId).maybeSingle()
    : { data: null };

  const { data, error } = await getServerSupabase()
    .from("stores")
    .update({ ...update, updated_at: new Date().toISOString() })
    .eq("owner_id", userId)
    .select("slug, name, category, show_in_discover, is_verified")
    .maybeSingle();
  if (error || !data) {
    if (error) console.error("admin store update:", error.message);
    return NextResponse.json({ error: error ? "Could not save." : "Store not found." }, { status: error ? 500 : 404, headers: noStore });
  }

  if (update.is_verified === true && before && before.is_verified !== true) await tellVerified(userId, String(data.name ?? "Your store"));

  // Show the change on Discover (and the store's own pages) straight away.
  revalidatePath("/discover");
  if (data.slug) refreshStorePages(data.slug);
  console.log(`admin ${admin.id} set store ${data.slug}:`, update);
  return NextResponse.json({ ok: true, category: data.category ?? null, show_in_discover: data.show_in_discover, is_verified: data.is_verified === true }, { headers: noStore });
}
