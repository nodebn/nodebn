"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bell, Check, Copy, MessageCircle, Share, X } from "lucide-react";

import { formatMoney } from "@/lib/format";
import { isFollowingStore, orderNumber, rememberFollowing, setLastOrderState } from "@/lib/last-order";
import { isIosDevice, linkDeviceToOrder, pushSupported } from "@/lib/order-updates-client";
import type { PlacedOrder } from "@/components/storefront/checkout";
import { cn } from "@/lib/utils";

type NotifyMode = "loading" | "offer" | "following" | "ios-tip" | "none";

const BANK_SHORT: Record<string, string> = {
  "Bank Islam Brunei Darussalam": "BIBD",
  "BIBD VCARD": "BIBD VCard",
  "Baiduri Bank": "Baiduri",
};

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Older phones: select a hidden field and copy.
      const t = document.createElement("textarea");
      t.value = value;
      t.style.position = "fixed";
      t.style.opacity = "0";
      document.body.appendChild(t);
      t.select();
      document.execCommand("copy");
      t.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <div className="mt-2 flex items-center justify-between gap-3 rounded-xl bg-zinc-50 px-3 py-2 dark:bg-zinc-800">
      <div className="min-w-0">
        <p className="text-[10.5px] font-medium uppercase tracking-wide text-zinc-500">{label}</p>
        <p className="truncate text-[15px] font-semibold tabular-nums">{value}</p>
      </div>
      <button
        type="button"
        onClick={copy}
        aria-label={`Copy ${label.toLowerCase()}`}
        className={cn(
          "flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition active:scale-95",
          copied ? "border-emerald-500 bg-emerald-50 text-emerald-700" : "border-zinc-200 bg-white text-zinc-800 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100",
        )}
      >
        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

function Step({ n, state, title, children }: { n: number; state: "done" | "now" | "next"; title: string; children?: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span
        className={cn(
          "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold",
          state === "done" ? "bg-emerald-500 text-white" : state === "now" ? "bg-[var(--accent)] text-white" : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800",
        )}
      >
        {state === "done" ? <Check className="size-3.5" /> : n}
      </span>
      <div className="min-w-0 flex-1 pb-1">
        <p className="text-sm font-semibold">{title}</p>
        {children}
      </div>
    </li>
  );
}

/**
 * Full screen right after an order is saved: what to do next, payment
 * details with copy buttons, order updates, and WhatsApp opened from the
 * shopper's own tap (phones only open apps reliably from a direct tap).
 */
export function OrderPlacedDialog({
  open,
  onOpenChange,
  storeId,
  storeName,
  order,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  storeId: string;
  storeName: string;
  order: PlacedOrder;
}) {
  const [mode, setMode] = useState<NotifyMode>("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const tried = useRef<string | null>(null);
  const { orderId, whatsappUrl } = order;
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open || tried.current === orderId) return;
    tried.current = orderId;
    setError(null);
    (async () => {
      if (!pushSupported()) return setMode(isIosDevice() ? "ios-tip" : "none");
      if (Notification.permission === "denied") return setMode("none");
      // Said yes at this store before: follow this order too, without asking.
      if (Notification.permission === "granted" && isFollowingStore(storeId)) {
        try {
          await linkDeviceToOrder(orderId);
          setLastOrderState(storeId, "following");
          return setMode("following");
        } catch {
          /* fall back to asking */
        }
      }
      setMode("offer");
    })();
  }, [open, orderId, storeId]);

  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = prev;
    };
  }, [open]);

  const notifyMe = async () => {
    setBusy(true);
    setError(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setMode("none");
        return;
      }
      await linkDeviceToOrder(orderId);
      rememberFollowing(storeId);
      setLastOrderState(storeId, "following");
      setMode("following");
    } catch {
      setError("Couldn't turn on updates. You can still continue to WhatsApp.");
    } finally {
      setBusy(false);
    }
  };

  const continueToWhatsApp = () => {
    // Skipped updates here: don't ask again with the banner later.
    if (mode !== "following") setLastOrderState(storeId, "dismissed");
    setTimeout(() => onOpenChange(false), 300);
  };

  if (!open || !mounted) return null;

  const isMobile = typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const no = orderNumber(orderId);
  const pay = order.payment;
  const cod = pay?.bankName === "Cash Upon Delivery";
  const bank = pay ? BANK_SHORT[pay.bankName] ?? pay.bankName : null;
  const total = formatMoney(order.totalCents, order.currency);

  return createPortal(
    <div className="fixed inset-0 z-[80] flex justify-center bg-zinc-50 animate-in fade-in duration-200 dark:bg-zinc-950" role="dialog" aria-modal="true" aria-labelledby="order-placed-title">
      <div className="flex h-full w-full max-w-md flex-col">
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-4 pt-[max(1.25rem,env(safe-area-inset-top))]">
          <div className="flex justify-end">
            <button type="button" onClick={() => onOpenChange(false)} aria-label="Close" className="flex size-9 items-center justify-center rounded-full text-zinc-500 active:bg-zinc-200 dark:active:bg-zinc-800">
              <X className="size-5" />
            </button>
          </div>
          <div className="text-center">
            <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-emerald-100 animate-in zoom-in-50 duration-300 dark:bg-emerald-950">
              <Check className="size-8 text-emerald-600" strokeWidth={3} />
            </div>
            <h2 id="order-placed-title" className="mt-3 text-[22px] font-bold tracking-tight">Order placed!</h2>
            <p className="mt-0.5 text-sm text-zinc-500">{storeName} has your order</p>
            <p className="mt-2 inline-block rounded-full bg-white px-3 py-1 text-[13px] font-semibold tabular-nums ring-1 ring-black/[0.06] dark:bg-zinc-900 dark:ring-white/10">
              {no} · {total}
            </p>
          </div>

          <div className="mt-5 rounded-[20px] bg-white p-4 ring-1 ring-black/[0.06] dark:bg-zinc-900 dark:ring-white/10">
            <h3 className="mb-3 text-[15px] font-semibold">Next steps</h3>
            <ol className="space-y-3">
              <Step n={1} state="done" title="Order placed" />
              {pay && !cod ? (
                <Step n={2} state="now" title={`Transfer ${total} to ${bank}`}>
                  <CopyRow label={pay.bankName === "BIBD VCARD" ? "VCard number" : "Account number"} value={pay.accountNumber} />
                  <p className="mt-1.5 px-1 text-xs text-zinc-500">Account name: {pay.accountHolder}</p>
                  <CopyRow label="Remark / reference" value={no.replace("#", "")} />
                </Step>
              ) : cod ? (
                <Step n={2} state="now" title="Pay cash when you receive it">
                  <p className="mt-0.5 text-xs text-zinc-500">Arrange delivery with the store in the WhatsApp chat.</p>
                </Step>
              ) : null}
              <Step n={pay ? 3 : 2} state={pay ? "next" : "now"} title={`Send the order to ${storeName} on WhatsApp`}>
                <p className="mt-0.5 text-xs text-zinc-500">{pay && !cod ? "Attach your transfer receipt in the chat." : "The store confirms your order there."}</p>
              </Step>
            </ol>
          </div>

          {mode === "offer" || mode === "following" ? (
            <div className="mt-3 rounded-[20px] bg-white p-4 ring-1 ring-black/[0.06] dark:bg-zinc-900 dark:ring-white/10">
              <div className="flex items-center gap-3">
                <Bell className="size-5 shrink-0 text-zinc-500" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{mode === "following" ? `Updates on for ${no}` : "Notify me about this order"}</p>
                  <p className="text-xs text-zinc-500">Paid · In progress · Completed</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={mode === "following"}
                  aria-label="Order updates"
                  disabled={busy || mode === "following"}
                  onClick={notifyMe}
                  className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors after:absolute after:-inset-2 after:content-['']", mode === "following" ? "bg-emerald-500" : "bg-zinc-300 dark:bg-zinc-700")}
                >
                  <span className={cn("absolute top-1 size-5 rounded-full bg-white shadow transition-all", mode === "following" ? "left-6" : "left-1")} />
                </button>
              </div>
              {error ? <p className="mt-2 text-xs text-red-600">{error}</p> : null}
            </div>
          ) : mode === "ios-tip" ? (
            <p className="mt-3 rounded-[20px] bg-white p-4 text-xs leading-relaxed text-zinc-500 ring-1 ring-black/[0.06] dark:bg-zinc-900 dark:ring-white/10">
              Want order updates? Tap <Share className="inline size-3.5 -translate-y-0.5" aria-label="Share" /> then{" "}
              <span className="font-medium text-zinc-900 dark:text-white">Add to Home Screen</span>, and order from the {storeName} app next time.
            </p>
          ) : null}
        </div>

        <div className="border-t border-black/[0.06] bg-white px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 dark:border-white/10 dark:bg-zinc-900">
          <a
            href={whatsappUrl}
            target={isMobile ? undefined : "_blank"}
            rel="noopener noreferrer"
            onClick={continueToWhatsApp}
            className="flex h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1fa855] text-[15px] font-bold text-white shadow-lg shadow-emerald-600/25 transition active:scale-[0.98]"
          >
            <MessageCircle className="size-5" />
            Send order on WhatsApp
          </a>
        </div>
      </div>
    </div>,
    document.getElementById("store-theme") ?? document.body,
  );
}
