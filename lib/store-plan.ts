import { cache } from "react";
import type { Metadata } from "next";
import { getServerSupabase } from "@/lib/supabase/public";
import { BRAND_NAME } from "@/lib/brand";
import { effectivePlanId, showsBranding } from "@/lib/plans";

/**
 * The store owner's current plan. Cached per request, so page metadata and
 * the page itself share one database query.
 */
export const getStorePlan = cache(async (ownerId: string | null | undefined) => {
  if (!ownerId) return { plan: "free", status: "active" };
  const { data } = await getServerSupabase()
    .from("subscriptions")
    .select("plan, status, end_date, updated_at")
    .eq("user_id", ownerId)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  // Expired or ended paid plans count as Free.
  return data ? { plan: effectivePlanId(data), status: data.status as string } : { plan: "free", status: "active" };
});

/**
 * Tab title and description for a store page. Free stores get
 * "… · NodeBN"; paid stores show only their own name.
 */
export function storeTitle(plan: string, title: string, description: string): Pick<Metadata, "title" | "description"> {
  return showsBranding(plan)
    ? { title, description: `${description} · ${BRAND_NAME}` }
    : { title: { absolute: title }, description };
}
