"use client";

import { useMemo, useState } from "react";
import { Minus, Plus } from "lucide-react";

import { useCart } from "@/hooks/useCart";
import { formatMoney } from "@/lib/format";
import { activeVariants, inCart, lineStock, optionStockLabel, roomLeft } from "@/lib/stock";
import { cn } from "@/lib/utils";
import { toast } from "@/components/storefront/toast";

/** What the option picker needs; the store grid and the product page both map to this. */
export type ShopProduct = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price_cents: number;
  currency: string;
  stock_quantity: number | null;
  badge_text?: string | null;
  images: string[];
  product_variants: { id: string; name: string; price_cents: number; stock_quantity: number | null; is_active?: boolean }[];
};

/** Adds one of a product without options, if stock allows. Returns true when added. */
export function quickAdd(
  storeId: string,
  p: ShopProduct,
  cart: ReturnType<typeof useCart>,
) {
  const room = roomLeft(p.stock_quantity, inCart(cart.items, p.id, null));
  if (room < 1) {
    toast(p.stock_quantity === 0 ? `${p.name} is sold out` : `You have all ${p.stock_quantity} left in your cart`, "info");
    return false;
  }
  const otherStore = cart.storeId !== null && cart.storeId !== storeId && cart.items.length > 0;
  cart.addItem(storeId, {
    productId: p.id,
    name: p.name,
    slug: p.slug,
    price_cents: p.price_cents,
    currency: p.currency,
    imageUrl: p.images[0] ?? null,
    variant_id: null,
    variant_name: null,
    quantity: 1,
  });
  toast(otherStore ? `Started a new cart with ${p.name}` : `Added ${p.name}`);
  return true;
}

/**
 * Option grid, quantity and the Add button (kept at the bottom of the
 * screen). Stock counts what's already in the cart, the same rule checkout
 * and the server use.
 */
export function ProductOptions({
  storeId,
  product,
  onAdded,
  className,
}: {
  storeId: string;
  product: ShopProduct;
  onAdded?: () => void;
  className?: string;
}) {
  const cart = useCart();
  const variants = useMemo(
    () => [...activeVariants(product)].sort((a, b) => a.price_cents - b.price_cents),
    [product],
  );
  const firstAvailable = variants.find((v) => roomLeft(v.stock_quantity, inCart(cart.items, product.id, v.id)) > 0);
  const [variantId, setVariantId] = useState<string | null>(firstAvailable?.id ?? variants[0]?.id ?? null);
  const [qty, setQty] = useState(1);

  const variant = variants.find((v) => v.id === variantId) ?? null;
  const hasVariants = variants.length > 0;
  const stock = hasVariants ? (variant ? variant.stock_quantity : 0) : lineStock(product, null);
  const room = roomLeft(stock, inCart(cart.items, product.id, hasVariants ? variantId : null));
  const max = Math.min(room, 99);
  const unit = variant ? variant.price_cents : product.price_cents;
  const soldOut = max < 1;
  const qtyShown = Math.max(1, Math.min(qty, max));

  const add = () => {
    if (soldOut) return;
    const otherStore = cart.storeId !== null && cart.storeId !== storeId && cart.items.length > 0;
    cart.addItem(storeId, {
      productId: product.id,
      name: product.name,
      slug: product.slug,
      price_cents: unit,
      currency: product.currency,
      imageUrl: product.images[0] ?? null,
      variant_id: variant?.id ?? null,
      variant_name: variant?.name ?? null,
      quantity: qtyShown,
    });
    const what = `${qtyShown > 1 ? `${qtyShown} × ` : ""}${product.name}${variant ? ` (${variant.name})` : ""}`;
    toast(otherStore ? `Started a new cart with ${what}` : `Added ${what}`);
    setQty(1);
    onAdded?.();
  };

  return (
    <div className={className}>
      {hasVariants ? (
        <section className="mt-5">
          <h3 className="mb-2 text-sm font-semibold">Choose an option</h3>
          <div role="radiogroup" aria-label="Options" className="grid grid-cols-2 gap-2">
            {variants.map((v) => {
              const left = roomLeft(v.stock_quantity, inCart(cart.items, product.id, v.id));
              const out = left < 1;
              const label = out ? (v.stock_quantity === 0 ? "Sold out" : "All in your cart") : optionStockLabel(v.stock_quantity);
              const on = v.id === variantId;
              return (
                <button
                  key={v.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  disabled={out}
                  onClick={() => {
                    setVariantId(v.id);
                    setQty(1);
                  }}
                  className={cn(
                    "relative flex min-h-[62px] flex-col items-start justify-center rounded-2xl border px-3 py-2.5 text-left transition active:scale-[0.98]",
                    on
                      ? "border-zinc-900 bg-zinc-50 shadow-[inset_0_0_0_1px_rgb(24,24,27)] dark:border-white dark:bg-zinc-800 dark:shadow-[inset_0_0_0_1px_white]"
                      : "border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-700 dark:bg-zinc-900",
                    out && "cursor-not-allowed opacity-45",
                  )}
                >
                  <span className={cn("pr-10 text-sm font-semibold leading-tight", out && "line-through")}>{v.name}</span>
                  <span className="mt-0.5 text-[13px] tabular-nums text-zinc-600 dark:text-zinc-300">{formatMoney(v.price_cents, product.currency)}</span>
                  {label ? (
                    <span className={cn("absolute right-2.5 top-2 text-[10px] font-bold", out ? "text-zinc-500" : "text-orange-600")}>{label}</span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </section>
      ) : stock !== null && stock > 0 && stock <= 3 ? (
        <p className="mt-4 text-sm font-semibold text-orange-600">Only {stock} left</p>
      ) : null}

      {!soldOut ? (
        <section className="mt-5 flex items-center justify-between">
          <h3 className="text-sm font-semibold">Quantity</h3>
          <div className="flex items-center gap-1 rounded-full border border-zinc-200 p-1 dark:border-zinc-700">
            <button
              type="button"
              aria-label="Fewer"
              disabled={qtyShown <= 1}
              onClick={() => setQty(qtyShown - 1)}
              className="flex size-9 items-center justify-center rounded-full transition active:scale-90 disabled:opacity-30"
            >
              <Minus className="size-4" />
            </button>
            <span className="min-w-[2ch] text-center text-base font-semibold tabular-nums" aria-live="polite">{qtyShown}</span>
            <button
              type="button"
              aria-label="More"
              disabled={qtyShown >= max}
              onClick={() => setQty(qtyShown + 1)}
              className="flex size-9 items-center justify-center rounded-full transition active:scale-90 disabled:opacity-30"
            >
              <Plus className="size-4" />
            </button>
          </div>
        </section>
      ) : null}

      <div className="sticky bottom-0 -mx-4 mt-5 border-t border-black/[0.06] bg-white/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur dark:border-white/10 dark:bg-zinc-950/95">
        <button
          type="button"
          onClick={add}
          disabled={soldOut}
          className="flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-zinc-900 text-[15px] font-semibold text-white shadow-lg shadow-black/10 transition active:scale-[0.98] disabled:bg-zinc-300 disabled:text-zinc-600 disabled:shadow-none dark:bg-white dark:text-zinc-900"
        >
          {soldOut
            ? stock === 0 || (variant && variant.stock_quantity === 0)
              ? "Sold out"
              : "All available are in your cart"
            : `Add to cart · ${formatMoney(unit * qtyShown, product.currency)}`}
        </button>
      </div>
    </div>
  );
}
