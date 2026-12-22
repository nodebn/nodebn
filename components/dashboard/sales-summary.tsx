"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

type Item = { name: string; quantity: number; price_cents: number };
type Order = {
  id: string;
  customer_name: string;
  total_cents: number;
  currency: string;
  status: string;
  created_at: string;
  order_items: Item[];
};

type Period = "7d" | "30d" | "month" | "all";

const PERIODS: { id: Period; label: string }[] = [
  { id: "7d", label: "Last 7 days" },
  { id: "30d", label: "Last 30 days" },
  { id: "month", label: "This month" },
  { id: "all", label: "All time" },
];

/** Orders the seller has confirmed (paid or later). Pending is shown separately. */
const CONFIRMED = new Set(["paid", "in_progress", "fulfilled"]);

function periodStart(period: Period): Date | null {
  const now = new Date();
  if (period === "7d") return new Date(now.getTime() - 7 * 86400e3);
  if (period === "30d") return new Date(now.getTime() - 30 * 86400e3);
  if (period === "month") {
    // Start of this month in Brunei time (UTC+8).
    const bn = new Date(now.getTime() + 8 * 3600e3);
    return new Date(Date.UTC(bn.getUTCFullYear(), bn.getUTCMonth(), 1) - 8 * 3600e3);
  }
  return null;
}

const money = (cents: number, currency = "BND") => `${currency} ${(cents / 100).toFixed(2)}`;

function csvCell(v: string | number) {
  const s = String(v);
  // Quote, and stop spreadsheet apps treating text as a formula.
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** Sales tab: revenue, order counts, best sellers and CSV export (Pro and Business). */
export function SalesSummary({ storeId, allowed }: { storeId: string; allowed: boolean }) {
  const [period, setPeriod] = useState<Period>("30d");
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    (async () => {
      setOrders(null);
      setError(null);
      let q = createBrowserSupabaseClient()
        .from("orders")
        .select("id, customer_name, total_cents, currency, status, created_at, order_items (name, quantity, price_cents)")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false });
      const start = periodStart(period);
      if (start) q = q.gte("created_at", start.toISOString());
      const { data, error } = await q;
      if (cancelled) return;
      if (error) setError("Could not load sales. Please try again.");
      else setOrders((data ?? []) as Order[]);
    })();
    return () => {
      cancelled = true;
    };
  }, [allowed, storeId, period]);

  const stats = useMemo(() => {
    const list = orders ?? [];
    const confirmed = list.filter((o) => CONFIRMED.has(o.status));
    const pending = list.filter((o) => o.status === "pending" || o.status === "completed");
    const revenue = confirmed.reduce((sum, o) => sum + o.total_cents, 0);
    const best = new Map<string, { qty: number; cents: number }>();
    for (const o of confirmed) {
      for (const it of o.order_items ?? []) {
        const row = best.get(it.name) ?? { qty: 0, cents: 0 };
        row.qty += it.quantity;
        row.cents += it.quantity * it.price_cents;
        best.set(it.name, row);
      }
    }
    return {
      currency: list[0]?.currency || "BND",
      revenue,
      confirmed: confirmed.length,
      average: confirmed.length ? Math.round(revenue / confirmed.length) : 0,
      pendingCount: pending.length,
      pendingCents: pending.reduce((sum, o) => sum + o.total_cents, 0),
      cancelled: list.filter((o) => o.status === "cancelled").length,
      best: Array.from(best.entries()).sort((a, b) => b[1].qty - a[1].qty).slice(0, 5),
    };
  }, [orders]);

  const exportCsv = () => {
    const rows = [["Order", "Date", "Customer", "Status", "Items", "Total"]];
    for (const o of orders ?? []) {
      rows.push([
        o.id.slice(-8).toUpperCase(),
        new Date(o.created_at).toLocaleString("en-GB", { timeZone: "Asia/Brunei" }),
        o.customer_name,
        o.status,
        (o.order_items ?? []).map((i) => `${i.quantity}x ${i.name}`).join("; "),
        (o.total_cents / 100).toFixed(2),
      ]);
    }
    const csv = rows.map((r) => r.map(csvCell).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `nodebn-orders-${period}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!allowed) {
    return (
      <div className="rounded-lg border p-6 text-center">
        <Lock className="mx-auto h-6 w-6 text-muted-foreground" />
        <h3 className="mt-2 text-lg font-semibold">Sales summary</h3>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          See your revenue, best sellers and pending payments at a glance, and export your orders to a spreadsheet.
          Included in Pro and Business.
        </p>
        <Button className="mt-4" asChild>
          <a href="/dashboard?tab=upgrade">See plans</a>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {PERIODS.map((p) => (
          <Button key={p.id} size="sm" variant={period === p.id ? "default" : "outline"} onClick={() => setPeriod(p.id)}>
            {p.label}
          </Button>
        ))}
        <Button size="sm" variant="outline" className="ml-auto" onClick={exportCsv} disabled={!orders?.length}>
          <Download className="mr-1 h-4 w-4" /> Export CSV
        </Button>
      </div>

      {error ? (
        <p className="text-sm text-red-600">{error}</p>
      ) : !orders ? (
        <p className="text-sm text-muted-foreground">Loading sales…</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Sales" value={money(stats.revenue, stats.currency)} note={`${stats.confirmed} paid order${stats.confirmed === 1 ? "" : "s"}`} />
            <Stat label="Average order" value={money(stats.average, stats.currency)} />
            <Stat label="Awaiting payment" value={money(stats.pendingCents, stats.currency)} note={`${stats.pendingCount} pending`} />
            <Stat label="Cancelled" value={String(stats.cancelled)} note="orders" />
          </div>
          <p className="text-xs text-muted-foreground">
            Sales count orders marked Paid, In progress or Fulfilled. Pending orders aren&apos;t counted until you mark them paid.
          </p>

          <div className="rounded-lg border">
            <h3 className="border-b px-4 py-2 text-sm font-semibold">Best sellers</h3>
            {stats.best.length === 0 ? (
              <p className="px-4 py-3 text-sm text-muted-foreground">No paid orders in this period yet.</p>
            ) : (
              <ol className="divide-y">
                {stats.best.map(([name, row], i) => (
                  <li key={name} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
                    <span className="min-w-0 truncate">
                      <span className="mr-2 text-muted-foreground">{i + 1}.</span>
                      {name}
                    </span>
                    <span className="shrink-0 text-muted-foreground">
                      {row.qty} sold · {money(row.cents, stats.currency)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
      {note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
    </div>
  );
}
