"use client";

import Image from "next/image";
import { useState } from "react";
import { Check, Share2 } from "lucide-react";

import { BRAND_NAME } from "@/lib/brand";
import type { StoreHighlights } from "@/lib/store-highlights";
import { cn } from "@/lib/utils";
import { BankIcon, DeliveryIcon } from "@/components/storefront/delivery-icon";



export type StoreBranding = {
  name: string;
  description: string | null;
  logo_url: string | null;
};

type StoreHeaderProps = StoreBranding & { highlights?: StoreHighlights; cover?: string | null };

export function StoreHeader({ name, description, logo_url, highlights, cover }: StoreHeaderProps) {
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
      {cover ? (
        <div className="relative mx-auto h-32 max-w-6xl overflow-hidden sm:mt-4 sm:h-48 sm:rounded-3xl">
          <Image src={cover} alt="" fill priority sizes="(max-width: 1152px) 100vw, 1152px" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-black/10 to-black/45" aria-hidden />
        </div>
      ) : null}
      <div className={cn("relative mx-auto max-w-6xl px-4 pb-3.5 sm:px-6 sm:pb-5", cover ? "pt-0" : "pt-4 sm:pt-6")}>
        <button
          type="button"
          onClick={() => void handleShare()}
          aria-label={copied ? "Link copied" : "Share store"}
          className={cn(
            "absolute right-4 flex size-10 items-center justify-center rounded-full transition active:scale-95 sm:right-6",
            cover
              ? "-top-[7.25rem] bg-white/90 text-zinc-800 shadow-md backdrop-blur sm:-top-[10.75rem]"
              : "top-4 bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-100 sm:top-6",
          )}
        >
          {copied ? <Check className="size-[18px] text-emerald-600" aria-hidden /> : <Share2 className="size-[18px]" aria-hidden />}
        </button>
        <div className={cn("flex gap-3 sm:gap-4", cover ? "flex-col" : "items-center pr-12")}>
          <div
            className={cn(
              "relative flex shrink-0 items-center justify-center overflow-hidden bg-gradient-to-br from-zinc-100 to-zinc-200 dark:from-zinc-800 dark:to-zinc-900",
              cover
                ? "-mt-10 size-20 rounded-[22px] border-4 border-white shadow-lg shadow-black/15 dark:border-zinc-950 sm:-mt-12 sm:size-24"
                : "size-14 rounded-2xl ring-1 ring-black/[0.06] dark:ring-white/10 sm:size-16",
            )}
          >
            {logo_url ? (
              <Image src={logo_url} alt={name} width={96} height={96} className="h-full w-full object-cover" unoptimized priority />
            ) : (
              <span className="text-2xl font-semibold tracking-tight text-zinc-500 dark:text-zinc-400">{name.slice(0, 1).toUpperCase()}</span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className={cn("font-bold leading-tight tracking-tight text-foreground", cover ? "text-[22px] sm:text-[28px]" : "truncate text-xl sm:text-2xl")}>{name}</h1>
            {description ? (
              <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-muted-foreground sm:text-sm">{description}</p>
            ) : null}
          </div>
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
