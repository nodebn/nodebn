"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, BellOff, Share } from "lucide-react";
import { Button } from "@/components/ui/button";

type State = "loading" | "unsupported" | "ios-install" | "off" | "on" | "denied" | "error";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function isIos() {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes("Mac") && navigator.maxTouchPoints > 1);
}

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/**
 * Lets a seller turn on phone notifications for new orders on this device.
 * Alerts go only to the store owner's own devices.
 */
export function OrderAlertsCard({ allowed = true }: { allowed?: boolean }) {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    if (!supported) {
      // iPhones only allow notifications for apps added to the home screen.
      setState(isIos() && !isStandalone() ? "ios-install" : "unsupported");
      return;
    }
    if (Notification.permission === "denied") return setState("denied");
    const reg = await navigator.serviceWorker.register("/sw.js");
    const sub = await reg.pushManager.getSubscription();
    setState(sub && Notification.permission === "granted" ? "on" : "off");
  }, []);

  useEffect(() => {
    refresh().catch(() => setState("error"));
  }, [refresh]);

  const turnOn = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        return;
      }
      const res = await fetch("/api/push/public-key");
      if (!res.ok) throw new Error("Alerts are not set up on the server yet.");
      const { publicKey } = await res.json();
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) }));
      const save = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: sub.toJSON() }),
      });
      if (!save.ok) {
        const { error } = await save.json().catch(() => ({ error: null }));
        throw new Error(error || "Could not save this device. Please try again.");
      }
      setState("on");
      await sendTest();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const turnOff = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setState("off");
    } finally {
      setBusy(false);
    }
  };

  const sendTest = async () => {
    const res = await fetch("/api/push/test", { method: "POST" });
    const { sent } = await res.json().catch(() => ({ sent: 0 }));
    setMessage(sent > 0 ? `Test alert sent to ${sent} device${sent > 1 ? "s" : ""}.` : "Test alert could not be delivered.");
  };

  if (!allowed) {
    // Free plan: alerts are a Pro and Business feature.
    return (
      <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-950/40">
        <div className="flex items-start gap-3">
          <BellOff className="mt-0.5 h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold text-blue-900 dark:text-blue-100">📲 Get new-order alerts on your phone</p>
            <p className="text-blue-800/80 dark:text-blue-200/80">
              Know the moment a customer orders, even when this page is closed. Included in Pro and Business.
            </p>
            <Button size="sm" className="mt-3" asChild>
              <a href="/dashboard?tab=upgrade">See plans</a>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (state === "loading" || state === "unsupported" || state === "error") return null;

  return (
    <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-950/40">
      <div className="flex items-start gap-3">
        {state === "on" ? (
          <Bell className="mt-0.5 h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
        ) : (
          <BellOff className="mt-0.5 h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
        )}
        <div className="min-w-0 flex-1 text-sm">
          {state === "on" && (
            <>
              <p className="font-semibold text-blue-900 dark:text-blue-100">New order alerts are on for this device</p>
              <p className="text-blue-800/80 dark:text-blue-200/80">You&apos;ll get a notification whenever a customer places an order.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={sendTest} disabled={busy}>Send test alert</Button>
                <Button size="sm" variant="ghost" onClick={turnOff} disabled={busy}>Turn off</Button>
              </div>
            </>
          )}
          {state === "off" && (
            <>
              <p className="font-semibold text-blue-900 dark:text-blue-100">Get notified of new orders</p>
              <p className="text-blue-800/80 dark:text-blue-200/80">Receive a phone notification as soon as a customer orders, even when this page is closed.</p>
              <Button size="sm" className="mt-3" onClick={turnOn} disabled={busy}>
                {busy ? "Turning on…" : "Turn on order alerts"}
              </Button>
            </>
          )}
          {state === "ios-install" && (
            <>
              <p className="font-semibold text-blue-900 dark:text-blue-100">Get notified of new orders on your iPhone</p>
              <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-blue-800/90 dark:text-blue-200/90">
                <li>Open this page in <strong>Safari</strong></li>
                <li>Tap <Share className="inline h-3.5 w-3.5 -translate-y-0.5" aria-label="Share" /> then <strong>Add to Home Screen</strong></li>
                <li>Open <strong>NodeBN</strong> from your home screen and log in</li>
                <li>Tap <strong>Turn on order alerts</strong> here</li>
              </ol>
            </>
          )}
          {state === "denied" && (
            <>
              <p className="font-semibold text-blue-900 dark:text-blue-100">Notifications are blocked</p>
              <p className="text-blue-800/80 dark:text-blue-200/80">
                To get order alerts, allow notifications for this site in your phone or browser settings, then reload this page.
              </p>
            </>
          )}
          {message && <p className="mt-2 text-xs text-blue-900/80 dark:text-blue-200/80">{message}</p>}
        </div>
      </div>
    </div>
  );
}
