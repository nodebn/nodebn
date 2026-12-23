"use client";

import Image from "next/image";
import { useState } from "react";
import { Check, Share2 } from "lucide-react";

import { BRAND_NAME } from "@/lib/brand";
import type { StoreHighlights } from "@/lib/store-highlights";
import { BankIcon, DeliveryIcon } from "@/components/storefront/delivery-icon";



export type StoreBranding = {
  name: string;
  description: string | null;
  logo_url: string | null;
};

type StoreHeaderProps = StoreBranding & { highlights?: StoreHighlights };

export function StoreHeader({ name, description, logo_url, highlights }: StoreHeaderProps) {
  const [copied, setCopied] = useState(false);

  async function handleShare() {
    const url = typeof window !== "undefined" ? window.location.href : "";
    const title = name;
    const text =
      description?.trim() ||
      `Shop ${name} on ${BRAND_NAME} — order on WhatsApp.`;

    const nav = typeof globalThis !== "undefined" ? globalThis.navigator : null;

    async function copyLink() {
      if (!nav?.clipboard?.writeText) return;
      await nav.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }

    try {
      if (nav && "share" in nav && typeof nav.share === "function") {
        await nav.share({ title, text, url });
        return;
      }
      await copyLink();
    } catch (err) {
      const e = err as { name?: string };
      if (e?.name === "AbortError") return;
      try {
        await copyLink();
      } catch {
        /* ignore */
      }
    }
  }

  const taking = !!highlights && highlights.delivery.length > 0 && highlights.payments.length > 0;

  return (
    <header className="border-b border-black/[0.06] bg-white dark:border-white/[0.08] dark:bg-zinc-950">
      <div className="mx-auto max-w-6xl px-4 pb-3.5 pt-4 sm:px-6 sm:pb-5 sm:pt-6">
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-zinc-100 to-zinc-200 ring-1 ring-black/[0.06] dark:from-zinc-800 dark:to-zinc-900 dark:ring-white/10 sm:size-16">
            {logo_url ? (
              <Image src={logo_url} alt={name} width={64} height={64} className="h-full w-full object-cover" unoptimized priority />
            ) : (
              <span className="text-2xl font-semibold tracking-tight text-zinc-500 dark:text-zinc-400">{name.slice(0, 1).toUpperCase()}</span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-xl font-bold leading-tight tracking-tight text-foreground sm:text-2xl">{name}</h1>
            {description ? (
              <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-muted-foreground sm:text-sm">{description}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => void handleShare()}
            aria-label={copied ? "Link copied" : "Share store"}
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-800 transition active:scale-95 dark:bg-zinc-800 dark:text-zinc-100"
          >
            {copied ? <Check className="size-[18px] text-emerald-600" aria-hidden /> : <Share2 className="size-[18px]" aria-hidden />}
          </button>
        </div>
        {highlights ? (
          <ul className="mt-3 flex flex-wrap gap-1.5 text-[11.5px] font-medium" aria-label="Store information">
            {taking ? (
              <li className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />
                Taking orders
              </li>
            ) : null}
            {highlights.delivery.slice(0, 2).map((d) => (
              <li key={d} className="flex max-w-[60vw] items-center gap-1.5 rounded-full bg-zinc-100 px-2.5 py-1 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                <DeliveryIcon name={d} className="size-3.5 shrink-0 text-zinc-500" />
                <span className="truncate">{d}</span>
              </li>
            ))}
            {highlights.delivery.length > 2 ? (
              <li className="rounded-full bg-zinc-100 px-2.5 py-1 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">+{highlights.delivery.length - 2} more</li>
            ) : null}
            {highlights.payments.length ? (
              <li className="flex items-center gap-1.5 rounded-full bg-zinc-100 px-2.5 py-1 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                <BankIcon className="size-3.5 shrink-0 text-zinc-500" />
                {highlights.payments.slice(0, 3).join(" · ")}
              </li>
            ) : null}
          </ul>
        ) : null}
      </div>
    </header>
  );
}
