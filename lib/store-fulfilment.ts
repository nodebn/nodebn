import { cache } from "react";
import { getServerSupabase } from "@/lib/supabase/public";
import { EMPTY_SETTINGS, fromRow, type FulfilmentSettings } from "@/lib/fulfilment";

/** A store's order dates (server only: the table has no browser access). */
export const getStoreFulfilment = cache(async (storeId: string | null | undefined): Promise<FulfilmentSettings> => {
  if (!storeId) return EMPTY_SETTINGS;
  const { data } = await getServerSupabase()
    .from("store_fulfillment_settings")
    .select("calendar_enabled, available_dates, time_slots, cutoff_days, cutoff_time")
    .eq("store_id", storeId)
    .maybeSingle();
  return fromRow(data);
});
