import { NextRequest, NextResponse } from "next/server";

import { getServerSupabase } from "@/lib/supabase/public";

export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "private, no-store" };

// Slows down guessing: at most 20 tries a minute from one address (per server instance).
const tries = new Map<string, number[]>();
function tooMany(ip: string) {
  const now = Date.now();
  const list = (tries.get(ip) ?? []).filter((t) => now - t < 60_000);
  list.push(now);
  tries.set(ip, list);
  if (tries.size > 5000) tries.clear();
  return list.length > 20;
}

/**
 * Checks one promo code for a store: { storeId, code } → { discount_type, value }.
 * Shoppers can't list a store's codes; they can only check the one they typed.
 * The order itself is priced again on the server (lib/pricing.ts).
 */
export async function POST(request: NextRequest) {
  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  if (tooMany(ip)) return NextResponse.json({ error: "Too many tries. Please wait a minute." }, { status: 429, headers: noStore });
  const body = await request.json().catch(() => ({}));
  const storeId = typeof body?.storeId === "string" ? body.storeId : "";
  const code = typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";
  if (!/^[0-9a-f-]{36}$/i.test(storeId) || !code || code.length > 40) {
    return NextResponse.json({ error: "Enter a promo code." }, { status: 400, headers: noStore });
  }
  const { data } = await getServerSupabase()
    .from("promo_codes")
    .select("code, discount_type, value")
    .eq("store_id", storeId)
    .eq("is_active", true);
  const promo = (data ?? []).find((p) => String(p.code).toUpperCase() === code);
  if (!promo) return NextResponse.json({ error: "That promo code isn't valid for this store." }, { status: 404, headers: noStore });
  return NextResponse.json({ code: String(promo.code).toUpperCase(), discount_type: promo.discount_type, value: Number(promo.value) }, { headers: noStore });
}
