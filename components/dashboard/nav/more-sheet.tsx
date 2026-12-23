"use client";

import { useEffect, useRef } from "react";
import { CalendarDays, CreditCard, Crown, ExternalLink, Image as ImageIcon, Tag, TicketPercent, Truck, X } from "lucide-react";
import type { Section } from "./sections";

type Tile = {
  key: string;
  label: string;
  note: string;
  icon: typeof Tag;
  color: string;
  section?: Section;
  href?: string;
  external?: boolean;
  onClick?: () => void;
};

type Props = {
  open: boolean;
  onClose: () => void;
  active: Section;
  onGo: (section: Section) => void;
  onOrderDates: () => void;
  info: { categories: number; services: number; promos: number; payments: string };
  plan: { name: string; detail: string; cta: string };
  storeSlug: string | null;
  email: string;
};

/**
 * "More" sheet: the less-used dashboard sections as tiles, with live info,
 * plus the plan. Slides up from the bottom; closes on outside tap or Escape.
 */
export function MoreSheet({ open, onClose, active, onGo, onOrderDates, info, plan, storeSlug, email }: Props) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    panel.current?.querySelector<HTMLElement>("[data-first]")?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener("keydown", onKey);
      html.style.overflow = prev;
    };
  }, [open, onClose]);

  const tiles: Tile[] = [
    { key: "categories", label: "Categories", note: `${info.categories} ${info.categories === 1 ? "category" : "categories"}`, icon: Tag, color: "#7c3aed", section: "categories" },
    { key: "services", label: "Delivery options", note: info.services ? `${info.services} ${info.services === 1 ? "option" : "options"}` : "Pickup, delivery…", icon: Truck, color: "#0891b2", section: "services" },
    { key: "promos", label: "Promo codes", note: info.promos ? `${info.promos} ${info.promos === 1 ? "code" : "codes"}` : "Discounts for customers", icon: TicketPercent, color: "#db2777", section: "promos" },
    { key: "payments", label: "Payments", note: info.payments || "How customers pay you", icon: CreditCard, color: "#2563eb", section: "payments" },
    { key: "dates", label: "Order dates", note: "Dates customers can pick", icon: CalendarDays, color: "#16a34a", onClick: onOrderDates },
    { key: "posters", label: "Story posters", note: "For Status & Stories", icon: ImageIcon, color: "#ea580c", href: "/dashboard/poster" },
  ];

  return (
    <div className={`fixed inset-0 z-50 ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
      <div
        className={`absolute inset-0 bg-black/40 transition-opacity duration-200 ${open ? "opacity-100" : "opacity-0"}`}
        onClick={onClose}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="More"
        className={`absolute inset-x-2 bottom-2 mx-auto max-h-[85dvh] max-w-lg overflow-y-auto overscroll-contain rounded-[28px] bg-zinc-50 p-4 pb-5 shadow-[0_-10px_40px_rgba(0,0,0,0.2)] transition-transform duration-200 ease-out dark:bg-zinc-900 ${
          open ? "translate-y-0" : "translate-y-[110%]"
        }`}
        style={{ marginBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-extrabold">More</h2>
          <button type="button" onClick={onClose} className="rounded-full p-2 text-zinc-500 hover:bg-zinc-200 dark:hover:bg-zinc-800" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {tiles.map((t, i) => {
            const on = t.section === active;
            const body = (
              <>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: `${t.color}1f`, color: t.color }}>
                  <t.icon className="h-5 w-5" aria-hidden />
                </span>
                <span className="mt-2 block text-sm font-semibold">{t.label}</span>
                <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">{t.note}</span>
              </>
            );
            const cls = `rounded-2xl bg-white p-3.5 text-left shadow-sm ring-1 transition active:scale-[0.98] dark:bg-zinc-800 ${
              on ? "ring-2 ring-zinc-900 dark:ring-white" : "ring-black/5 dark:ring-white/10"
            }`;
            return t.href ? (
              <a key={t.key} href={t.href} className={cls} data-first={i === 0 ? "" : undefined} onClick={onClose}>
                {body}
              </a>
            ) : (
              <button
                key={t.key}
                type="button"
                className={cls}
                data-first={i === 0 ? "" : undefined}
                aria-current={on ? "page" : undefined}
                onClick={() => {
                  onClose();
                  if (t.section) onGo(t.section);
                  else t.onClick?.();
                }}
              >
                {body}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            onGo("upgrade");
          }}
          className="mt-2.5 flex w-full items-center gap-3 rounded-2xl bg-gradient-to-br from-zinc-900 to-zinc-700 p-3.5 text-left text-white"
        >
          <Crown className="h-6 w-6 shrink-0 text-amber-300" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{plan.name}</span>
            <span className="block truncate text-xs text-white/75">{plan.detail}</span>
          </span>
          <span className="text-sm text-white/85">{plan.cta} ›</span>
        </button>

        {storeSlug && (
          <a
            href={`/${storeSlug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2.5 flex items-center justify-center gap-2 rounded-2xl bg-white py-3 text-sm font-semibold shadow-sm ring-1 ring-black/5 dark:bg-zinc-800 dark:ring-white/10"
          >
            View my store <ExternalLink className="h-4 w-4" aria-hidden />
          </a>
        )}
        <p className="mt-3 text-center text-xs text-zinc-500">Signed in as {email || "—"}</p>
      </div>
    </div>
  );
}
