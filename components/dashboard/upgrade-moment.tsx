"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PLANS, formatLimit, planLimits, type PlanLimits } from "@/lib/plans";

type Counts = PlanLimits;
type Moment = { key: string; title: string; text: string };

const HOUR = 3600e3;
const QUIET_DAYS = 14;
const UNSEEN_HOURS = 3;
const NEAR_LIMIT = 0.8;

const NAMES: Record<keyof Counts, [string, string]> = {
  products: ["product", "products"],
  categories: ["category", "categories"],
  services: ["delivery option", "delivery options"],
  promos: ["promo code", "promo codes"],
  payments: ["payment method", "payment methods"],
};

type Props = {
  storeId: string;
  plan: string;
  ordersCount: number;
  newestOrderAt: string | null;
  counts: Counts;
  countsLoaded: boolean;
  onSeePlans: () => void;
};

/**
 * "Upgrade at the right moment": one friendly Pro suggestion for Free sellers,
 * tied to something that just happened (10th order, an order that waited
 * hours, close to a limit). Each shows once, then stays quiet for 2 weeks.
 */
export function UpgradeMoment({ storeId, plan, ordersCount, newestOrderAt, counts, countsLoaded, onSeePlans }: Props) {
  const [moment, setMoment] = useState<Moment | null>(null);
  const k = (name: string) => `nodebn:moment:${storeId}:${name}`;

  useEffect(() => {
    if (plan !== "free" || !countsLoaded) return;
    const now = Date.now();
    const quiet = (key: string) => now - Number(localStorage.getItem(k(key)) || 0) < QUIET_DAYS * 24 * HOUR;
    // Only one suggestion at a time, across all kinds.
    if (quiet("any")) return;

    // The previous visit, read once per browser session (the dashboard can
    // mount this more than once), then remember this visit for next time.
    let prev = sessionStorage.getItem(k("prev-visit"));
    if (prev === null) {
      prev = localStorage.getItem(k("last-visit")) || "0";
      sessionStorage.setItem(k("prev-visit"), prev);
    }
    const lastVisit = Number(prev);
    localStorage.setItem(k("last-visit"), String(now));

    const found: Moment[] = [];

    // 1. A new order arrived well before the seller came back to look.
    const newest = newestOrderAt ? Date.parse(newestOrderAt) : NaN;
    if (lastVisit && Number.isFinite(newest) && newest > lastVisit && now - newest >= UNSEEN_HOURS * HOUR && !quiet("unseen")) {
      const hours = Math.floor((now - newest) / HOUR);
      found.push({
        key: "unseen",
        title: `🛎️ A customer ordered ${hours >= 24 ? `${Math.floor(hours / 24)} day${hours >= 48 ? "s" : ""}` : `${hours} hours`} ago`,
        text: `With ${PLANS.pro.name}, your phone buzzes the moment an order comes in, so customers never wait.`,
      });
    }

    // 2. The 10th order (shown once).
    if (ordersCount >= 10 && !localStorage.getItem(k("10-orders"))) {
      found.push({
        key: "10-orders",
        title: `🎉 ${ordersCount} orders! You're getting busy`,
        text: `Get a phone alert for every new order, a sales summary and no "Powered by NodeBN" with ${PLANS.pro.name}.`,
      });
    }

    // 3. Close to a Free limit (over the limit has its own notice).
    const free = planLimits("free");
    const pro = planLimits("pro");
    for (const key of Object.keys(NAMES) as (keyof Counts)[]) {
      const used = counts[key];
      const limit = free[key];
      if (limit === Infinity || used >= limit || used < Math.ceil(limit * NEAR_LIMIT) || quiet(`limit-${key}`)) continue;
      const [one, many] = NAMES[key];
      found.push({
        key: `limit-${key}`,
        title: `You've added ${used} of ${limit} ${limit === 1 ? one : many}`,
        text: `${PLANS.pro.name} lets you add ${pro[key] === Infinity ? "unlimited" : `up to ${formatLimit(pro[key])}`} ${many}.`,
      });
      break;
    }

    if (found[0]) setMoment(found[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan, countsLoaded, ordersCount, newestOrderAt, storeId]);

  if (!moment) return null;

  const close = () => {
    const now = String(Date.now());
    localStorage.setItem(k(moment.key), now);
    localStorage.setItem(k("any"), now);
    setMoment(null);
  };

  return (
    <div className="relative rounded-lg border border-violet-200 bg-violet-50 p-4 pr-10 dark:border-violet-900 dark:bg-violet-950/40">
      <button className="absolute right-2 top-2 rounded p-1 text-muted-foreground hover:bg-black/5" onClick={close} aria-label="Not now">
        <X className="h-4 w-4" />
      </button>
      <p className="font-semibold text-violet-950 dark:text-violet-100">{moment.title}</p>
      <p className="mt-1 text-sm text-violet-900/80 dark:text-violet-200/80">{moment.text}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          size="sm"
          onClick={() => {
            close();
            onSeePlans();
          }}
        >
          See {PLANS.pro.name} · BND {PLANS.pro.priceBnd}/month
        </Button>
        <Button size="sm" variant="ghost" onClick={close}>
          Not now
        </Button>
      </div>
    </div>
  );
}
