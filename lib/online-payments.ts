import { getServerSupabase } from "@/lib/supabase/public";
import { sendPushToUser } from "@/lib/push";
import {
  POCKET_EXPIRY_MINUTES,
  POCKET_PAY_LABEL,
  PocketError,
  getStorePocket,
  hashIndicator,
  paidStatusIds,
  pocketCreatePayment,
  pocketNewOrderId,
  pocketStatus,
  sameHash,
} from "@/lib/pocket-pay";

export type SessionState = "pending" | "paid" | "failed" | "expired";

type OrderRow = { id: string; store_id: string; status: string; total_cents: number; payment_method: string | null; customer_name: string | null };

async function loadOrder(orderId: string): Promise<OrderRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) return null;
  const { data } = await getServerSupabase()
    .from("orders")
    .select("id, store_id, status, total_cents, payment_method, customer_name")
    .eq("id", orderId)
    .maybeSingle();
  return (data as OrderRow) ?? null;
}

const isExpired = (createdAt: string) => Date.now() - new Date(createdAt).getTime() > POCKET_EXPIRY_MINUTES * 60_000;

/**
 * Gets a Pocket payment page for an online-payment order: reuses a recent
 * unpaid one, otherwise creates a new one. The amount always comes from the
 * saved order, never from the browser.
 */
export async function startPocketPayment(orderId: string, origin: string): Promise<{ url: string } | { error: string; status: number }> {
  const order = await loadOrder(orderId);
  if (!order || order.payment_method !== POCKET_PAY_LABEL) return { error: "Order not found", status: 404 };
  if (order.status === "cancelled") return { error: "This order was cancelled.", status: 409 };
  if (order.status === "paid" || order.status === "fulfilled") return { error: "This order is already paid.", status: 409 };
  if (!(order.total_cents > 0)) return { error: "Nothing to pay for this order.", status: 400 };

  const db = getServerSupabase();
  const { data: existing } = await db.from("payment_sessions").select("*").eq("order_id", orderId).maybeSingle();
  if (existing?.status === "paid") return { error: "This order is already paid.", status: 409 };
  if (existing?.status === "pending" && existing.payment_url && !isExpired(existing.created_at)) return { url: existing.payment_url };

  const creds = await getStorePocket(order.store_id);
  if (!creds) return { error: "Online payment isn't available for this store right now.", status: 409 };

  try {
    const providerOrderId = await pocketNewOrderId(creds);
    const created = await pocketCreatePayment(creds, {
      orderId: providerOrderId,
      amountCents: order.total_cents,
      label: "Order total",
      info: `Order #${order.id.slice(-8).toUpperCase()}`,
      returnUrl: `${origin}/pay/${order.id}`,
      callbackUrl: `${origin}/api/payments/pocket/callback?order=${order.id}`,
    });
    const row = {
      order_id: order.id,
      store_id: order.store_id,
      provider: "pocket",
      mode: creds.mode,
      provider_order_id: providerOrderId,
      order_ref: created.order_ref ?? null,
      success_indicator_hash: hashIndicator(created.success_indicator),
      payment_url: created.payment_url,
      amount_cents: order.total_cents,
      status: "pending",
      status_detail: null,
      created_at: new Date().toISOString(),
      paid_at: null,
      updated_at: new Date().toISOString(),
    };
    const { error } = await db.from("payment_sessions").upsert(row, { onConflict: "order_id" });
    if (error) throw new PocketError(`Couldn't save payment session: ${error.message}`);
    return { url: created.payment_url };
  } catch (e) {
    console.error("Pocket start:", (e as Error).message);
    return { error: "Couldn't open the payment page. Please try again.", status: 502 };
  }
}

/**
 * Works out whether an online payment went through and updates the order.
 * Paid only when Pocket's own status confirms it, or the callback carried
 * the secret success indicator for this payment, and the amount matches.
 * Idempotent: safe to call from the callback, the return page and the cron.
 */
export async function confirmPocketPayment(orderId: string, callbackValues: string[] = []): Promise<SessionState | null> {
  const db = getServerSupabase();
  const { data: s } = await db.from("payment_sessions").select("*").eq("order_id", orderId).maybeSingle();
  if (!s) return null;
  if (s.status === "paid" || s.status === "expired") return s.status as SessionState;

  const indicatorOk = callbackValues.some((v) => v && s.success_indicator_hash && sameHash(hashIndicator(v), s.success_indicator_hash));
  const creds = await getStorePocket(s.store_id);
  let status: Awaited<ReturnType<typeof pocketStatus>> | null = null;
  if (creds && s.provider_order_id) {
    try {
      status = await pocketStatus(creds, Number(s.provider_order_id));
    } catch (e) {
      console.error("Pocket status:", (e as Error).message);
    }
  }
  const statusSaysPaid = status?.status_id !== undefined && paidStatusIds().includes(Number(status.status_id));
  const amountCents = status?.final_amount !== undefined && status.final_amount !== null && status.final_amount !== "" ? Math.round(Number(status.final_amount) * 100) : null;
  const amountOk = amountCents === null ? indicatorOk : amountCents === s.amount_cents;

  if ((indicatorOk || statusSaysPaid) && amountOk) {
    const { data: claimed } = await db
      .from("payment_sessions")
      .update({ status: "paid", paid_at: new Date().toISOString(), updated_at: new Date().toISOString(), order_ref: status?.order_ref ?? s.order_ref, status_detail: status ?? null })
      .eq("order_id", orderId)
      .eq("status", "pending")
      .select("order_id")
      .maybeSingle();
    if (claimed) await markOrderPaid(orderId, s.amount_cents, s.mode);
    return "paid";
  }
  if ((indicatorOk || statusSaysPaid) && !amountOk) {
    console.error("Pocket amount mismatch", { orderId, expected: s.amount_cents, got: amountCents });
    await db.from("payment_sessions").update({ status: "failed", status_detail: status ?? null, updated_at: new Date().toISOString() }).eq("order_id", orderId).eq("status", "pending");
    return "failed";
  }

  if (status) await db.from("payment_sessions").update({ status_detail: status, updated_at: new Date().toISOString() }).eq("order_id", orderId);
  if (isExpired(s.created_at)) {
    const { data: gone } = await db
      .from("payment_sessions")
      .update({ status: "expired", updated_at: new Date().toISOString() })
      .eq("order_id", orderId)
      .eq("status", "pending")
      .select("order_id")
      .maybeSingle();
    // Unpaid: cancel the order so its stock goes back.
    if (gone) await db.rpc("change_order_status", { p_order_id: orderId, p_status: "cancelled" });
    return "expired";
  }
  return "pending";
}

async function markOrderPaid(orderId: string, amountCents: number, mode: string) {
  const db = getServerSupabase();
  const { error } = await db.rpc("change_order_status", { p_order_id: orderId, p_status: "paid" });
  if (error) console.error("Pocket mark paid:", error.message);
  const { data: order } = await db.from("orders").select("store_id, customer_name").eq("id", orderId).maybeSingle();
  const { data: store } = order ? await db.from("stores").select("owner_id, name").eq("id", order.store_id).maybeSingle() : { data: null };
  if (!store?.owner_id) return;
  const ref = orderId.slice(-8).toUpperCase();
  const amount = `BND ${(amountCents / 100).toFixed(2)}`;
  const test = mode === "test" ? " (TEST)" : "";
  await db.from("notifications").insert({
    user_id: store.owner_id,
    type: "order_paid",
    title: `Paid online${test}`,
    message: `Order #${ref} from ${order?.customer_name ?? "a customer"} was paid with ${POCKET_PAY_LABEL} (${amount}).`,
    data: { order_id: orderId },
  });
  await sendPushToUser(store.owner_id, {
    title: `💳 Paid online${test}: ${amount}`,
    body: `Order #${ref} from ${order?.customer_name ?? "a customer"} · ${POCKET_PAY_LABEL}`,
    url: "/dashboard?tab=orders",
    tag: `paid-${orderId}`.slice(0, 32),
  }).catch(() => 0);
}

/** Daily clean-up: checks old unpaid online payments and cancels expired ones. */
export async function sweepPocketPayments() {
  const { data } = await getServerSupabase()
    .from("payment_sessions")
    .select("order_id")
    .eq("status", "pending")
    .lt("created_at", new Date(Date.now() - POCKET_EXPIRY_MINUTES * 60_000).toISOString())
    .limit(200);
  let done = 0;
  for (const r of data ?? []) {
    const st = await confirmPocketPayment(r.order_id as string);
    if (st && st !== "pending") done++;
  }
  return done;
}
