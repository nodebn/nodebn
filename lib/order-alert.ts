import type { PricedLine } from "@/lib/pricing";

const SHORT_BANK_NAMES: Record<string, string> = {
  "Bank Islam Brunei Darussalam": "BIBD",
  "BIBD VCARD": "BIBD VCard",
  "Baiduri Bank": "Baiduri",
  "Standard Chartered Brunei": "SCB",
  TAIB: "TAIB",
  "Cash Upon Delivery": "Cash on delivery",
};

const MAX_ITEMS = 3;
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trim()}…` : s);

/**
 * The seller's "new order" phone notification. Kept short enough for a lock
 * screen; the customer's phone number is left out on purpose.
 */
export function buildSellerOrderAlert(input: {
  orderId: string;
  storeName: string;
  customerName: string;
  serviceName?: string | null;
  paymentMethod?: string | null;
  lines: Pick<PricedLine, "name" | "variant_name" | "quantity">[];
  totalCents: number;
  currency: string;
}) {
  const no = `#${input.orderId.slice(-8).toUpperCase()}`;
  const amount = `${input.currency} ${(input.totalCents / 100).toFixed(2)}`;

  const items = input.lines.slice(0, MAX_ITEMS).map((l) => {
    const name = l.variant_name ? `${l.name} (${l.variant_name})` : l.name;
    return `${clip(name, 40)} ×${l.quantity}`;
  });
  const more = input.lines.length - MAX_ITEMS;
  if (more > 0) items.push(`+${more} more`);

  const extras = [
    input.paymentMethod ? `💳 ${SHORT_BANK_NAMES[input.paymentMethod] ?? input.paymentMethod}` : null,
    input.serviceName ? `📦 ${clip(input.serviceName, 30)}` : null,
  ].filter(Boolean);

  const body = [
    `👤 ${clip(input.customerName, 40)}`,
    items.length ? `🛒 ${items.join(", ")}` : null,
    extras.length ? extras.join(" · ") : null,
    `🏪 ${input.storeName}`,
  ]
    .filter(Boolean)
    .join("\n");

  return { title: `💰 New order ${no} · ${amount}`, body };
}
