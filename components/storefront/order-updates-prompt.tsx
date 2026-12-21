"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, CheckCircle2, Share, X } from "lucide-react";
import {
  getLastOrder,
  isFollowingStore,
  LAST_ORDER_EVENT,
  orderNumber,
  rememberFollowing,
  setLastOrderState,
} from "@/lib/last-order";

type Mode = "hidden" | "offer" | "ios-tip" | "following";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function pushSupported() {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

/** Link this device to an order. Assumes notification permission is granted. */
async function linkDeviceToOrder(orderId: string) {
  const keyRes = await fetch("/api/push/public-key");
  if (!keyRes.ok) throw new Error("no key");
  const { publicKey } = await keyRes.json();
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) }));
  const res = await fetch("/api/push/order-subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ orderId, subscription: sub.toJSON() }),
  });
  if (!res.ok) throw new Error("save failed");
}

/**
 * After a shopper orders (and comes back from WhatsApp), offers to notify
 * this device when the seller updates the order. Shoppers who already said
 * yes at this store are linked to new orders automatically.
 */
export function OrderUpdatesPrompt({ storeId, storeName }: { storeId: string; storeName: string }) {
  const [mode, setMode] = useState<Mode>("hidden");
  const [orderId, setOrderId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const autoTried = useRef<string | null>(null);

  const update = useCallback(async () => {
    const order = getLastOrder(storeId);
    if (!order || order.state !== "new") {
      setMode((m) => (m === "following" ? m : "hidden"));
      return;
    }
    setOrderId(order.orderId);

    if (!pushSupported()) {
      const ua = navigator.userAgent;
      const isIos = /iPhone|iPad|iPod/.test(ua) || (ua.includes("Mac") && navigator.maxTouchPoints > 1);
      setMode(isIos ? "ios-tip" : "hidden");
      return;
    }
    if (Notification.permission === "denied") {
      setMode("hidden");
      return;
    }

    // Already said yes at this store before: follow this order too, without asking.
    if (Notification.permission === "granted" && isFollowingStore(storeId) && autoTried.current !== order.orderId) {
      autoTried.current = order.orderId;
      try {
        await linkDeviceToOrder(order.orderId);
        setLastOrderState(storeId, "following");
        setMode("following");
        return;
      } catch {
        /* fall back to asking */
      }
    }
    setMode("offer");
  }, [storeId]);

  useEffect(() => {
    update();
    const onChange = () => update();
    window.addEventListener(LAST_ORDER_EVENT, onChange);
    window.addEventListener("focus", onChange);
    return () => {
      window.removeEventListener(LAST_ORDER_EVENT, onChange);
      window.removeEventListener("focus", onChange);
    };
  }, [update]);

  const dismiss = () => {
    setLastOrderState(storeId, "dismissed");
    setMode("hidden");
  };

  const follow = async () => {
    const order = getLastOrder(storeId);
    if (!order) return setMode("hidden");
    setBusy(true);
    setError(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        dismiss();
        return;
      }
      await linkDeviceToOrder(order.orderId);
      rememberFollowing(storeId);
      setLastOrderState(storeId, "following");
      setMode("following");
    } catch {
      setError("Couldn't turn on updates. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (mode === "hidden") return null;
  const no = orderId ? orderNumber(orderId) : "";

  return (
    <div
      role="region"
      aria-label="Order updates"
      className="sticky top-0 z-40 flex items-center gap-3 border-b border-emerald-200 bg-emerald-50/95 px-4 py-3 text-sm shadow-sm backdrop-blur dark:border-emerald-900 dark:bg-emerald-950/95"
    >
      {mode === "following" ? (
        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
      ) : (
        <Bell className="h-5 w-5 shrink-0 text-emerald-600" />
      )}
      <div className="min-w-0 flex-1">
        {mode === "offer" && (
          <>
            <p className="font-medium">Get notified about order {no}</p>
            <p className="text-xs text-muted-foreground">We&apos;ll let you know when {storeName} updates it.</p>
          </>
        )}
        {mode === "following" && (
          <>
            <p className="font-medium">🔔 You&apos;ll get updates for order {no}</p>
            <p className="text-xs text-muted-foreground">We&apos;ll notify you when {storeName} updates it.</p>
          </>
        )}
        {mode === "ios-tip" && (
          <>
            <p className="font-medium">Want order updates on your iPhone?</p>
            <p className="text-xs text-muted-foreground">
              Tap <Share className="inline h-3.5 w-3.5 -translate-y-0.5" aria-label="Share" /> then{" "}
              <span className="font-medium">Add to Home Screen</span>, and order from the {storeName} app next time.
            </p>
          </>
        )}
        {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
      </div>
      {mode === "offer" && (
        <button
          type="button"
          onClick={follow}
          disabled={busy}
          className="shrink-0 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-60"
        >
          {busy ? "…" : "Notify me"}
        </button>
      )}
      <button
        type="button"
        onClick={mode === "following" ? () => setMode("hidden") : dismiss}
        aria-label="Close"
        className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-black/5 dark:hover:bg-white/10"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
