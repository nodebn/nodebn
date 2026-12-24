import type { Metadata } from "next";

import { HomePage, type HomeStore } from "@/components/home/home-page";
import { getDiscoverStores } from "@/lib/discover-stores";

export const metadata: Metadata = {
  title: "NodeBN · Your online shop, ready in 5 minutes",
  description:
    "Create your online shop for Brunei in 5 minutes. Customers order in one tap, orders land in your WhatsApp, and payments go to your BIBD, Baiduri, TAIB or Standard Chartered account. Free to start.",
  openGraph: {
    title: "NodeBN · Your online shop, ready in 5 minutes",
    description: "Orders on WhatsApp, payments to your bank. Made for Brunei sellers. Free to start.",
  },
};

// The store list is refreshed in the background at most every 5 minutes.
export const revalidate = 300;

/**
 * Real stores to show sellers: the top of the Discover list (verified and
 * active first), keeping only ones that look good on a card: a logo and at
 * least two products with photos. At most 4, one of each kind of
 * store where possible.
 */
async function homeStores(): Promise<HomeStore[]> {
  try {
    const stores = (await getDiscoverStores()).filter((s) => s.logoUrl && s.products.length >= 2);
    const seen = new Set<string>();
    const firstOfKind = new Set(
      stores.filter((s) => { const kind = s.category ?? s.slug; if (seen.has(kind)) return false; seen.add(kind); return true; }).map((s) => s.slug),
    );
    return stores
      // Variety first: the best store of each kind, then the rest.
      .sort((a, b) => Number(firstOfKind.has(b.slug)) - Number(firstOfKind.has(a.slug)))
      .slice(0, 4)
      .map((s) => ({
        name: s.name,
        slug: s.slug,
        logoUrl: s.logoUrl as string,
        category: s.category,
        productCount: s.productCount,
        verified: Boolean(s.verified),
        accent: s.accent ?? null,
        photos: s.products.map((p) => p.imageUrl).slice(0, 3),
      }));
  } catch (e) {
    console.error("home stores:", e);
    return [];
  }
}

export default async function Home() {
  return <HomePage stores={await homeStores()} />;
}
