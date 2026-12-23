import type { Metadata } from "next";
import Link from "next/link";
import { getServerSupabase } from "@/lib/supabase/public";
import { linkPreview } from "@/lib/link-preview";
import { DiscoverList, type DiscoverStore } from "@/components/discover/discover-list";

export const metadata: Metadata = {
  title: "Discover stores",
  description: "Shop from Brunei sellers on NodeBN and order on WhatsApp.",
  ...linkPreview({
    title: "Discover stores on NodeBN",
    description: "Shop from Brunei sellers and order on WhatsApp.",
    path: "/discover",
    image: {},
  }),
};

// Rebuilt in the background at most every 5 minutes.
export const revalidate = 300;

type ProductRow = {
  store_id: string;
  name: string;
  slug: string;
  price_cents: number | null;
  currency: string | null;
  created_at: string;
  product_images: { url: string; sort_order: number }[] | null;
  product_variants: { price_cents: number | null; is_active: boolean | null }[] | null;
};

/**
 * Price to show: products priced through options (base price 0) show their
 * cheapest active option, as "From …" when options differ.
 */
function displayPrice(p: ProductRow) {
  const prices = (p.product_variants ?? [])
    .filter((v) => v.is_active !== false && typeof v.price_cents === "number")
    .map((v) => v.price_cents as number);
  if (!prices.length) return { priceCents: p.price_cents ?? 0, from: false };
  const min = Math.min(...prices);
  return { priceCents: min, from: Math.max(...prices) !== min };
}

/**
 * Public list of stores that can take orders: active, listed by their owner,
 * with a WhatsApp number, a delivery/pickup option and at least one product.
 * Only public store details.
 */
async function getStores(): Promise<DiscoverStore[]> {
  const db = getServerSupabase();
  const { data: stores } = await db
    .from("stores")
    .select("id, name, slug, description, logo_url, category, whatsapp_number")
    .eq("is_active", true)
    .eq("show_in_discover", true);
  const ready = (stores ?? []).filter((s) => (s.whatsapp_number as string | null)?.trim());
  if (!ready.length) return [];

  // Only stores customers can actually order from: at least one active service.
  const { data: serviceRows } = await db
    .from("services")
    .select("store_id")
    .eq("is_active", true)
    .in("store_id", ready.map((s) => s.id));
  const withService = new Set((serviceRows ?? []).map((r) => r.store_id as string));

  const { data: products } = await db
    .from("products")
    .select("store_id, name, slug, price_cents, currency, created_at, product_images(url, sort_order), product_variants(price_cents, is_active)")
    .eq("is_active", true)
    .in("store_id", ready.map((s) => s.id))
    .order("sort_order");

  const byStore = new Map<string, ProductRow[]>();
  for (const p of (products ?? []) as ProductRow[]) {
    byStore.set(p.store_id, [...(byStore.get(p.store_id) ?? []), p]);
  }

  return ready
    .map((s) => {
      const list = byStore.get(s.id) ?? [];
      const withPhoto = list
        .map((p) => ({ p, url: [...(p.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0]?.url }))
        .filter((x) => x.url);
      return {
        id: s.id as string,
        name: s.name as string,
        slug: s.slug as string,
        description: (s.description as string | null) ?? null,
        logoUrl: (s.logo_url as string | null) ?? null,
        category: (s.category as string | null) ?? null,
        productCount: list.length,
        latest: list.reduce((m, p) => (p.created_at > m ? p.created_at : m), ""),
        products: withPhoto.slice(0, 3).map(({ p, url }) => ({
          name: p.name,
          slug: p.slug,
          imageUrl: url as string,
          ...displayPrice(p),
          currency: p.currency || "BND",
        })),
      };
    })
    .filter((s) => s.productCount > 0 && withService.has(s.id))
    // Stores with photos first, then the most recently stocked.
    .sort((a, b) => Number(b.products.length > 0) - Number(a.products.length > 0) || b.latest.localeCompare(a.latest))
    .map((s) => ({
      name: s.name,
      slug: s.slug,
      description: s.description,
      logoUrl: s.logoUrl,
      category: s.category,
      productCount: s.productCount,
      products: s.products,
    }));
}

export default async function DiscoverPage() {
  const stores = await getStores();
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link href="/" className="font-bold tracking-tight">NODE.BN</Link>
          <Link href="/login" className="text-sm text-muted-foreground hover:underline">Sell on NodeBN</Link>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">
        <h1 className="text-2xl font-bold sm:text-3xl">Discover stores</h1>
        <p className="mt-1 text-sm text-muted-foreground">Shop from Brunei sellers. Order on WhatsApp, pay by bank transfer or cash.</p>
        <DiscoverList stores={stores} />
      </main>
    </div>
  );
}
