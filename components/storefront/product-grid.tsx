"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Package, Plus, Search, X } from "lucide-react";

import { useCart } from "@/hooks/useCart";
import { slugify } from "@/lib/slugify";
import { activeVariants, isLowStock, isSoldOut } from "@/lib/stock";
import { cn } from "@/lib/utils";
import { quickAdd, type ShopProduct } from "@/components/storefront/product-options";
import { ProductSheet, priceLabel, shownBadge } from "@/components/storefront/product-sheet";

export type StorefrontProduct = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price_cents: number;
  currency: string;
  stock_quantity: number | null;
  is_active: boolean;
  category_id: string | null;
  categories?: { name: string } | null;
  sort_order: number | null;
  created_at: string;
  badge_text: string | null;
  badge_style: string;
  product_images: { url: string; sort_order: number }[];
  product_variants: {
    id: string;
    name: string;
    price_cents: number;
    stock_quantity: number | null;
    is_active: boolean;
  }[];
};

type ProductGridProps = {
  storeId: string;
  products: StorefrontProduct[];
  storeSlug: string;
  categories?: { id: string; name: string; sort_order: number }[];
  isCategoryPage?: boolean;
};

const OTHER = "More products";
const PREVIEW = 4;

function toShop(p: StorefrontProduct): ShopProduct {
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    description: p.description,
    price_cents: p.price_cents,
    currency: p.currency,
    stock_quantity: p.stock_quantity,
    badge_text: p.badge_text,
    images: [...p.product_images].sort((a, b) => a.sort_order - b.sort_order).map((i) => i.url),
    product_variants: p.product_variants,
  };
}

/** Seller's own order first (1, 2, …), then newest. */
function bySellerOrder(a: StorefrontProduct, b: StorefrontProduct) {
  const aAuto = !a.sort_order;
  const bAuto = !b.sort_order;
  if (aAuto && bAuto) return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  if (aAuto) return 1;
  if (bAuto) return -1;
  return (a.sort_order || 0) - (b.sort_order || 0);
}

function ProductCard({
  product,
  storeSlug,
  onOpen,
  onPlus,
  priority,
}: {
  product: ShopProduct;
  storeSlug: string;
  onOpen: (p: ShopProduct) => void;
  onPlus: (p: ShopProduct) => void;
  priority?: boolean;
}) {
  const soldOut = isSoldOut(product);
  const badge = shownBadge(product.badge_text) ?? (isLowStock(product) ? "Few left" : null);
  const options = activeVariants(product).length;
  return (
    <li className="min-w-0">
      <div className="group relative h-full overflow-hidden rounded-2xl bg-white ring-1 ring-black/[0.06] transition active:scale-[0.985] dark:bg-zinc-900 dark:ring-white/[0.08]">
        <a
          href={`/${storeSlug}/${product.slug}`}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
            e.preventDefault();
            onOpen(product);
          }}
          className="block focus-visible:outline-none"
          aria-label={`${product.name}, ${priceLabel(product)}${soldOut ? ", sold out" : ""}`}
        >
          <div className="relative aspect-square bg-zinc-100 dark:bg-zinc-800">
            {product.images[0] ? (
              <Image
                src={product.images[0]}
                alt=""
                fill
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 220px"
                className={cn("object-cover", soldOut && "grayscale opacity-60")}
                priority={priority}
              />
            ) : (
              <div className="flex h-full items-center justify-center">
                <Package className="size-9 text-zinc-400" aria-hidden />
              </div>
            )}
            {soldOut ? (
              <span className="absolute left-2 top-2 rounded-full bg-zinc-900/85 px-2 py-0.5 text-[10.5px] font-bold text-white">Sold out</span>
            ) : badge ? (
              <span className="absolute left-2 top-2 max-w-[75%] truncate rounded-full bg-white/95 px-2 py-0.5 text-[10.5px] font-bold text-orange-700 shadow-sm">{badge}</span>
            ) : null}
          </div>
          <div className="px-3 pb-3 pt-2.5">
            <h3 className="line-clamp-2 text-[13.5px] font-semibold leading-snug text-zinc-900 dark:text-zinc-50">{product.name}</h3>
            <p className="mt-0.5 text-[13px] font-medium tabular-nums text-zinc-700 dark:text-zinc-300">{priceLabel(product)}</p>
            {options > 1 ? <p className="text-[11.5px] text-zinc-500">{options} options</p> : null}
          </div>
        </a>
        {!soldOut ? (
          // Sits over the photo's corner; outside the link so it never opens the product by mistake.
          <div className="pointer-events-none absolute inset-x-0 top-0 aspect-square">
            <button
              type="button"
              onClick={() => onPlus(product)}
              aria-label={options > 0 ? `Choose ${product.name} options` : `Add ${product.name} to cart`}
              className="pointer-events-auto absolute bottom-2 right-2 flex size-9 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-lg shadow-black/25 ring-2 ring-white transition active:scale-90 dark:ring-zinc-900"
            >
              <Plus className="size-5" strokeWidth={2.5} />
            </button>
          </div>
        ) : null}
      </div>
    </li>
  );
}

export function ProductGrid({ storeId, products, storeSlug, categories: propCategories, isCategoryPage = false }: ProductGridProps) {
  const cart = useCart();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<ShopProduct | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [activeChip, setActiveChip] = useState<string>("all");
  const pushed = useRef(false);
  // A tapped chip stays lit until the shopper scrolls by hand.
  const chipLock = useRef<string | null>(null);

  const shop = useMemo(() => products.map(toShop), [products]);
  const bySlug = useMemo(() => new Map(shop.map((p) => [p.slug, p])), [shop]);
  const shopById = useMemo(() => new Map(shop.map((p) => [p.id, p])), [shop]);

  // ?product=<slug> opens the sheet, so the phone's Back button closes it.
  const syncFromUrl = useCallback(() => {
    const slug = new URLSearchParams(window.location.search).get("product");
    setOpen(slug ? bySlug.get(slug) ?? null : null);
    if (!slug) pushed.current = false;
  }, [bySlug]);
  useEffect(() => {
    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, [syncFromUrl]);

  const openProduct = useCallback((p: ShopProduct) => {
    const url = new URL(window.location.href);
    url.searchParams.set("product", p.slug);
    window.history.pushState(null, "", url.pathname + url.search + url.hash);
    pushed.current = true;
    setOpen(p);
  }, []);

  const closeProduct = useCallback(() => {
    setOpen(null);
    if (pushed.current) {
      pushed.current = false;
      window.history.back();
    } else {
      const url = new URL(window.location.href);
      if (url.searchParams.has("product")) {
        url.searchParams.delete("product");
        window.history.replaceState(null, "", url.pathname + url.search + url.hash);
      }
    }
  }, []);

  const onPlus = useCallback(
    (p: ShopProduct) => {
      if (activeVariants(p).length > 0) return openProduct(p);
      quickAdd(storeId, p, cart);
    },
    [cart, openProduct, storeId],
  );

  const groups = useMemo(() => {
    const map = new Map<string, StorefrontProduct[]>();
    for (const p of products) {
      const name = p.categories?.name || OTHER;
      if (!map.has(name)) map.set(name, []);
      map.get(name)!.push(p);
    }
    map.forEach((list) => list.sort(bySellerOrder));
    const order = new Map((propCategories ?? []).map((c) => [c.name, c.sort_order]));
    return Array.from(map.entries()).sort(([a], [b]) => {
      if (a === OTHER) return 1;
      if (b === OTHER) return -1;
      return (order.get(a) ?? 0) - (order.get(b) ?? 0) || a.localeCompare(b);
    });
  }, [products, propCategories]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter((p) => p.name.toLowerCase().includes(q) || (p.description ?? "").toLowerCase().includes(q) || (p.categories?.name ?? "").toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [products, query]);

  // Highlight the chip of the section being read: the one under the pinned
  // chips, "All" at the very top, the last one when the page can't scroll further.
  useEffect(() => {
    if (isCategoryPage || query) return;
    const ids = groups.map(([name]) => slugify(name));
    let frame = 0;
    const update = () => {
      frame = 0;
      if (chipLock.current) return;
      const els = ids.map((id) => document.getElementById(`category-${id}`)).filter(Boolean) as HTMLElement[];
      if (!els.length) return;
      const line = 140;
      if (els[0].getBoundingClientRect().top > line) return setActiveChip("all");
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      let current = els[0];
      for (const el of els) {
        const top = el.getBoundingClientRect().top;
        if (top <= line || (atBottom && top < window.innerHeight * 0.8)) current = el;
      }
      setActiveChip(current.id.replace("category-", ""));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const unlock = () => {
      chipLock.current = null;
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener("wheel", unlock, { passive: true });
    window.addEventListener("touchstart", unlock, { passive: true });
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("wheel", unlock);
      window.removeEventListener("touchstart", unlock);
      window.removeEventListener("keydown", unlock);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [groups, isCategoryPage, query]);

  const card = (p: StorefrontProduct, i: number) => (
    <ProductCard key={p.id} product={shopById.get(p.id) ?? toShop(p)} storeSlug={storeSlug} onOpen={openProduct} onPlus={onPlus} priority={i < 4} />
  );

  if (products.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-black/10 bg-white/60 px-6 py-16 text-center dark:border-white/10 dark:bg-zinc-900/40">
        <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-2xl bg-zinc-100 dark:bg-zinc-800">
          <Package className="size-7 text-muted-foreground/60" aria-hidden />
        </div>
        <p className="text-sm font-medium text-foreground/80">Coming soon</p>
        <p className="mt-1 text-sm text-muted-foreground">No products yet. Check back soon.</p>
      </div>
    );
  }

  const chipNames = groups.map(([name]) => name);
  const gridClass = "grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 xl:grid-cols-4";

  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-zinc-400" aria-hidden />
        <input
          type="search"
          inputMode="search"
          placeholder={`Search ${products.length} product${products.length === 1 ? "" : "s"}`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search products"
          className="h-11 w-full rounded-2xl border border-zinc-200 bg-white pl-10 pr-10 text-base outline-none transition placeholder:text-zinc-400 focus:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-900 sm:text-sm"
        />
        {query ? (
          <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-zinc-500">
            <X className="size-4" />
          </button>
        ) : null}
      </div>

      {!query && chipNames.length > 1 ? (
        <nav
          aria-label="Categories"
          className="sticky top-0 z-20 -mx-4 mt-2 flex gap-2 overflow-x-auto bg-[hsl(var(--background))]/90 px-4 py-2.5 backdrop-blur-xl [scrollbar-width:none] sm:-mx-6 sm:px-6 [&::-webkit-scrollbar]:hidden"
        >
          {isCategoryPage ? (
            <Link href={`/${storeSlug}`} className="shrink-0 whitespace-nowrap rounded-full border border-zinc-200 bg-white px-4 py-2 text-[13px] font-medium dark:border-zinc-700 dark:bg-zinc-900">
              All
            </Link>
          ) : (
            <button
              type="button"
              aria-current={activeChip === "all" ? "true" : undefined}
              onClick={() => {
                chipLock.current = "all";
                setActiveChip("all");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className={cn(
                "shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-[13px] font-medium transition",
                activeChip === "all" ? "border-[var(--accent)] bg-[var(--accent)] text-white" : "border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-900",
              )}
            >
              All
            </button>
          )}
          {(isCategoryPage ? (propCategories ?? []).map((c) => c.name) : chipNames).map((name) => {
            const id = slugify(name);
            const on = activeChip === id;
            const cls = cn(
              "shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-[13px] font-medium transition",
              on ? "border-[var(--accent)] bg-[var(--accent)] text-white" : "border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-900",
            );
            return isCategoryPage ? (
              <Link key={name} href={`/${storeSlug}/categories/${encodeURIComponent(name)}`} className={cls}>
                {name}
              </Link>
            ) : (
              <button
                key={name}
                type="button"
                aria-current={on ? "true" : undefined}
                className={cls}
                onClick={() => {
                  chipLock.current = id;
                  setActiveChip(id);
                  const el = document.getElementById(`category-${id}`);
                  if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 64, behavior: "smooth" });
                }}
              >
                {name}
              </button>
            );
          })}
        </nav>
      ) : (
        <div className="h-3" />
      )}

      {query ? (
        <section className="mt-3" aria-live="polite">
          <h2 className="mb-3 text-sm font-semibold text-zinc-600 dark:text-zinc-300">
            {results.length} result{results.length === 1 ? "" : "s"} for “{query.trim()}”
          </h2>
          {results.length ? (
            <ul className={gridClass}>{results.map(card)}</ul>
          ) : (
            <div className="py-12 text-center">
              <Package className="mx-auto mb-3 size-10 text-zinc-300" aria-hidden />
              <p className="font-medium">No products found</p>
              <p className="text-sm text-muted-foreground">Try another word</p>
            </div>
          )}
        </section>
      ) : (
        <div className="space-y-7">
          {groups.map(([name, list]) => {
            const showAll = isCategoryPage || expanded[name] || list.length <= PREVIEW;
            const shown = showAll ? list : list.slice(0, PREVIEW);
            return (
              <section key={name} id={`category-${slugify(name)}`} className="scroll-mt-20">
                <div className="mb-2.5 flex items-baseline justify-between">
                  <h2 className="text-[17px] font-bold tracking-tight">{name}</h2>
                  <span className="text-xs text-zinc-500">{list.length} item{list.length === 1 ? "" : "s"}</span>
                </div>
                <ul className={gridClass}>{shown.map(card)}</ul>
                {!showAll ? (
                  <button
                    type="button"
                    onClick={() => setExpanded((x) => ({ ...x, [name]: true }))}
                    className="mt-3 flex h-11 w-full items-center justify-center rounded-2xl border border-zinc-200 bg-white text-sm font-semibold transition active:scale-[0.99] dark:border-zinc-700 dark:bg-zinc-900"
                  >
                    Show all {list.length} in {name}
                  </button>
                ) : null}
              </section>
            );
          })}
        </div>
      )}

      <ProductSheet storeId={storeId} product={open} onClose={closeProduct} />
    </div>
  );
}
