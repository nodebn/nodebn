"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";

type Props = {
  storeId: string;
  storeName: string;
  storeSlug: string;
  hasLogo: boolean;
  hasWhatsapp: boolean;
  productsCount: number;
  activePayments: number;
  activeServices: number;
  ordersCount: number;
  onGo: (tab: string) => void;
};

const PRODUCTS_GOAL = 3;
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://nodebn.vercel.app";

/**
 * "Get your first order" checklist for sellers who have no orders yet.
 * Each step ticks itself off from the store's data, except sharing, which is
 * remembered on this device when the seller shares or copies their link.
 */
export function FirstOrderChecklist(props: Props) {
  const { storeId, storeName, storeSlug, hasLogo, hasWhatsapp, productsCount, activePayments, activeServices, ordersCount, onGo } = props;
  const sharedKey = `nodebn:shared:${storeId}`;
  const hiddenKey = `nodebn:checklist-hidden:${storeId}`;
  const [shared, setShared] = useState(false);
  const [hidden, setHidden] = useState(true); // until localStorage is read, avoids a flash
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setShared(localStorage.getItem(sharedKey) === "1");
    setHidden(localStorage.getItem(hiddenKey) === "1");
  }, [sharedKey, hiddenKey]);

  if (ordersCount > 0 || hidden) return null;

  const storeUrl = `${APP_URL}/${storeSlug}`;
  const shareText = `Order from ${storeName} on WhatsApp: ${storeUrl}`;

  const markShared = () => {
    localStorage.setItem(sharedKey, "1");
    setShared(true);
  };

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: storeName, text: `Order from ${storeName} on WhatsApp`, url: storeUrl });
        markShared();
      } catch {
        // Closed the share sheet: not shared.
      }
      return;
    }
    await copy();
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(storeUrl);
    } catch {
      window.prompt("Copy your store link:", storeUrl);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    markShared();
  };

  const steps = [
    {
      done: hasLogo && hasWhatsapp,
      title: "Add your logo and WhatsApp number",
      detail: !hasWhatsapp ? "Orders are sent to this WhatsApp number." : "A logo makes your store look trustworthy.",
      action: { label: "Store settings", tab: "settings" },
    },
    {
      done: productsCount >= PRODUCTS_GOAL,
      title: `Add at least ${PRODUCTS_GOAL} products`,
      detail: `${Math.min(productsCount, PRODUCTS_GOAL)} of ${PRODUCTS_GOAL} added. Clear photos and prices sell best.`,
      action: { label: "Add products", tab: "products" },
    },
    {
      done: activePayments > 0,
      title: "Add how customers pay",
      detail: "Your bank account or cash on delivery, so customers know how to pay.",
      action: { label: "Add payment", tab: "payments" },
    },
    {
      done: activeServices > 0,
      title: "Add how customers get their order",
      detail: "Pickup, delivery or online delivery. Customers can't check out until you add one.",
      action: { label: "Add delivery or pickup", tab: "services" },
    },
    {
      done: shared,
      title: "Share your store link",
      detail: "Post it on your WhatsApp status, Instagram bio and story, and send it to friends and family.",
      share: true,
    },
    {
      done: false,
      title: "Get your first order",
      detail: "When a customer orders, you'll see it in the Orders tab and on WhatsApp.",
    },
  ];

  const doneCount = steps.filter((s) => s.done).length;
  const next = steps.findIndex((s) => !s.done);

  return (
    <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">🚀 Get your first order</h3>
          <p className="text-sm text-muted-foreground">
            {doneCount} of {steps.length} done
          </p>
        </div>
        <button
          className="text-xs text-muted-foreground underline-offset-2 hover:underline"
          onClick={() => {
            localStorage.setItem(hiddenKey, "1");
            setHidden(true);
          }}
        >
          Hide
        </button>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-emerald-100 dark:bg-emerald-900/50" aria-hidden>
        <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
      </div>

      <ol className="mt-3 space-y-2">
        {steps.map((s, i) => (
          <li key={s.title} className={`flex gap-3 rounded-md p-2 ${i === next ? "bg-white shadow-sm dark:bg-background" : ""}`}>
            <span
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-xs ${
                s.done ? "border-emerald-500 bg-emerald-500 text-white" : "border-muted-foreground/40 text-muted-foreground"
              }`}
              aria-label={s.done ? "Done" : "Not done"}
            >
              {s.done ? <Check className="h-3 w-3" /> : i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className={`text-sm font-medium ${s.done ? "text-muted-foreground line-through" : ""}`}>{s.title}</p>
              {!s.done && <p className="text-xs text-muted-foreground">{s.detail}</p>}
              {!s.done && i === next && s.action && (
                <Button size="sm" className="mt-2" onClick={() => onGo(s.action!.tab)}>
                  {s.action.label}
                </Button>
              )}
              {!s.done && s.share && (
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button size="sm" onClick={share}>
                    <Share2 className="mr-1 h-4 w-4" /> Share
                  </Button>
                  <Button size="sm" variant="outline" onClick={copy}>
                    {copied ? <Check className="mr-1 h-4 w-4" /> : <Copy className="mr-1 h-4 w-4" />}
                    {copied ? "Copied" : "Copy link"}
                  </Button>
                  <Button size="sm" variant="outline" asChild>
                    <a href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer" onClick={markShared}>
                      Send on WhatsApp
                    </a>
                  </Button>
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
