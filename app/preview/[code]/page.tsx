import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Package } from "lucide-react";

import { StoreHeader } from "@/components/storefront/store-header";
import { getAdminUser } from "@/lib/admin";
import { formatMoney } from "@/lib/format";
import { getPreviewByCode, previewState } from "@/lib/previews";
import { getServerSupabase } from "@/lib/supabase/public";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Private: never in search results or link previews.
export const metadata: Metadata = {
  title: "Store preview",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

/** A store NodeBN built for a seller to look at before signing up. No orders. */
export default async function PreviewPage({ params }: { params: { code: string } }) {
  const found = await getPreviewByCode(params.code);
  if (!found) notFound();
  const { preview, products } = found;
  const state = previewState(preview);

  if (state !== "open") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#07080d] px-6 text-center text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/home/logo-white.png" alt="NodeBN" width={432} height={115} className="h-6 w-auto" />
        <h1 className="mt-8 text-2xl font-black">{state === "accepted" ? "This store is now live" : "This preview has ended"}</h1>
        <p className="mt-2 max-w-sm text-white/70">
          {state === "accepted"
            ? "The seller has taken over this store."
            : "Previews are kept for 14 days. You can still create your own store in a minute, for free."}
        </p>
        <Link href="/seller-register" className="mt-6 rounded-2xl bg-[#25D366] px-5 py-3 font-extrabold text-[#04140a]">
          Create a store free →
        </Link>
      </div>
    );
  }

  // Count the seller's visits (not NodeBN admins checking it).
  if (!(await getAdminUser())) await getServerSupabase().rpc("count_preview_view", { p_code: preview.code });

  const cover = products.find((p) => p.image_url)?.image_url ?? null;
  // Category sections in the order they were added; products without one last, as "Other".
  const groupMap = new Map<string, typeof products>();
  for (const p of products) {
    const key = p.category?.trim() || "";
    groupMap.set(key, [...(groupMap.get(key) ?? []), p]);
  }
  const named = Array.from(groupMap.entries()).filter(([k]) => k);
  const groups: [string, typeof products][] = named.length
    ? [...named, ...(groupMap.get("") ? ([["Other", groupMap.get("")!]] as [string, typeof products][]) : [])]
    : [["", products]];
  const anchor = (cat: string) => "cat-" + (cat.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "all");
  const daysLeft = Math.max(1, Math.ceil((new Date(preview.expires_at).getTime() - Date.now()) / 86400000));

  return (
    <div className="min-h-screen bg-zinc-50 pb-32 dark:bg-zinc-950">
      <div className="sticky top-0 z-30 bg-[#07080d] px-4 py-2.5 text-center text-[13px] leading-snug text-white">
        <b>Preview made for {preview.name} by NodeBN.</b> Not a live store yet, so it can&apos;t take orders.
      </div>

      <StoreHeader name={preview.name} description={null} logo_url={preview.logo_url} cover={cover} shareable={false} />

      <main className="mx-auto max-w-6xl px-4 pt-4 sm:px-6">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-lg font-bold">Products</h2>
          <span className="text-sm text-zinc-500">{products.length} items</span>
        </div>
        {products.length ? (
          <>
            {groups.length > 1 ? (
              <nav aria-label="Categories" className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {groups.map(([cat]) => (
                  <a key={cat} href={`#${anchor(cat)}`} className="shrink-0 rounded-full border bg-white px-3.5 py-1.5 text-sm font-medium text-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
                    {cat}
                  </a>
                ))}
              </nav>
            ) : null}
            {groups.map(([cat, items]) => (
              <section key={cat} id={anchor(cat)} className="mb-6 scroll-mt-16">
                {groups.length > 1 ? <h3 className="mb-2 text-base font-bold">{cat}</h3> : null}
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {items.map((p) => (
                    <li key={p.id} className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5 dark:bg-zinc-900">
                      <div className="relative aspect-square bg-zinc-100 dark:bg-zinc-800">
                        {p.image_url ? (
                          <Image src={p.image_url} alt={p.name} fill sizes="(max-width: 640px) 50vw, 25vw" className="object-cover" />
                        ) : (
                          <div className="flex h-full items-center justify-center">
                            <Package className="size-10 text-zinc-300" aria-hidden />
                          </div>
                        )}
                      </div>
                      <div className="p-3">
                        <p className="line-clamp-2 text-sm font-semibold leading-snug">{p.name}</p>
                        <p className="mt-1 text-sm tabular-nums text-zinc-600 dark:text-zinc-300">{formatMoney(p.price_cents, "BND")}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </>
        ) : (
          <p className="rounded-2xl bg-white p-6 text-center text-sm text-zinc-500 ring-1 ring-black/5">Products are being added.</p>
        )}
      </main>

      <div className="fixed inset-x-3 bottom-[calc(12px+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-lg items-center gap-3 rounded-[22px] bg-[#07080d]/95 p-2.5 pl-4 text-white shadow-2xl backdrop-blur">
        <div className="min-w-0 flex-1 text-[13px] leading-tight text-white/70">
          <b className="block text-[15px] text-white">Like it? It&apos;s yours, free.</b>
          Kept for {daysLeft} more day{daysLeft === 1 ? "" : "s"}
        </div>
        <Link
          href={`/preview/${preview.code}/keep`}
          className="shrink-0 rounded-2xl bg-[#25D366] px-4 py-3 text-[15px] font-extrabold text-[#04140a] shadow-[0_10px_28px_rgba(37,211,102,.35)]"
        >
          Keep this store →
        </Link>
      </div>
    </div>
  );
}
