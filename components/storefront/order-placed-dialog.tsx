"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, CheckCircle2, MessageCircle, Share } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { isFollowingStore, orderNumber, rememberFollowing, setLastOrderState } from "@/lib/last-order";
import { isIosDevice, linkDeviceToOrder, pushSupported } from "@/lib/order-updates-client";

type NotifyMode = "loading" | "offer" | "following" | "ios-tip" | "none";

/**
 * Shown right after an order is saved: confirms the order, offers order
 * updates, and opens WhatsApp from the shopper's own tap (phones only open
 * apps reliably from a direct tap).
 */
export function OrderPlacedDialog({
  open,
  onOpenChange,
  storeId,
  storeName,
  orderId,
  whatsappUrl,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  storeId: string;
  storeName: string;
  orderId: string;
  whatsappUrl: string;
}) {
  const [mode, setMode] = useState<NotifyMode>("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tried = useRef<string | null>(null);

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

  const isMobile = typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const no = orderNumber(orderId);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <div className="mx-auto mb-1 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950">
            <CheckCircle2 className="h-7 w-7 text-emerald-600" />
          </div>
          <DialogTitle className="text-center">Order {no} placed</DialogTitle>
          <DialogDescription className="text-center">
            Send your order to {storeName} on WhatsApp to complete it.
          </DialogDescription>
        </DialogHeader>

        {mode === "offer" && (
          <button
            type="button"
            onClick={notifyMe}
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 disabled:opacity-60 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
          >
            <Bell className="h-4 w-4" />
            {busy ? "Turning on…" : "Notify me about this order"}
          </button>
        )}
        {mode === "following" && (
          <p className="flex items-center justify-center gap-2 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
            <Bell className="h-4 w-4" /> You&apos;ll get updates for order {no}
          </p>
        )}
        {mode === "ios-tip" && (
          <p className="rounded-lg bg-muted px-4 py-3 text-xs text-muted-foreground">
            Want order updates? Tap <Share className="inline h-3.5 w-3.5 -translate-y-0.5" aria-label="Share" /> then{" "}
            <span className="font-medium text-foreground">Add to Home Screen</span>, and order from the {storeName} app next time.
          </p>
        )}
        {error && <p className="text-center text-xs text-red-600">{error}</p>}

        <a
          href={whatsappUrl}
          target={isMobile ? undefined : "_blank"}
          rel="noopener noreferrer"
          onClick={continueToWhatsApp}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#25D366] px-4 py-3 text-sm font-semibold text-white"
        >
          <MessageCircle className="h-4 w-4" />
          Continue to WhatsApp
        </a>
      </DialogContent>
    </Dialog>
  );
}
