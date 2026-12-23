/** Dashboard sections. Keys match the ?tab= values links already use. */
export const MAIN_SECTIONS = ["orders", "products", "sales", "settings"] as const;
export const MORE_SECTIONS = ["categories", "services", "promos", "payments", "upgrade"] as const;
export const ALL_SECTIONS = [...MAIN_SECTIONS, ...MORE_SECTIONS] as const;

export type Section = (typeof ALL_SECTIONS)[number];

export const SECTION_TITLES: Record<Section, string> = {
  orders: "Orders",
  products: "Products",
  sales: "Sales",
  settings: "Store",
  categories: "Categories",
  services: "Delivery options",
  promos: "Promo codes",
  payments: "Payments",
  upgrade: "Your plan",
};

export const DEFAULT_SECTION: Section = "orders";

export function toSection(value: string | null | undefined): Section | null {
  return (ALL_SECTIONS as readonly string[]).includes(value ?? "") ? (value as Section) : null;
}
