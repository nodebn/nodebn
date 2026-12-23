"use client";

import { memo } from "react";
import { BarChart3, LayoutGrid, Package, ReceiptText, Store } from "lucide-react";
import { MAIN_SECTIONS, SECTION_TITLES, type Section } from "./sections";

const ICONS = { orders: ReceiptText, products: Package, sales: BarChart3, settings: Store } as const;

type Props = {
  active: Section;
  onGo: (section: Section) => void;
  onMore: () => void;
  moreOpen: boolean;
  /** New orders not seen yet: a dot on Orders. */
  newOrders: number;
};

/**
 * Floating navigation at the bottom of the dashboard: the four everyday
 * sections in a pill, and a round "More" button for everything else.
 */
export const BottomNav = memo(function BottomNav({ active, onGo, onMore, moreOpen, newOrders }: Props) {
  const moreActive = !(MAIN_SECTIONS as readonly string[]).includes(active);
  return (
    <nav
      aria-label="Dashboard"
      className="pointer-events-none fixed inset-x-0 z-40 flex justify-center gap-[clamp(4px,1.6vw,8px)] px-2"
      style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 14px)" }}
    >
      <div className="pointer-events-auto flex items-center gap-[clamp(1px,0.8vw,4px)] rounded-full border border-black/5 bg-white/85 p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.16)] backdrop-blur-xl dark:border-white/10 dark:bg-zinc-900/85">
        {MAIN_SECTIONS.map((key) => {
          const Icon = ICONS[key];
          const on = active === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onGo(key)}
              aria-current={on ? "page" : undefined}
              className={`relative flex min-w-[clamp(48px,15.5vw,64px)] flex-col items-center justify-center gap-0.5 rounded-full px-[clamp(6px,2.4vw,12px)] py-1.5 text-[clamp(10px,2.9vw,11px)] font-semibold transition-colors duration-150 ${
                on ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900" : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={on ? 2.2 : 1.9} aria-hidden />
              {SECTION_TITLES[key]}
              {key === "orders" && newOrders > 0 && (
                <span className="absolute right-1.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white" aria-label={`${newOrders} new`}>
                  {newOrders > 9 ? "9+" : newOrders}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={onMore}
        aria-haspopup="dialog"
        aria-expanded={moreOpen}
        className={`pointer-events-auto flex h-[58px] w-[clamp(50px,15vw,58px)] shrink-0 flex-col items-center justify-center gap-0.5 rounded-full border text-[clamp(10px,2.9vw,11px)] font-semibold shadow-[0_12px_32px_rgba(0,0,0,0.16)] backdrop-blur-xl transition-colors ${
          moreActive || moreOpen
            ? "border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900"
            : "border-black/5 bg-white/85 text-zinc-700 dark:border-white/10 dark:bg-zinc-900/85 dark:text-zinc-200"
        }`}
      >
        <LayoutGrid className="h-5 w-5" aria-hidden />
        More
      </button>
    </nav>
  );
});
