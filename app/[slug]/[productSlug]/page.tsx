import { notFound } from "next/navigation";
import { linkPreview } from "@/lib/link-preview";
import { Metadata } from "next";
import { cache } from "react";

import { getPublicSupabase } from "@/lib/supabase/public";
import { ProductPageClient } from "@/components/storefront/product-page";
import { getStoreAccent } from "@/lib/store-accent";
import { storeAppMetadata } from "@/lib/store-icons";
import { InstallPrompt } from "@/components/install-prompt";
import { OrderUpdatesPrompt } from "@/components/storefront/order-updates-prompt";
import { QuietRefresh } from "@/components/storefront/quiet-refresh";
import { getStorePlan, storeTitle } from "@/lib/store-plan";

type PageProps = {
  params: { slug: string; productSlug: string };
};

// Shared by generateMetadata and the page, so the queries run once per request.
const getStoreAndProduct = cache(async function getStoreAndProduct(storeSlug: string, productSlug: string) {
  const supabase = getPublicSupabase();

  const { data: store } = await supabase
    .from("stores")
    .select("id, name, slug, description, whatsapp_number, theme_color, logo_url, owner_id, updated_at")
    .eq("slug", storeSlug)
    .eq("is_active", true)
    .single();

  if (!store) return null;

  const { data: product } = await supabase
    .from("products")
    .select("*, stock_quantity, badge_text, badge_style")
    .eq("store_id", store.id)
    .eq("slug", productSlug)
    .eq("is_active", true)
    .single();

  if (!product) return null;

  const [
    { data: productImages, error: imagesError },
    { data: productVariants, error: variantsError },
  ] = await Promise.all([
    supabase
      .from("product_images")
      .select("id, url, sort_order, variant_id")
      .eq("product_id", product.id),
    supabase
      .from("product_variants")
      .select("id, name, price_cents, stock_quantity")
      .eq("product_id", product.id)
      .eq("is_active", true),
  ]);
  if (imagesError) console.error('Images fetch error:', imagesError);
  if (variantsError) console.error('Variants fetch error:', variantsError);

  const fullProduct = {
    ...product,
    product_images: productImages || [],
    product_variants: productVariants || [],
  };

  return { store, product: fullProduct };
});

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug, productSlug } = params;
  const data = await getStoreAndProduct(slug, productSlug);

  if (!data) {
    return { title: "Product not found" };
  }

  const { store, product } = data;

  return {
    ...storeTitle(
      (await getStorePlan(store.owner_id)).plan,
      `${product.name} - ${store.name}`,
      product.description || `${product.name} from ${store.name}`,
    ),
    ...storeAppMetadata(store),
    ...linkPreview({
      title: `${product.name} · ${store.name}`,
      description: product.description || `Order ${product.name} from ${store.name} on WhatsApp`,
      path: `/${store.slug}/${product.slug}`,
      image: { store: store.slug, product: product.slug },
      version: [product.updated_at, store.updated_at].filter(Boolean).sort().pop() ?? null,
    }),
  };
}

// Cached and rebuilt in the background at most once a minute.
// Seller edits and new orders refresh it immediately (revalidatePath).
export const revalidate = 60;

// No pages are built ahead of time: each one is built on its first visit,
// then served from the cache (and refreshed as described above).
export async function generateStaticParams() {
  return [];
}

export default async function ProductPage({ params }: PageProps) {
  const { slug, productSlug } = params;
  const data = await getStoreAndProduct(slug, productSlug);

  if (!data) {
    notFound();
  }

  const { store, product } = data;

  return (
    <>
      <InstallPrompt storeSlug={store.slug} storeName={store.name} storeId={store.id} />
      <OrderUpdatesPrompt storeId={store.id} storeName={store.name} />
      <QuietRefresh />
      <ProductPageClient store={store} product={product} accent={await getStoreAccent(store)} />
    </>
  );
}