import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getServerSupabase } from "@/lib/supabase/public";
import { SLOT_CHOICES, addDays, bruneiToday, fromRow } from "@/lib/fulfilment";
import { refreshStorePages } from "@/lib/refresh-store";

export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "private, no-store" };

async function ownStore() {
  const { data } = await createServerSupabaseClient().auth.getUser();
  if (!data.user) return null;
  const { data: store } = await getServerSupabase().from("stores").select("id, slug").eq("owner_id", data.user.id).maybeSingle();
  return store;
}

/** The signed-in seller's order dates. */
export async function GET() {
  const store = await ownStore();
  if (!store) return NextResponse.json({ error: "Not allowed" }, { status: 403, headers: noStore });
  const { data } = await getServerSupabase().from("store_fulfillment_settings").select("*").eq("store_id", store.id).maybeSingle();
  return NextResponse.json(fromRow(data), { headers: noStore });
}

/** Save the signed-in seller's order dates. */
export async function PUT(request: NextRequest) {
  const store = await ownStore();
  if (!store) return NextResponse.json({ error: "Not allowed" }, { status: 403, headers: noStore });
  const body = await request.json().catch(() => null);

  const today = bruneiToday();
  const lastDay = addDays(today, 366);
  const dates = Array.from(new Set(Array.isArray(body?.dates) ? body.dates : []))
    .filter((d): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) && d >= today && d <= lastDay)
    .sort();
  if (dates.length > 200) return NextResponse.json({ error: "Choose at most 200 dates." }, { status: 400, headers: noStore });
  const slots = Array.from(new Set(Array.isArray(body?.slots) ? body.slots : [])).filter((s): s is string => typeof s === "string" && SLOT_CHOICES.includes(s)).sort();
  const cutoffDays = Number.isInteger(body?.cutoffDays) && body.cutoffDays >= 0 && body.cutoffDays <= 7 ? body.cutoffDays : 0;
  const cutoffTime = typeof body?.cutoffTime === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(body.cutoffTime) ? body.cutoffTime : null;
  const enabled = Boolean(body?.enabled);

  const { data, error } = await getServerSupabase()
    .from("store_fulfillment_settings")
    .upsert(
      {
        store_id: store.id,
        calendar_enabled: enabled,
        available_dates: dates,
        time_slots: slots,
        cutoff_days: cutoffDays,
        cutoff_time: cutoffTime,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "store_id" },
    )
    .select("*")
    .single();
  if (error) {
    console.error("save order dates:", error.message);
    return NextResponse.json({ error: "Could not save. Please try again." }, { status: 500, headers: noStore });
  }
  refreshStorePages(store.slug);
  return NextResponse.json(fromRow(data), { headers: noStore });
}
