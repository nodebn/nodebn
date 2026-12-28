"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

/** Buttons on the payment result page; re-checks every few seconds while pending. */
export function PayActions({ orderId, state, whatsappUrl, storeSlug }: { orderId: string; state: string; whatsappUrl: string | null; storeSlug: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (state !== "pending") return;
    const t = setInterval(() => router.refresh(), 5000);
    return () => clearInterval(t);
  }, [state, router]);

  const payNow = async () => {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/payments/pocket/start", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId }) }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    if (res?.ok && data.url) {
      window.location.href = data.url;
      return;
    }
    setError(data.error || "Couldn't open the payment page. Please try again.");
    setBusy(false);
  };

  return (
    <div className="mt-6 space-y-2">
      {state === "paid" && whatsappUrl ? (
        <a href={whatsappUrl} className="flex h-12 w-full items-center justify-center rounded-2xl bg-[#25D366] text-[15px] font-bold text-[#04140a]">
          Send order on WhatsApp
        </a>
      ) : null}
      {state === "pending" || state === "failed" ? (
        <button type="button" onClick={() => void payNow()} disabled={busy} className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-zinc-900 text-[15px] font-bold text-white disabled:opacity-60 dark:bg-white dark:text-zinc-900">
          {busy ? <Loader2 className="size-5 animate-spin" /> : null} {state === "failed" ? "Try again" : "Pay now"}
        </button>
      ) : null}
      {state === "expired" ? (
        <a href={`/${storeSlug}`} className="flex h-12 w-full items-center justify-center rounded-2xl bg-zinc-900 text-[15px] font-bold text-white dark:bg-white dark:text-zinc-900">
          Back to the store
        </a>
      ) : null}
      {error ? <p role="alert" className="text-sm text-red-600">{error}</p> : null}
    </div>
  );
}
