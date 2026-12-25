"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Package, X } from "lucide-react";

import { formatMoney } from "@/lib/format";

export type PreviewItem = { id: string; name: string; price_cents: number; description: string | null; image_url: string | null };

/** Product cards on a preview store. Tapping one shows its details (no cart: previews can't take orders). */
export function PreviewProducts({ groups, storeName }: { groups: { name: string; anchor: string; items: PreviewItem[] }[]; storeName: string }) {
  const [open, setOpen] = useState<PreviewItem | null>(null);

  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", onKey);
    return () => {
      html.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const many = groups.length > 1;
  return (
    <>
      {many ? (
        <nav aria-label="Categories" className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {groups.map((g) => (
            <a key={g.anchor} href={`#${g.anchor}`} className="shrink-0 rounded-full border bg-white px-3.5 py-1.5 text-sm font-medium text-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
              {g.name}
            </a>
          ))}
        </nav>
      ) : null}
      {groups.map((g) => (
        <section key={g.anchor} id={g.anchor} className="mb-6 scroll-mt-16">
          {many ? <h3 className="mb-2 text-base font-bold">{g.name}</h3> : null}
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {g.items.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => setOpen(p)}
                  className="block w-full overflow-hidden rounded-2xl bg-white text-left shadow-sm ring-1 ring-black/5 transition active:scale-[0.98] dark:bg-zinc-900"
                >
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
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {open ? (
        <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center" role="presentation">
          <div className="absolute inset-0 bg-black/45 animate-in fade-in duration-200" onClick={() => setOpen(null)} aria-hidden />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={open.name}
            className="relative max-h-[92dvh] w-full overflow-y-auto rounded-t-[28px] bg-white p-4 shadow-2xl animate-in slide-in-from-bottom-8 fade-in dark:bg-zinc-950 sm:max-w-lg sm:rounded-[28px]"
          >
            <button
              type="button"
              onClick={() => setOpen(null)}
              aria-label="Close"
              className="absolute right-3 top-3 z-10 flex size-9 items-center justify-center rounded-full bg-white/90 text-zinc-700 shadow-md dark:bg-zinc-800/90 dark:text-zinc-100"
            >
              <X className="size-[18px]" />
            </button>
            <div className="relative aspect-[4/3] max-h-[40vh] w-full overflow-hidden rounded-3xl bg-zinc-100 dark:bg-zinc-800">
              {open.image_url ? (
                <Image src={open.image_url} alt={open.name} fill sizes="(max-width: 640px) 100vw, 512px" className="object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center">
                  <Package className="size-12 text-zinc-300" aria-hidden />
                </div>
              )}
            </div>
            <h2 className="mt-4 text-[22px] font-bold leading-tight tracking-tight">{open.name}</h2>
            <p className="mt-1 text-[15px] font-semibold tabular-nums text-zinc-700 dark:text-zinc-200">{formatMoney(open.price_cents, "BND")}</p>
            {open.description ? <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">{open.description}</p> : null}
            <div className="mt-5 rounded-2xl bg-zinc-100 px-4 py-3 text-sm text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
              This is a preview. Customers will be able to order here once {storeName} keeps this store.
            </div>
            <button
              type="button"
              onClick={() => setOpen(null)}
              className="mt-3 h-12 w-full rounded-2xl bg-zinc-900 text-[15px] font-bold text-white dark:bg-white dark:text-zinc-900"
            >
              Back to products
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
