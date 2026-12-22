"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { STORE_CATEGORIES, categoryLabel } from "@/lib/store-categories";
import { formatMoney } from "@/lib/format";

export type DiscoverStore = {
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  category: string | null;
  productCount: number;
  products: { name: string; slug: string; imageUrl: string; priceCents: number; from: boolean; currency: string }[];
};

export function DiscoverList({ stores }: { stores: DiscoverStore[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | null>(null);

  const used = useMemo(() => STORE_CATEGORIES.filter((c) => stores.some((s) => s.category === c.id)), [stores]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return stores.filter(
      (s) =>
        (!category || s.category === category) &&
        (!q || [s.name, s.description, categoryLabel(s.category), ...s.products.map((p) => p.name)].some((v) => v?.toLowerCase().includes(q))),
    );
  }, [stores, query, category]);

  return (
    <div className="mt-5 space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search stores or products"
          className="h-11 w-full rounded-lg border bg-background pl-9 pr-3 text-base"
          aria-label="Search stores or products"
        />
      </div>

      {used.length > 0 && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {[{ id: null, label: "All" }, ...used].map((c) => (
            <button
              key={c.id ?? "all"}
              onClick={() => setCategory(c.id)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-sm ${
                category === c.id ? "border-foreground bg-foreground text-background" : "hover:bg-muted"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      )}

      {shown.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">No stores match. Try another search.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {shown.map((s) => (
            <Link key={s.slug} href={`/${s.slug}`} className="group rounded-xl border p-4 transition-shadow hover:shadow-md">
              <div className="flex items-center gap-3">
                {s.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={s.logoUrl} alt="" className="h-12 w-12 rounded-full border object-cover" loading="lazy" />
                ) : (
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-lg font-bold text-white">
                    {s.name.trim()[0]?.toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="truncate font-semibold group-hover:underline">{s.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {[categoryLabel(s.category), `${s.productCount} product${s.productCount === 1 ? "" : "s"}`].filter(Boolean).join(" · ")}
                  </p>
                </div>
              </div>
              {s.description && <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{s.description}</p>}
              {s.products.length > 0 && (
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {s.products.map((p) => (
                    <div key={p.slug} className="min-w-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.imageUrl} alt={p.name} className="aspect-square w-full rounded-lg object-cover" loading="lazy" />
                      <p className="mt-1 truncate text-xs">{p.name}</p>
                      <p className="text-xs font-semibold">{p.from ? "From " : ""}{formatMoney(p.priceCents, p.currency)}</p>
                    </div>
                  ))}
                </div>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
