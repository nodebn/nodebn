"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";

import { ProductOptions, type ShopProduct } from "@/components/storefront/product-options";
import { ProductIntro } from "@/components/storefront/product-sheet";
import { Toaster } from "@/components/storefront/toast";
import { accentVars } from "@/lib/accent";

type Store = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  whatsapp_number: string | null;
};

type Product = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price_cents: number;
  currency: string;
  stock_quantity: number | null;
  badge_text: string | null;
  badge_style: string;
  product_images: { id: string; url: string; sort_order: number }[];
  product_variants: { id: string; name: string; price_cents: number; stock_quantity: number | null }[];
};

type Props = {
  store: Store;
  product: Product;
  accent?: string | null;
};

/** A product opened from a shared link: same picker as the store's sheet, then back to the store. */
export function ProductPageClient({ store, product, accent = null }: Props) {
  const router = useRouter();
  // The store page is where shoppers go next (after Add, or Back): load it early.
  useEffect(() => {
    router.prefetch(`/${store.slug}`);
  }, [router, store.slug]);

  const shop: ShopProduct = useMemo(
    () => ({
      id: product.id,
      name: product.name,
      slug: product.slug,
      description: product.description,
      price_cents: product.price_cents,
      currency: product.currency,
      stock_quantity: product.stock_quantity,
      badge_text: product.badge_text,
      images: [...(product.product_images || [])].sort((a, b) => a.sort_order - b.sort_order).map((i) => i.url),
      product_variants: product.product_variants || [],
    }),
    [product],
  );

  return (
    <div id="store-theme" style={accentVars(accent) as React.CSSProperties} className="min-h-screen bg-white dark:bg-zinc-950">
      <Toaster />
      <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-black/[0.06] bg-white/90 px-2 py-2 backdrop-blur-xl dark:border-white/10 dark:bg-zinc-950/90">
        <Link href={`/${store.slug}`} className="flex h-10 items-center gap-1 rounded-full px-2.5 text-sm font-semibold text-zinc-800 active:bg-zinc-100 dark:text-zinc-100">
          <ChevronLeft className="size-5" aria-hidden />
          <span className="max-w-[60vw] truncate">{store.name}</span>
        </Link>
      </header>
      <main className="mx-auto max-w-5xl px-4 pt-4 md:grid md:grid-cols-2 md:gap-10 md:pt-8">
        <ProductIntro product={shop} large />
        <ProductOptions storeId={store.id} product={shop} onAdded={() => router.push(`/${store.slug}`)} className="md:pt-2" />
      </main>
    </div>
  );
}
