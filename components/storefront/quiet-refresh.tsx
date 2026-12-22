"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const AWAY_MS = 5 * 60 * 1000;

/**
 * When a shopper comes back after 5+ minutes away (another app, tab or a
 * locked phone), update prices and stock on the page in place. Unlike a
 * reload, this keeps the cart, typed details, open dialogs and scroll position.
 */
export function QuietRefresh() {
  const router = useRouter();

  useEffect(() => {
    let hiddenAt: number | null = null;
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
      } else if (hiddenAt !== null) {
        const away = Date.now() - hiddenAt;
        hiddenAt = null;
        if (away >= AWAY_MS) router.refresh();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [router]);

  return null;
}
