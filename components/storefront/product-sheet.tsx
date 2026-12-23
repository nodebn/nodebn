"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { Package, X } from "lucide-react";

import { formatMoney } from "@/lib/format";
import { activeVariants } from "@/lib/stock";
import { ProductOptions, type ShopProduct } from "@/components/storefront/product-options";

/** Hides seller badges that only say what every listed product already is. */
export function shownBadge(text: string | null | undefined) {
  const t = (text ?? "").trim();
  if (!t || /^(available|in stock|ready( stock)?)$/i.test(t)) return null;
  return t;
}

export function priceLabel(p: ShopProduct) {
  const vs = activeVariants(p);
  if (!vs.length) return formatMoney(p.price_cents, p.currency);
  const prices = vs.map((v) => v.price_cents);
  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  return lo === hi ? formatMoney(lo, p.currency) : `From ${formatMoney(lo, p.currency)}`;
}

/** Photos (swipe for more), name, price and description. */
export function ProductIntro({ product, large = false }: { product: ShopProduct; large?: boolean }) {
  const [index, setIndex] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const badge = shownBadge(product.badge_text);
  const desc = product.description?.trim();
  return (
    <div>
      <div className="relative overflow-hidden rounded-3xl bg-zinc-100 dark:bg-zinc-800">
        {product.images.length ? (
          <div
            ref={strip}
            onScroll={(e) => {
              const el = e.currentTarget;
              setIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
            }}
            className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {product.images.map((src, i) => (
              <div key={src + i} className={`relative w-full shrink-0 snap-center ${large ? "aspect-square" : "aspect-[4/3] max-h-[36vh]"}`}>
                <Image src={src} alt={i === 0 ? product.name : `${product.name} photo ${i + 1}`} fill sizes="(max-width: 640px) 100vw, 512px" className="object-cover" priority={i === 0} />
              </div>
            ))}
          </div>
        ) : (
          <div className={`flex w-full items-center justify-center ${large ? "aspect-square" : "aspect-[4/3] max-h-[30vh]"}`}>
            <Package className="size-12 text-zinc-400" aria-hidden />
          </div>
        )}
        {badge ? (
          <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-zinc-800 shadow-sm">{badge}</span>
        ) : null}
        {product.images.length > 1 ? (
          <div className="absolute inset-x-0 bottom-2.5 flex justify-center gap-1.5" aria-hidden>
            {product.images.map((_, i) => (
              <span key={i} className={`h-1.5 rounded-full bg-white shadow transition-all ${i === index ? "w-4" : "w-1.5 opacity-60"}`} />
            ))}
          </div>
        ) : null}
      </div>
      <h2 className="mt-4 text-[22px] font-bold leading-tight tracking-tight">{product.name}</h2>
      <p className="mt-1 text-[15px] font-semibold tabular-nums text-zinc-700 dark:text-zinc-200">{priceLabel(product)}</p>
      {desc ? (
        <div className="mt-2">
          <p className={`whitespace-pre-line text-sm leading-relaxed text-zinc-600 dark:text-zinc-300 ${expanded ? "" : "line-clamp-3"}`}>{desc}</p>
          {!expanded && (desc.length > 160 || desc.split("\n").length > 3) ? (
            <button type="button" onClick={() => setExpanded(true)} className="mt-1 text-sm font-semibold text-zinc-900 underline-offset-2 hover:underline dark:text-white">
              Read more
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Product options as a sheet over the store: the store stays put underneath,
 * so closing it returns shoppers exactly where they were. No page load.
 */
export function ProductSheet({
  storeId,
  product,
  onClose,
}: {
  storeId: string;
  product: ShopProduct | null;
  onClose: () => void;
}) {
  const [mounted, setMounted] = useState(false);
  const [drag, setDrag] = useState(0);
  const startY = useRef<number | null>(null);
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!product) return;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    body.current?.scrollTo({ top: 0 });
    setDrag(0);
    return () => {
      html.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [product, onClose]);

  if (!mounted || !product) return null;

  // Pull down from the top of the sheet to close it.
  const onTouchStart = (e: React.TouchEvent) => {
    startY.current = (body.current?.scrollTop ?? 0) <= 0 ? e.touches[0].clientY : null;
  };
  const onTouchMove = (e: React.TouchEvent) => {
    if (startY.current === null) return;
    const dy = e.touches[0].clientY - startY.current;
    setDrag(dy > 0 ? dy : 0);
  };
  const onTouchEnd = () => {
    if (drag > 110) onClose();
    else setDrag(0);
    startY.current = null;
  };

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center" role="presentation">
      <div className="absolute inset-0 bg-black/45 animate-in fade-in duration-200" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={product.name}
        style={{ transform: drag ? `translateY(${drag}px)` : undefined, transition: drag ? "none" : undefined }}
        className="relative flex max-h-[92dvh] w-full flex-col rounded-t-[28px] bg-white shadow-2xl transition-transform duration-200 animate-in slide-in-from-bottom-8 fade-in dark:bg-zinc-950 sm:max-w-lg sm:rounded-[28px]"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      >
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden>
          <span className="h-1.5 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 z-10 flex size-9 items-center justify-center rounded-full bg-white/90 text-zinc-700 shadow-md backdrop-blur transition active:scale-90 dark:bg-zinc-800/90 dark:text-zinc-100"
        >
          <X className="size-[18px]" />
        </button>
        <div ref={body} className="overflow-y-auto overscroll-contain px-4 pt-3 sm:pt-4">
          <ProductIntro product={product} />
          <ProductOptions key={product.id} storeId={storeId} product={product} onAdded={onClose} />
        </div>
      </div>
    </div>,
    document.getElementById("store-theme") ?? document.body,
  );
}
