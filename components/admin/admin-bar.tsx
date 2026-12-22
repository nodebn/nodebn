"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, BellOff, Download, LogOut, Share } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
type AlertState = "loading" | "hidden" | "off" | "on" | "denied";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/**
 * Top of the admin page: install it as its own "NodeBN Admin" app, and sign
 * out (for a shared or lost phone). Installing only saves a shortcut with the
 * admin icon; every visit still checks the login and admin list on the server.
 */
export function AdminBar() {
  const router = useRouter();
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);
  const [standalone, setStandalone] = useState(true);
  const [ios, setIos] = useState(false);
  const [showIosHelp, setShowIosHelp] = useState(false);
  const [alerts, setAlerts] = useState<AlertState>("loading");
  const [alertMsg, setAlertMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // New-store alerts for this device (separate from seller order alerts).
  useEffect(() => {
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setAlerts("hidden");
      if (Notification.permission === "denied") return setAlerts("denied");
      const reg = await navigator.serviceWorker.register("/sw.js");
      const sub = await reg.pushManager.getSubscription();
      if (!sub || Notification.permission !== "granted") return setAlerts("off");
      const res = await fetch(`/api/admin/push?endpoint=${encodeURIComponent(sub.endpoint)}`, { cache: "no-store" });
      setAlerts(res.ok && (await res.json()).on ? "on" : "off");
    })().catch(() => setAlerts("hidden"));
  }, []);

  const alertsOn = async () => {
    setBusy(true);
    setAlertMsg(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return setAlerts(permission === "denied" ? "denied" : "off");
      const keyRes = await fetch("/api/push/public-key");
      if (!keyRes.ok) throw new Error("Alerts are not set up on the server yet.");
      const { publicKey } = await keyRes.json();
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) }));
      const res = await fetch("/api/admin/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: sub.toJSON() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Could not turn on alerts.");
      setAlerts("on");
      setAlertMsg(json.sent > 0 ? "Test alert sent to this device." : "Alerts are on.");
    } catch (e) {
      setAlertMsg(e instanceof Error ? e.message : "Could not turn on alerts.");
    } finally {
      setBusy(false);
    }
  };

  const alertsOff = async () => {
    setBusy(true);
    setAlertMsg(null);
    try {
      const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
      // Only leave the admin list: seller order alerts on this device keep working.
      if (sub) await fetch("/api/admin/push", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
      setAlerts("off");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    setStandalone(
      window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true,
    );
    const ua = navigator.userAgent;
    setIos(/iPhone|iPad|iPod/.test(ua) || (ua.includes("Mac") && navigator.maxTouchPoints > 1));
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const signOut = async () => {
    await createBrowserSupabaseClient().auth.signOut();
    router.replace("/login?next=/admin");
    router.refresh();
  };

  const canInstall = !standalone && (installEvent || ios);

  return (
    <div className="mb-4">
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full bg-neutral-900 px-3 py-1 text-xs font-semibold text-white dark:bg-neutral-100 dark:text-neutral-900">
          NodeBN Admin
        </span>
        <div className="flex flex-wrap justify-end gap-2">
          {(alerts === "off" || alerts === "on") && (
            <Button size="sm" variant={alerts === "on" ? "secondary" : "outline"} disabled={busy} onClick={alerts === "on" ? alertsOff : alertsOn}>
              {alerts === "on" ? <Bell className="mr-1 h-4 w-4" /> : <BellOff className="mr-1 h-4 w-4" />}
              {alerts === "on" ? "New store alerts on" : "Get new store alerts"}
            </Button>
          )}
          {canInstall && (
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                if (installEvent) {
                  await installEvent.prompt();
                  setInstallEvent(null);
                } else {
                  setShowIosHelp((v) => !v);
                }
              }}
            >
              <Download className="mr-1 h-4 w-4" /> Install app
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={signOut}>
            <LogOut className="mr-1 h-4 w-4" /> Sign out
          </Button>
        </div>
      </div>
      {alertMsg && <p className="mt-2 text-xs text-muted-foreground">{alertMsg}</p>}
      {alerts === "denied" && (
        <p className="mt-2 text-xs text-muted-foreground">Notifications are blocked for this site. Allow them in your phone or browser settings to get new store alerts.</p>
      )}
      {ios && !standalone && alerts !== "on" && (
        <p className="mt-2 text-xs text-muted-foreground">On iPhone, alerts work in the installed NodeBN Admin app: tap Install app first.</p>
      )}
      {showIosHelp && (
        <p className="mt-2 rounded-md border bg-muted/40 p-2 text-sm">
          In <strong>Safari</strong>, tap <Share className="inline h-4 w-4 -translate-y-0.5" aria-label="Share" /> then{" "}
          <strong>Add to Home Screen</strong>. It appears as <strong>NodeBN Admin</strong> with an orange ADMIN icon.
        </p>
      )}
    </div>
  );
}
