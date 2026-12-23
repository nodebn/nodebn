import { getPublicSupabase } from "@/lib/supabase/public";

export type StoreHighlights = {
  /** Delivery options as shoppers see them, e.g. "Pickup @ Kiulap". */
  delivery: string[];
  /** Short bank names, e.g. "BIBD", "Baiduri", "Cash on delivery". */
  payments: string[];
};

const SHORT_BANK: Record<string, string> = {
  "Bank Islam Brunei Darussalam": "BIBD",
  "BIBD VCARD": "BIBD VCard",
  "Baiduri Bank": "Baiduri",
  "Standard Chartered Brunei": "Standard Chartered",
  TAIB: "TAIB",
  "Cash Upon Delivery": "Cash on delivery",
};
const RETIRED = ["Pocket", "Visa/Mastercard"];

/** Public facts for the store header: how customers get their order and pay. */
export async function getStoreHighlights(storeId: string): Promise<StoreHighlights> {
  const db = getPublicSupabase();
  const [{ data: services }, { data: payments }] = await Promise.all([
    db.from("services").select("name").eq("store_id", storeId).eq("is_active", true),
    db.from("payments").select("bank_name").eq("store_id", storeId).eq("is_active", true),
  ]);
  const uniq = (xs: string[]) => Array.from(new Set(xs.filter(Boolean)));
  return {
    delivery: uniq((services ?? []).map((s) => String(s.name).trim())),
    payments: uniq(
      (payments ?? [])
        .map((p) => String(p.bank_name))
        .filter((b) => !RETIRED.includes(b))
        .map((b) => SHORT_BANK[b] ?? b),
    ),
  };
}
