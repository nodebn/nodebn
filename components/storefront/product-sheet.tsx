"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Package, X } from "lucide-react";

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

/** Photos (swipe, or arrows on a computer), name, price and description. */
export function ProductIntro({ product, large = false }: { product: ShopProduct; large?: boolean }) {
  const [index, setIndex] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const [expanded, setExpanded] = useState(false);
  const [clamped, setClamped] = useState(false);
  const descRef = useRef<HTMLParagraphElement>(null);
  const badge = shownBadge(product.badge_text);
  const desc = product.description?.trim();
  const count = product.images.length;

  // "Read more" whenever the text is actually cut off on this screen.
  useEffect(() => {
    const el = descRef.current;
    if (!el || expanded) return;
    const check = () => setClamped(el.scrollHeight > el.clientHeight + 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [desc, expanded]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const onScroll = () => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const el = strip.current;
      if (!el) return;
      const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
      setIndex((prev) => (prev === i ? prev : i));
    });
  };
  const go = (i: number) => {
    const el = strip.current;
    if (!el) return;
    const to = Math.max(0, Math.min(count - 1, i));
    el.scrollTo({ left: to * el.clientWidth, behavior: "smooth" });
  };

  return (
    <div>
      <div className="group relative overflow-hidden rounded-3xl bg-zinc-100 dark:bg-zinc-800">
        {count ? (
          <div
            ref={strip}
            onScroll={onScroll}
            className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            style={{ touchAction: "pan-x pan-y" }}
          >
            {product.images.map((src, i) => (
              <div
                key={src + i}
                className={`relative w-full shrink-0 snap-center [scroll-snap-stop:always] ${large ? "aspect-square" : "aspect-[4/3] max-h-[36vh]"}`}
              >
                <Image
                  src={src}
                  alt={i === 0 ? product.name : `${product.name} photo ${i + 1}`}
                  fill
                  sizes="(max-width: 640px) 100vw, 512px"
                  className="pointer-events-none select-none object-cover"
                  draggable={false}
                  priority={i === 0}
                />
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
        {count > 1 ? (
          <>
            {/* Arrows for mouse users; phones swipe. */}
            {index > 0 ? (
              <button
                type="button"
                onClick={() => go(index - 1)}
                aria-label="Previous photo"
                className="absolute left-2 top-1/2 hidden size-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-zinc-800 shadow-md transition hover:bg-white [@media(hover:hover)]:flex"
              >
                <ChevronLeft className="size-5" />
              </button>
            ) : null}
            {index < count - 1 ? (
              <button
                type="button"
                onClick={() => go(index + 1)}
                aria-label="Next photo"
                className="absolute right-2 top-1/2 hidden size-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-zinc-800 shadow-md transition hover:bg-white [@media(hover:hover)]:flex"
              >
                <ChevronRight className="size-5" />
              </button>
            ) : null}
            <div className="absolute inset-x-0 bottom-2.5 flex justify-center gap-1.5">
              {product.images.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => go(i)}
                  aria-label={`Photo ${i + 1} of ${count}`}
                  aria-current={i === index ? "true" : undefined}
                  className={`h-1.5 rounded-full bg-white shadow transition-all duration-200 ${i === index ? "w-4" : "w-1.5 opacity-60"}`}
                />
              ))}
            </div>
          </>
        ) : null}
      </div>
      <h2 className="mt-4 text-[22px] font-bold leading-tight tracking-tight">{product.name}</h2>
      <p className="mt-1 text-[15px] font-semibold tabular-nums text-zinc-700 dark:text-zinc-200">{priceLabel(product)}</p>
      {desc ? (
        <div className="mt-2">
          <p ref={descRef} className={`whitespace-pre-line text-sm leading-relaxed text-zinc-600 dark:text-zinc-300 ${expanded ? "" : "line-clamp-3"}`}>
            {desc}
          </p>
          {!expanded && clamped ? (
            <button type="button" onClick={() => setExpanded(true)} className="mt-1 text-sm font-semibold text-zinc-900 underline-offset-2 hover:underline dark:text-white">
              Read more
            </button>
          ) : expanded ? (
            <button type="button" onClick={() => setExpanded(false)} className="mt-1 text-sm font-semibold text-zinc-900 underline-offset-2 hover:underline dark:text-white">
              Show less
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
  const startX = useRef(0);
  const axis = useRef<"down" | "other" | null>(null);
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
  // Only a clearly downward pull closes it; sideways swipes (photos) never move the sheet.
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    startY.current = (body.current?.scrollTop ?? 0) <= 0 ? t.clientY : null;
    startX.current = t.clientX;
    axis.current = null;
  };
  const onTouchMove = (e: React.TouchEvent) => {
    if (startY.current === null) return;
    const t = e.touches[0];
    const dy = t.clientY - startY.current;
    const dx = t.clientX - startX.current;
    if (!axis.current) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      axis.current = Math.abs(dy) > Math.abs(dx) * 1.2 && dy > 0 ? "down" : "other";
    }
    if (axis.current !== "down") return;
    setDrag(dy > 0 ? dy : 0);
  };
  const onTouchEnd = () => {
    if (drag > 110) onClose();
    else if (drag) setDrag(0);
    startY.current = null;
    axis.current = null;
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
          <ProductIntro key={product.id} product={product} />
          <ProductOptions key={product.id} storeId={storeId} product={product} onAdded={onClose} />
        </div>
      </div>
    </div>,
    document.getElementById("store-theme") ?? document.body,
  );
}
