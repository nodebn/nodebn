"use client";

import { useEffect, useState } from "react";
import { Share2, X } from "lucide-react";

/**
 * Verified store cards on the dashboard:
 * - on Pro/Business: a one-time celebration with "Share the news";
 * - on Free: the tick is hidden, with a way to upgrade (stays until they do).
 */
export function VerifiedCard({ storeId, storeName, storeSlug, verified, paid }: { storeId: string; storeName: string; storeSlug: string; verified: boolean; paid: boolean }) {
  const key = `nodebn:verified-celebrated:${storeId}`;
  const [showCelebration, setShowCelebration] = useState(false);
  const [shared, setShared] = useState(false);
  useEffect(() => {
    try {
      setShowCelebration(verified && paid && !localStorage.getItem(key));
    } catch {
      setShowCelebration(false);
    }
  }, [key, verified, paid]);

  if (!verified) return null;

  if (!paid) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/40">
        <p className="font-semibold text-amber-900 dark:text-amber-100">Your ✓ Verified tick is hidden</p>
        <p className="mt-1 text-sm text-amber-800 dark:text-amber-200">
          NodeBN has verified {storeName}, but the tick only shows on Pro and Business. Upgrade to show it next to your store name and be listed first on Discover.
        </p>
        <a href="/dashboard?tab=upgrade" className="mt-3 inline-flex h-9 items-center rounded-lg bg-amber-900 px-4 text-sm font-semibold text-white">
          See plans
        </a>
      </div>
    );
  }

  if (!showCelebration) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(key, String(Date.now()));
    } catch {
      /* storage unavailable */
    }
    setShowCelebration(false);
  };

  const share = async () => {
    const url = `${window.location.origin}/${storeSlug}`;
    const text = `${storeName} is now NodeBN Verified ✓ Shop with us and order on WhatsApp:`;
    try {
      if (navigator.share) {
        await navigator.share({ title: storeName, text, url });
      } else {
        await navigator.clipboard.writeText(`${text} ${url}`);
      }
      setShared(true);
    } catch {
      /* closed the share menu */
    }
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-sky-200 bg-gradient-to-br from-sky-50 to-white p-4 dark:border-sky-900 dark:from-sky-950/50 dark:to-transparent">
      <button type="button" onClick={dismiss} aria-label="Close" className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-full text-sky-700/70">
        <X className="size-4" />
      </button>
      <p className="pr-8 text-lg font-bold">🎉 {storeName} is now Verified ✓</p>
      <p className="mt-1 text-sm text-muted-foreground">
        Shoppers now see the ✓ tick next to your store name, and your store is shown first on Discover. Tell your customers!
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => void share()} className="inline-flex h-9 items-center gap-2 rounded-lg bg-sky-600 px-4 text-sm font-semibold text-white">
          <Share2 className="size-4" /> {shared ? "Shared ✓" : "Share the news"}
        </button>
        <a href={`/${storeSlug}`} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center rounded-lg border px-4 text-sm font-medium">
          See my store
        </a>
      </div>
    </div>
  );
}
