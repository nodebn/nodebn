import { getServerSupabase } from "@/lib/supabase/public";

/** Shown only from this many customers, so new stores never look empty. */
export const MIN_CUSTOMERS = 20;

export type StoreTrust = {
  /** Different WhatsApp numbers with an order that wasn't cancelled. */
  customers: number;
  /** "Apr 2026" (Brunei time). */
  since: string | null;
};

export async function getStoreTrust(storeId: string, createdAt: string | null | undefined): Promise<StoreTrust> {
  const { data, error } = await getServerSupabase()
    .from("orders")
    .select("customer_whatsapp")
    .eq("store_id", storeId)
    .neq("status", "cancelled")
    .limit(20000);
  if (error) console.error("store trust:", error.message);
  const customers = new Set((data ?? []).map((o) => String(o.customer_whatsapp ?? "").replace(/\D/g, "")).filter(Boolean)).size;
  const since = createdAt
    ? new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "Asia/Brunei" }).format(new Date(createdAt))
    : null;
  return { customers, since };
}

/** 55 → "50+", 20–29 → "20+": rounded down, never overstated. */
export function customersLabel(n: number) {
  if (n < MIN_CUSTOMERS) return null;
  const rounded = n >= 1000 ? Math.floor(n / 100) * 100 : Math.floor(n / 10) * 10;
  return `${rounded.toLocaleString("en-GB")}+ customers`;
}
