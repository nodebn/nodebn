import type { Metadata } from "next";
import { getStoreFulfilment } from "@/lib/store-fulfilment";
import Link from "next/link";
import { linkPreview } from "@/lib/link-preview";
import { cache } from "react";
import { notFound } from "next/navigation";

import { Checkout } from "@/components/storefront/checkout";
import { FloatingCart } from "@/components/storefront/floating-cart";
import { ProductGrid } from "@/components/storefront/product-grid";
import { StoreHeader } from "@/components/storefront/store-header";
import { getStoreHighlights } from "@/lib/store-highlights";
import { getStoreAccent } from "@/lib/store-accent";
import { accentVars } from "@/lib/accent";
import { storeCover } from "@/lib/store-cover";
import { getStoreTrust } from "@/lib/store-trust";
import { Toaster } from "@/components/storefront/toast";
import { BRAND_NAME } from "@/lib/brand";
import { getPublicSupabase, getServerSupabase } from "@/lib/supabase/public";
import type { StorefrontProduct } from "@/components/storefront/product-grid";
import { storeAppMetadata } from "@/lib/store-icons";
import { QuietRefresh } from "@/components/storefront/quiet-refresh";
import { showsBranding, showsVerifiedTick } from "@/lib/plans";
import { getStorePlan, storeTitle } from "@/lib/store-plan";
import { storeHasPocket } from "@/lib/pocket-pay";

type PageProps = {
  params: { slug: string; category: string };
};

const getStoreBySlug = cache(async function getStoreBySlug(slug: string) {
  const supabase = getPublicSupabase();
  const normalized = slug.trim().toLowerCase();

  const { data: store, error } = await supabase
    .from("stores")
    .select("id, name, slug, description, logo_url, whatsapp_number, owner_id, updated_at, theme_color, cover_url, is_verified, created_at")
    .eq("slug", normalized)
    .eq("is_active", true)
    .maybeSingle();

  if (error) {
    console.error("[store page]", error.message);
    return null;
  }

  return store;
});

const getSubscriptionForUser = getStorePlan;

async function getStoreCounts(storeId: string) {
  const supabase = getServerSupabase();
  // Get counts for the store (only active items)
  const [productsRes, servicesRes, promosRes, categoriesRes, paymentsRes] = await Promise.all([
    supabase.from('products').select('id', { count: 'exact', head: true }).eq('store_id', storeId).eq('is_active', true),
    supabase.from('services').select('id', { count: 'exact', head: true }).eq('store_id', storeId).eq('is_active', true),
    supabase.from('promo_codes').select('id', { count: 'exact', head: true }).eq('store_id', storeId).eq('is_active', true),
    supabase.from('categories').select('id', { count: 'exact', head: true }).eq('store_id', storeId),
    supabase.from('payments').select('id', { count: 'exact', head: true }).eq('store_id', storeId).eq('is_active', true),
  ]);

  const counts = {
    products: productsRes.count || 0,
    services: servicesRes.count || 0,
    promos: promosRes.count || 0,
    categories: categoriesRes.count || 0,
    payments: paymentsRes.count || 0,
  };


  return counts;
}

interface ProductRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price_cents: number;
  currency: string;
  stock_quantity: number | null;
  category_id: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  badge_text: string | null;
  badge_style: string;
}

function normalizeProduct(row: ProductRow, categoryMap: Record<string, string>, images: { url: string; alt_text: string | null; sort_order: number }[], variants: { id: string; product_id: string; name: string; price_cents: number; stock_quantity: number | null; is_active: boolean }[]): StorefrontProduct {
  const categories = row.category_id ? { name: categoryMap[row.category_id] } : null;

  return {
    id: row.id,
    name: row.name || 'Unnamed Product',
    slug: row.slug || row.id,
    description: row.description,
    price_cents: row.price_cents ?? 0,
    currency: row.currency || 'BND',
    is_active: row.is_active ?? true,
    category_id: row.category_id,
    stock_quantity: row.stock_quantity ?? null,
    categories,
    sort_order: row.sort_order,
    created_at: row.created_at,
    badge_text: row.badge_text ?? null,
    badge_style: row.badge_style ?? 'neutral',
    product_images: images,
    product_variants: variants,
  };
}

async function getCategoriesForStore(storeId: string): Promise<{ id: string; name: string; sort_order: number }[]> {
  const supabase = getPublicSupabase();
  const { data, error } = await supabase
    .from("categories")
    .select("id, name, sort_order")
    .eq("store_id", storeId)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    console.error("[categories]", error.message);
    return [];
  }

  return (data as { id: string; name: string; sort_order: number }[]) || [];
}

async function getProductsForCategory(storeId: string, categoryName: string, categoryMap: Record<string, string>): Promise<StorefrontProduct[]> {
  const supabase = getServerSupabase();

  // Find category id by name
  const categoryId = Object.keys(categoryMap).find(key => categoryMap[key] === categoryName);
  if (!categoryId) return [];

  // Fetch products
  const { data: productsData, error: productsError } = await supabase
    .from("products")
    .select("id, name, slug, description, price_cents, currency, stock_quantity, category_id, is_active, sort_order, created_at, badge_text, badge_style")
    .eq("store_id", storeId)
    .eq("category_id", categoryId)
    .eq("is_active", true);

  if (productsError) {
    console.error("[products] Query error:", productsError.message);
    return [];
  }

  if (!productsData || productsData.length === 0) return [];

  // Fetch images for these products
  const productIds = productsData.map(p => p.id);
  // Images and variants in parallel, each in one request for all products.
  const [imagesRes, variantsRes] = await Promise.all([
    supabase
      .from("product_images")
      .select("product_id, url, alt_text, sort_order")
      .in("product_id", productIds),
    supabase
      .from("product_variants")
      .select("id, product_id, name, price_cents, stock_quantity, is_active")
      .in("product_id", productIds)
      .eq("is_active", true),
  ]);
  const imagesData = imagesRes.data;
  const imagesError = imagesRes.error;

  if (imagesError) {
    console.error("[images]", imagesError.message);
  }

  const imagesMap: Record<string, { url: string; alt_text: string | null; sort_order: number }[]> = {};
  (imagesData || []).forEach(img => {
    if (!imagesMap[img.product_id]) imagesMap[img.product_id] = [];
    imagesMap[img.product_id].push(img);
  });

  const variantsData = variantsRes.data;
  const variantsError = variantsRes.error;

  if (variantsError) {
    console.error("[variants]", variantsError.message);
  }

  const variantsMap: Record<string, { id: string; product_id: string; name: string; price_cents: number; stock_quantity: number | null; is_active: boolean }[]> = {};
  (variantsData || []).forEach(v => {
    if (!variantsMap[v.product_id]) variantsMap[v.product_id] = [];
    variantsMap[v.product_id].push(v);
  });

  const products = productsData.map(row => normalizeProduct(row, categoryMap, imagesMap[row.id] || [], variantsMap[row.id] || []));
  return products;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug, category } = params;
  const store = await getStoreBySlug(slug);

  if (!store) {
    return { title: "Store not found" };
  }

  return {
    ...storeTitle(
      (await getStorePlan(store.owner_id)).plan,
      `${category} - ${store.name}`,
      `Shop ${category} products from ${store.name}`,
    ),
    ...storeAppMetadata(store),
    ...linkPreview({
      title: `${decodeURIComponent(category)} · ${store.name}`,
      description: `Shop ${decodeURIComponent(category)} from ${store.name} and order on WhatsApp`,
      path: `/${store.slug}/categories/${category}`,
      image: { store: store.slug },
      version: store.updated_at,
    }),
  };
}

// Pages are cached and rebuilt in the background at most once a minute.
// Seller edits and new orders refresh them immediately (revalidatePath).
export const revalidate = 60;

// No pages are built ahead of time: each one is built on its first visit,
// then served from the cache (and refreshed as described above).
export async function generateStaticParams() {
  return [];
}

export default async function CategoryPage({ params }: PageProps) {
  const { slug, category } = params;
  const decodedCategory = decodeURIComponent(category);
  const store = await getStoreBySlug(slug);

  if (!store) {
    notFound();
  }

  const fulfilmentPromise = getStoreFulfilment(store.id);
  // Load independent data at the same time; products need the categories first.
  // Online payment (Pocket Pay): only stores NodeBN has switched it on for.
  const onlinePayment = await storeHasPocket(store.id).catch(() => false);
  const [subscription, counts, categoryRows] = await Promise.all([
    store.owner_id ? getSubscriptionForUser(store.owner_id) : Promise.resolve({ plan: 'free', status: 'active' }),
    getStoreCounts(store.id),
    getCategoriesForStore(store.id),
  ]);
  const categoryMap = categoryRows.reduce((map, cat) => {
    map[cat.id] = cat.name;
    return map;
  }, {} as Record<string, string>);
  const products = await getProductsForCategory(store.id, decodedCategory, categoryMap);

  const [fulfilment, highlights, accent, trust] = await Promise.all([fulfilmentPromise, getStoreHighlights(store.id), getStoreAccent(store), getStoreTrust(store.id, store.created_at)]);
  const cover = storeCover(store.cover_url, products, categoryRows);

  return (
    <div id="store-theme" style={accentVars(accent) as React.CSSProperties} className="min-h-screen bg-[hsl(var(--background))] bg-gradient-to-b from-zinc-100/90 via-[hsl(var(--background))] to-zinc-50/80 dark:from-zinc-950 dark:via-[hsl(var(--background))] dark:to-zinc-950">
      <StoreHeader
        name={store.name}
        description={store.description}
        logo_url={store.logo_url}
        highlights={highlights}
        cover={cover}
        verified={showsVerifiedTick(subscription.plan, store.is_verified)}
        trust={trust}
      />
      <Toaster />
      <main className="mx-auto max-w-6xl px-4 pb-28 pt-3 sm:px-6 sm:pt-6 lg:pb-10">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:gap-10">
          <div className="min-w-0 flex-1">
            <h2 className="sr-only">Products in {decodedCategory}</h2>
            <ProductGrid
              storeId={store.id}
              products={products}
              storeSlug={store.slug}
              categories={categoryRows}
              isCategoryPage={true}
            />
          </div>
          <aside id="store-checkout" className="w-full shrink-0 lg:sticky lg:top-4 lg:w-[min(100%,380px)] lg:overflow-y-auto lg:overscroll-contain lg:rounded-[20px] lg:[scrollbar-width:none] lg:[&::-webkit-scrollbar]:hidden">
            <Checkout
              storeId={store.id}
              storeName={store.name}
              ownerId={store.owner_id || ''}
              sellerWhatsappNumber={store.whatsapp_number}
              subscription={subscription}
              fulfilment={fulfilment}
              initialCounts={counts}
              onlinePayment={onlinePayment}
            />
          </aside>
        </div>
      </main>
      <FloatingCart storeId={store.id} />
      <QuietRefresh />
      {/* Paid plans don't show NodeBN branding */}
      {showsBranding(subscription.plan) ? (
        <footer className="border-t border-black/[0.06] bg-white/40 py-6 text-center text-xs text-muted-foreground backdrop-blur-sm dark:border-white/[0.08] dark:bg-zinc-950/40">
          Powered by{" "}
          <span className="font-semibold text-foreground">{BRAND_NAME}</span>
          {" · "}
          <Link href="/discover" className="underline-offset-2 hover:underline">Discover more stores</Link>
        </footer>
      ) : null}
    </div>
  );
}