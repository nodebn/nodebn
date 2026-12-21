"use client";

import { hasOrderPrompt } from "@/lib/last-order";
import { useEffect, useState } from "react";
import { Share, X } from "lucide-react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const HIDE_DAYS = 30;

/**
 * Registers the service worker and, on phones, offers to add the store to
 * the home screen. Android/Chrome gets an Install button; iPhone/iPad get
 * instructions, because Safari has no install button for websites.
 */
export function InstallPrompt({ storeSlug, storeName, storeId }: { storeSlug: string; storeName: string; storeId?: string }) {
  const [mode, setMode] = useState<"hidden" | "android" | "ios">("hidden");
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const storageKey = `install-dismissed:${storeSlug}`;

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) return;

    // Don't stack two banners: the order-updates prompt goes first.
    if (storeId && hasOrderPrompt(storeId)) return;

    const dismissedAt = Number(localStorage.getItem(storageKey) || 0);
    if (Date.now() - dismissedAt < HIDE_DAYS * 24 * 60 * 60 * 1000) return;

    const ua = navigator.userAgent;
    const isIos = /iPhone|iPad|iPod/.test(ua) || (ua.includes("Mac") && navigator.maxTouchPoints > 1);
    const isMobile = isIos || /Android|Mobi/i.test(ua);
    if (!isMobile) return;

    if (isIos) {
      // Only Safari can add to the home screen on older iOS; show it there.
      const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|Instagram|FBAN|FBAV/.test(ua);
      if (isSafari) {
        const t = setTimeout(() => setMode("ios"), 3000);
        return () => clearTimeout(t);
      }
      return;
    }

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setMode("android");
    };
    const onInstalled = () => setMode("hidden");
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [storageKey, storeId]);

  const dismiss = () => {
    localStorage.setItem(storageKey, String(Date.now()));
    setMode("hidden");
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    setDeferred(null);
    if (outcome === "accepted") setMode("hidden");
    else dismiss();
  };

  if (mode === "hidden") return null;

  return (
    <div
      role="region"
      aria-label="Add to home screen"
      className="sticky top-0 z-40 flex items-center gap-3 border-b border-black/10 bg-white/95 px-4 py-3 text-sm shadow-sm backdrop-blur dark:border-white/10 dark:bg-zinc-900/95"
    >
      <div className="min-w-0 flex-1">
        <p className="font-medium">Get the {storeName} app</p>
        {mode === "ios" ? (
          <p className="text-xs text-muted-foreground">
            Tap <Share className="inline h-3.5 w-3.5 -translate-y-0.5" aria-label="Share" /> then
            {" "}<span className="font-medium">Add to Home Screen</span>
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">Add it to your home screen for quick ordering</p>
        )}
      </div>
      {mode === "android" && (
        <button
          type="button"
          onClick={install}
          className="shrink-0 rounded-lg bg-black px-3 py-2 text-xs font-semibold text-white dark:bg-white dark:text-black"
        >
          Install
        </button>
      )}
      <button
        type="button"
        onClick={dismiss}
        aria-label="Close"
        className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-black/5 dark:hover:bg-white/10"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
