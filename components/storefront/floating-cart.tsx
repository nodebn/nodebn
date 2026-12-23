"use client";

import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";

import { useCart } from "@/hooks/useCart";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

type Props = {
  storeId: string;
};

/**
 * Cart bar at the bottom of the screen (phones and tablets): what's in the
 * cart and the total, one tap to checkout. Hidden while checkout is on
 * screen, so it never covers the Place order button, and when the cart is empty.
 */
export function FloatingCart({ storeId }: Props) {
  const { storeId: cartStoreId, items, itemCount, totalCents, currency } = useCart();
  const count = cartStoreId === storeId ? itemCount : 0;
  const [checkoutVisible, setCheckoutVisible] = useState(false);

  useEffect(() => {
    const el = document.getElementById("store-checkout");
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setCheckoutVisible(e.isIntersecting), { rootMargin: "0px 0px -35% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  function goToCheckout() {
    const el = document.getElementById("store-checkout");
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 12, behavior: "smooth" });
  }

  const shown = count > 0 && !checkoutVisible;
  const names = Array.from(new Set(items.map((i) => i.name))).join(", ");

  return (
    <div
      aria-hidden={!shown}
      className={cn(
        "fixed inset-x-3 z-40 mx-auto max-w-md transition-all duration-300 lg:hidden",
        "bottom-[max(0.875rem,env(safe-area-inset-bottom,0px))]",
        shown ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0",
      )}
    >
      <button
        type="button"
        onClick={goToCheckout}
        tabIndex={shown ? 0 : -1}
        aria-label={`Cart, ${count} item${count === 1 ? "" : "s"}, ${formatMoney(totalCents, currency)}. Go to checkout`}
        className="flex h-[58px] w-full items-center gap-3 rounded-[20px] bg-zinc-900 pl-3 pr-2 text-left text-white shadow-2xl shadow-black/30 transition active:scale-[0.98] dark:bg-white dark:text-zinc-900"
      >
        <span key={count} className="flex size-8 shrink-0 items-center justify-center rounded-full bg-orange-500 text-sm font-bold text-white animate-in zoom-in-50 duration-300">
          {count > 99 ? "99+" : count}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-bold tabular-nums leading-tight">{formatMoney(totalCents, currency)}</span>
          <span className="block truncate text-[11.5px] opacity-70">{names}</span>
        </span>
        <span className="flex h-[42px] shrink-0 items-center gap-1 rounded-[14px] bg-white px-3.5 text-[13.5px] font-bold text-zinc-900 dark:bg-zinc-900 dark:text-white">
          Checkout <ChevronRight className="size-4" />
        </span>
      </button>
    </div>
  );
}
