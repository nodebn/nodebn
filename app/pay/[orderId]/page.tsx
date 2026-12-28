import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Clock, XCircle } from "lucide-react";

import { getServerSupabase } from "@/lib/supabase/public";
import { confirmPocketPayment } from "@/lib/online-payments";
import { POCKET_PAY_LABEL } from "@/lib/pocket-pay";
import { PayActions } from "./pay-actions";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata: Metadata = { title: "Payment", robots: { index: false, follow: false } };

/** Where shoppers land after Pocket Pay. Shows the confirmed result, never a guess. */
export default async function PayPage({ params, searchParams }: { params: { orderId: string }; searchParams: Record<string, string | string[] | undefined> }) {
  if (!/^[0-9a-f-]{36}$/i.test(params.orderId)) notFound();
  const db = getServerSupabase();
  const { data: order } = await db
    .from("orders")
    .select("id, store_id, status, total_cents, currency, payment_method, whatsapp_message")
    .eq("id", params.orderId)
    .maybeSingle();
  if (!order || order.payment_method !== POCKET_PAY_LABEL) notFound();
  const { data: store } = await db.from("stores").select("name, slug, whatsapp_number").eq("id", order.store_id).maybeSingle();
  if (!store) notFound();

  const values = Object.values(searchParams).flatMap((v) => (Array.isArray(v) ? v : v ? [v] : []));
  const state = (await confirmPocketPayment(order.id, values)) ?? "pending";
  const { data: session } = await db.from("payment_sessions").select("mode, order_ref").eq("order_id", order.id).maybeSingle();

  const ref = order.id.slice(-8).toUpperCase();
  const amount = `${order.currency || "BND"} ${(order.total_cents / 100).toFixed(2)}`;
  const phone = String(store.whatsapp_number ?? "").replace(/\D/g, "");
  const paidNote = `\n\n✅ *PAID online with ${POCKET_PAY_LABEL}*${session?.mode === "test" ? " (TEST)" : ""}\nRef: #${ref}${session?.order_ref ? ` · ${session.order_ref}` : ""}`;
  const whatsappUrl = phone && order.whatsapp_message ? `https://wa.me/${phone}?text=${encodeURIComponent(order.whatsapp_message + paidNote)}` : null;
  const test = session?.mode === "test";

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-zinc-50 px-5 py-10 dark:bg-zinc-950">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-xl ring-1 ring-black/5 dark:bg-zinc-900">
        {test ? <p className="mb-3 inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">TEST PAYMENT · no real money</p> : null}
        {state === "paid" ? (
          <>
            <CheckCircle2 className="mx-auto size-14 text-emerald-500" aria-hidden />
            <h1 className="mt-3 text-2xl font-bold">Payment received</h1>
            <p className="mt-1 text-zinc-600 dark:text-zinc-300">{amount} paid to {store.name}.</p>
            <p className="mt-1 text-sm text-zinc-500">Order #{ref}</p>
          </>
        ) : state === "pending" ? (
          <>
            <Clock className="mx-auto size-14 text-amber-500" aria-hidden />
            <h1 className="mt-3 text-2xl font-bold">Checking your payment…</h1>
            <p className="mt-1 text-zinc-600 dark:text-zinc-300">This usually takes a few seconds. If you haven&apos;t paid yet, you can finish below.</p>
            <p className="mt-1 text-sm text-zinc-500">Order #{ref} · {amount}</p>
          </>
        ) : (
          <>
            <XCircle className="mx-auto size-14 text-red-500" aria-hidden />
            <h1 className="mt-3 text-2xl font-bold">{state === "expired" ? "Payment time ran out" : "Payment didn't go through"}</h1>
            <p className="mt-1 text-zinc-600 dark:text-zinc-300">
              {state === "expired" ? "This order was cancelled because it wasn't paid in time. You can order again from the store." : "No money was taken for this order. You can try again."}
            </p>
            <p className="mt-1 text-sm text-zinc-500">Order #{ref}</p>
          </>
        )}
        <PayActions orderId={order.id} state={state} whatsappUrl={whatsappUrl} storeSlug={store.slug} />
      </div>
      <Link href={`/${store.slug}`} className="mt-6 text-sm text-zinc-500 underline-offset-2 hover:underline">Back to {store.name}</Link>
    </div>
  );
}
