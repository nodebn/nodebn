import type { Metadata } from "next";
import Link from "next/link";
import { linkPreview } from "@/lib/link-preview";
import { DiscoverList } from "@/components/discover/discover-list";
import { getDiscoverStores } from "@/lib/discover-stores";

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

export default async function DiscoverPage() {
  const stores = await getDiscoverStores();
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link href="/" className="font-bold tracking-tight">NODE.BN</Link>
          <Link href="/seller-register" className="text-sm text-muted-foreground hover:underline">Sell on NodeBN</Link>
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
