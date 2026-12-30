"use client";

import { useCallback, useEffect, useState } from "react";
import { PackageX, ChevronRight } from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { LOW_STOCK_AT } from "@/lib/stock-alert-level";

type Row = { key: string; label: string; left: number };

/**
 * Home-tab card: options that are sold out or have LOW_STOCK_AT or fewer left.
 * Hidden when nothing is low. Only counts products and options that track stock.
 */
export function LowStockCard({ storeId, onGo }: { storeId: string; onGo: () => void }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    const db = createBrowserSupabaseClient();
    const { data } = await db
      .from("products")
      .select("id, name, stock_quantity, is_active, product_variants(id, name, stock_quantity, is_active)")
      .eq("store_id", storeId)
      .eq("is_active", true)
      .limit(500);
    const out: Row[] = [];
    for (const p of (data ?? []) as Array<{ id: string; name: string; stock_quantity: number | null; product_variants: { id: string; name: string; stock_quantity: number | null; is_active: boolean }[] }>) {
      const vs = (p.product_variants ?? []).filter((v) => v.is_active !== false);
      if (vs.length) {
        for (const v of vs) if (v.stock_quantity !== null && v.stock_quantity <= LOW_STOCK_AT) out.push({ key: v.id, label: `${p.name} (${v.name})`, left: Math.max(0, v.stock_quantity) });
      } else if (p.stock_quantity !== null && p.stock_quantity <= LOW_STOCK_AT) {
        out.push({ key: p.id, label: p.name, left: Math.max(0, p.stock_quantity) });
      }
    }
    out.sort((a, b) => a.left - b.left || a.label.localeCompare(b.label));
    setRows(out);
  }, [storeId]);

  useEffect(() => {
    load();
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [load]);

  if (!rows || rows.length === 0) return null;
  const soldOut = rows.filter((r) => r.left === 0).length;
  const shown = open ? rows : rows.slice(0, 4);

  return (
    <section aria-labelledby="low-stock-title" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/40">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-amber-500 text-white"><PackageX className="h-5 w-5" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <h2 id="low-stock-title" className="font-semibold text-amber-950 dark:text-amber-100">
            {soldOut > 0 ? `${soldOut} sold out` : ""}{soldOut > 0 && rows.length > soldOut ? " · " : ""}{rows.length > soldOut ? `${rows.length - soldOut} running low` : ""}
          </h2>
          <p className="text-sm text-amber-900/80 dark:text-amber-200/80">Restock so customers can keep ordering.</p>
        </div>
      </div>
      <ul className="mt-3 divide-y divide-amber-200/70 rounded-xl bg-white/70 dark:divide-amber-900 dark:bg-zinc-900/60">
        {shown.map((r) => (
          <li key={r.key} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
            <span className="min-w-0 truncate">{r.label}</span>
            <span className={`flex-none rounded-full px-2 py-0.5 text-xs font-semibold ${r.left === 0 ? "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300" : "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200"}`}>
              {r.left === 0 ? "Sold out" : `${r.left} left`}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-center justify-between gap-3">
        {rows.length > 4 ? (
          <button type="button" onClick={() => setOpen((o) => !o)} className="text-sm font-medium text-amber-900 underline-offset-2 hover:underline dark:text-amber-200">
            {open ? "Show less" : `Show all ${rows.length}`}
          </button>
        ) : <span />}
        <button type="button" onClick={onGo} className="inline-flex items-center gap-1 rounded-xl bg-amber-600 px-3 py-2 text-sm font-semibold text-white active:scale-95">
          Restock in Products <ChevronRight className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </section>
  );
}
