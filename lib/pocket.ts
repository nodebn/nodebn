import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Pocket payment helpers.
 *
 * A payment is only ever treated as successful after we ask Pocket ourselves.
 * Redirect query strings and webhook bodies can be forged by anyone, so they
 * are used only as a hint of which order to check, never as proof of payment.
 */

export const POCKET_SANDBOX = process.env.POCKET_SANDBOX === "true";
// TODO: confirm these hosts with Pocket's integration docs.
export const POCKET_BASE_URL = POCKET_SANDBOX
  ? "https://staging.pocket.com"
  : "https://api.pocket.com";

export type PocketStatus =
  | { paid: true; amountCents: number | null }
  | { paid: false; reason: string };

/** Ask Pocket whether the bill for this order has been paid. */
export async function checkPocketPayment(orderId: string): Promise<PocketStatus> {
  const url = `${POCKET_BASE_URL}/checkPaymentStatus?billOrInvoiceNo=${encodeURIComponent(orderId)}`;
  let res: Response;
  try {
    res = await fetch(url, { cache: "no-store" });
  } catch (err) {
    console.error("Pocket status check failed to connect:", err);
    return { paid: false, reason: "status_unreachable" };
  }
  if (!res.ok) {
    console.error("Pocket status check HTTP error:", res.status);
    return { paid: false, reason: "status_http_error" };
  }

  const data = await res.json().catch(() => null);
  if (!data || data.status !== "Success") {
    return { paid: false, reason: "not_paid" };
  }

  const amount = Number(data.amount);
  return {
    paid: true,
    amountCents: Number.isFinite(amount) ? Math.round(amount * 100) : null,
  };
}

/**
 * Mark a pending order as paid, then deduct stock and notify the seller.
 *
 * The status update only matches orders that are still `pending`, so a
 * repeated webhook or a refreshed return page cannot deduct stock twice.
 * Returns true if this call is the one that marked the order paid.
 */
export async function markOrderPaid(
  supabase: SupabaseClient,
  orderId: string,
  paidAmountCents: number | null,
): Promise<boolean> {
  const { data: order } = await supabase
    .from("orders")
    .select("id, store_id, total_cents, status")
    .eq("id", orderId)
    .single();

  if (!order) return false;
  if (order.status !== "pending") return false;

  if (paidAmountCents !== null && paidAmountCents !== order.total_cents) {
    console.error("Pocket amount mismatch", {
      orderId,
      expected: order.total_cents,
      paid: paidAmountCents,
    });
    return false;
  }

  const { data: updated, error } = await supabase
    .from("orders")
    .update({ status: "paid", updated_at: new Date().toISOString() })
    .eq("id", orderId)
    .eq("status", "pending")
    .select("id");

  if (error) {
    console.error("Order update error:", error);
    return false;
  }
  if (!updated || updated.length === 0) {
    // Another request already confirmed this order.
    return false;
  }

  try {
    const { data: orderItems } = await supabase
      .from("order_items")
      .select("product_id, variant_id, quantity")
      .eq("order_id", orderId);

    for (const item of orderItems ?? []) {
      if (item.variant_id) {
        await supabase.rpc("decrement_variant_stock", {
          variant_id: item.variant_id,
          quantity: item.quantity,
        });
      } else {
        await supabase.rpc("decrement_product_stock", {
          product_id: item.product_id,
          quantity: item.quantity,
        });
      }
    }
  } catch (stockError) {
    console.error("Stock deduction failed:", stockError);
  }

  const { data: store } = await supabase
    .from("stores")
    .select("owner_id")
    .eq("id", order.store_id)
    .single();

  if (store?.owner_id) {
    await supabase.from("notifications").insert({
      user_id: store.owner_id,
      type: "payment_received",
      title: "Payment Received",
      message: `Payment received for order ${orderId.slice(-8).toUpperCase()}`,
      data: { order_id: orderId },
    });
  }

  return true;
}

/** WhatsApp link with the paid-order summary, or null if the store has no number. */
export async function buildPaidWhatsAppUrl(
  supabase: SupabaseClient,
  orderId: string,
): Promise<string | null> {
  const { data: fullOrder } = await supabase
    .from("orders")
    .select(`
      customer_name,
      customer_address,
      customer_notes,
      total_cents,
      currency,
      payment_method,
      status,
      order_items ( name, quantity, price_cents, currency ),
      stores ( name, whatsapp_number )
    `)
    .eq("id", orderId)
    .single();

  if (!fullOrder || fullOrder.status !== "paid") return null;
  const store = fullOrder.stores as unknown as { name: string; whatsapp_number: string } | null;
  if (!store?.whatsapp_number) return null;

  const items = (fullOrder.order_items ?? []) as {
    name: string;
    quantity: number;
    price_cents: number;
    currency: string;
  }[];

  let message = `*PAYMENT CONFIRMED*\n`;
  message += `*Store:* ${store.name}\n`;
  message += `\n*Customer:*\n`;
  message += `• *Name:* ${fullOrder.customer_name}\n`;
  message += `• *Service:* ${fullOrder.customer_address}\n`;
  if (fullOrder.customer_notes) {
    message += `• *Notes:* ${fullOrder.customer_notes}\n`;
  }
  message += `\n*Items:*\n`;
  items.forEach((item, index) => {
    const itemTotal = ((item.price_cents * item.quantity) / 100).toFixed(2);
    message += `${index + 1}. ${item.name} x${item.quantity} - ${item.currency} ${itemTotal}\n`;
  });
  message += `\n*Total:* ${fullOrder.currency} ${(fullOrder.total_cents / 100).toFixed(2)}\n`;
  message += `\n*Payment:* ${fullOrder.payment_method || "Pocket"} (Confirmed)\n`;
  message += `\nThank you for your order! 🎉\n`;
  message += `\n*Powered by NodeBN*`;

  return `https://wa.me/${store.whatsapp_number}?text=${encodeURIComponent(message)}`;
}
