/** Store categories for the Discover page (stores.category). */
export const STORE_CATEGORIES = [
  { id: "food", label: "Food & kuih" },
  { id: "drinks", label: "Drinks & desserts" },
  { id: "fashion", label: "Fashion" },
  { id: "beauty", label: "Beauty" },
  { id: "topup", label: "Top-up & digital" },
  { id: "thrift", label: "Thrift & preloved" },
  { id: "home", label: "Home & living" },
  { id: "gifts", label: "Gifts & flowers" },
  { id: "services", label: "Services" },
  { id: "other", label: "Other" },
] as const;

export type StoreCategory = (typeof STORE_CATEGORIES)[number]["id"];

export function categoryLabel(id: string | null | undefined) {
  return STORE_CATEGORIES.find((c) => c.id === id)?.label ?? null;
}
