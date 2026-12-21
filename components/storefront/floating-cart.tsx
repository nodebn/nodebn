"use client";

import { ShoppingBag } from "lucide-react";

import { useCart } from "@/hooks/useCart";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  storeId: string;
};

export function FloatingCart({ storeId }: Props) {
  const { storeId: cartStoreId, itemCount } = useCart();
  const count = cartStoreId === storeId ? itemCount : 0;

  function goToCheckout() {
    document
      .getElementById("store-checkout")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div
      className={cn(
        "fixed z-50 lg:hidden",
        "bottom-[max(1.25rem,env(safe-area-inset-bottom,0px))]",
        "right-[max(1.25rem,env(safe-area-inset-right,0px))]",
      )}
    >
      <Button
        type="button"
        size="icon"
        onClick={goToCheckout}
        className="relative h-14 w-14 rounded-full border-0 bg-gradient-to-br from-orange-500 to-pink-500 text-white shadow-lg shadow-orange-500/40 ring-2 ring-background transition-transform hover:scale-105 hover:from-orange-500 hover:to-pink-600 active:scale-95"
        aria-label={
          count > 0
            ? `Cart, ${count} items. Go to checkout`
            : "Go to checkout"
        }
      >
        {count > 0 ? (
          // Ring that pops out each time something is added to the cart.
          <span
            key={`ring-${count}`}
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-full bg-orange-400/60 animate-ping"
            style={{ animationIterationCount: 2 }}
          />
        ) : null}
        <ShoppingBag className="relative size-6" aria-hidden />
        {count > 0 ? (
          <span
            key={`badge-${count}`}
            className="absolute -right-1 -top-1 flex h-6 min-w-6 items-center justify-center rounded-full bg-white px-1 text-xs font-extrabold leading-none text-orange-600 shadow-md ring-2 ring-orange-500 animate-in zoom-in-50 duration-300"
          >
            {count > 99 ? "99+" : count}
          </span>
        ) : null}
      </Button>
    </div>
  );
}
