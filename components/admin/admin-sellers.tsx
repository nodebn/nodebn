"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PLANS, daysUntil, effectivePlanId, formatPlanDate, getPlan, paymentReference, type PlanId } from "@/lib/plans";
import { STORE_CATEGORIES } from "@/lib/store-categories";

export type SellerRow = {
  user_id: string;
  email: string;
  signed_up: string;
  store_name: string | null;
  store_slug: string | null;
  plan: string;
  status: string;
  end_date: string | null;
  is_trial: boolean;
  free_alerts: boolean;
  products: number;
  orders_30d: number;
  last_order: string | null;
  category?: string | null;
  show_in_discover?: boolean;
  is_verified?: boolean;
};

type Filter = "all" | "paid" | "trial" | "ending" | "free" | "nocat";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "paid", label: "Paid" },
  { id: "trial", label: "On trial" },
  { id: "ending", label: "Ending in 7 days" },
  { id: "free", label: "Free" },
  { id: "nocat", label: "No category" },
];

/** The plan a seller has right now, as the site treats it. */
function current(s: SellerRow) {
  const plan = effectivePlanId(s);
  const trial = s.is_trial && plan !== "free";
  const left = plan !== "free" ? daysUntil(s.end_date) : null;
  return { plan, trial, left };
}

export function AdminSellers({ sellers: initial }: { sellers: SellerRow[] }) {
  const router = useRouter();
  // Local copy so a change shows at once; refreshed from the server after.
  const [sellers, setSellers] = useState(initial);
  useEffect(() => setSellers(initial), [initial]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [target, setTarget] = useState<SellerRow | null>(null);
  const [plan, setPlan] = useState<PlanId>("pro");
  const [months, setMonths] = useState(1);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const counts = useMemo(() => {
    const c = { paid: 0, trial: 0, free: 0 };
    for (const s of sellers) {
      const { plan, trial } = current(s);
      if (plan === "free") c.free++;
      else if (trial) c.trial++;
      else c.paid++;
    }
    return c;
  }, [sellers]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sellers.filter((s) => {
      const { plan, trial, left } = current(s);
      if (filter === "paid" && (plan === "free" || trial)) return false;
      if (filter === "trial" && !trial) return false;
      if (filter === "free" && plan !== "free") return false;
      if (filter === "ending" && !(left !== null && left <= 7)) return false;
      if (filter === "nocat" && (s.category || !s.store_slug)) return false;
      if (!q) return true;
      return [s.email, s.store_name, s.store_slug, paymentReference(s.store_slug)]
        .some((v) => v?.toLowerCase().includes(q));
    });
  }, [sellers, query, filter]);

  const open = (s: SellerRow) => {
    const { plan: p, trial } = current(s);
    setTarget(s);
    setPlan(p === "free" || trial ? "pro" : p);
    setMonths(1);
    setError(null);
  };

  const submit = async (planId: PlanId) => {
    if (!target) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: target.user_id, plan: planId, months: planId === "free" ? 0 : months }),
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Could not update the plan.");
      setSellers((list) =>
        list.map((s) =>
          s.user_id === target.user_id
            ? { ...s, plan: json.plan, status: json.status, end_date: json.end_date, is_trial: json.is_trial }
            : s,
        ),
      );
      const name = target.store_name || target.email;
      setNotice(
        planId === "free"
          ? `${name} is now on Free.`
          : `${name} is on ${PLANS[planId].name} until ${json.end_date ? formatPlanDate(json.end_date) : "no end date"}.`,
      );
      setTarget(null);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update the plan.");
    } finally {
      setBusy(false);
    }
  };

  const [rowState, setRowState] = useState<Record<string, string>>({});
  const saveStore = async (s: SellerRow, change: { category?: string | null; showInDiscover?: boolean; verified?: boolean }) => {
    setRowState((r) => ({ ...r, [s.user_id]: "Saving…" }));
    try {
      const res = await fetch("/api/admin/store", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: s.user_id, ...change }),
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Could not save.");
      setSellers((list) => list.map((x) => (x.user_id === s.user_id ? { ...x, category: json.category, show_in_discover: json.show_in_discover, is_verified: json.is_verified } : x)));
      setRowState((r) => ({ ...r, [s.user_id]: "Saved ✓" }));
      setTimeout(() => setRowState((r) => ({ ...r, [s.user_id]: "" })), 2500);
    } catch (e) {
      setRowState((r) => ({ ...r, [s.user_id]: e instanceof Error ? e.message : "Could not save." }));
    }
  };

  const t = target ? current(target) : null;
  const extends_ = target && t && t.plan === plan && !t.trial && target.end_date && (t.left ?? 0) > 0;
  // Yearly is discounted; shorter periods are the monthly price times months.
  const amount = months === 12 ? PLANS[plan].priceYearBnd : PLANS[plan].priceBnd * months;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Sellers</h1>
        <p className="text-sm text-muted-foreground">
          {sellers.length} sellers · {counts.paid} paid · {counts.trial} on trial · {counts.free} free
        </p>
      </div>

      {notice && (
        <div className="flex items-start justify-between gap-3 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-900 dark:border-green-800 dark:bg-green-950 dark:text-green-100">
          <span>✅ {notice}</span>
          <button className="text-green-700" onClick={() => setNotice(null)} aria-label="Dismiss">✕</button>
        </div>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search store, email or payment reference"
          className="h-9 w-full rounded-md border bg-background px-3 text-sm sm:max-w-sm"
        />
        <div className="flex flex-wrap gap-1">
          {FILTERS.map((f) => (
            <Button key={f.id} size="sm" variant={filter === f.id ? "default" : "outline"} onClick={() => setFilter(f.id)}>
              {f.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="divide-y rounded-lg border">
        {shown.length === 0 && <p className="p-4 text-sm text-muted-foreground">No sellers match.</p>}
        {shown.map((s) => {
          const { plan, trial, left } = current(s);
          return (
            <div key={s.user_id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{s.store_name || "(no store yet)"}</span>
                  <Badge variant={plan === "free" ? "secondary" : "default"} className={trial ? "bg-amber-500" : plan !== "free" ? "bg-green-600" : ""}>
                    {getPlan(plan).name}{trial ? " trial" : ""}
                  </Badge>
                  {s.free_alerts && plan === "free" && <Badge variant="outline">alerts kept</Badge>}
                  {s.status === "expired" && <Badge variant="outline">ended</Badge>}
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  {s.email}
                  {s.store_slug ? <> · <a className="underline" href={`/${s.store_slug}`} target="_blank" rel="noreferrer">/{s.store_slug}</a></> : null}
                  {s.store_slug ? <> · <span className="font-mono">{paymentReference(s.store_slug)}</span></> : null}
                </p>
                <p className="text-xs text-muted-foreground">
                  {s.products} products · {s.orders_30d} orders in 30 days
                  {s.last_order ? ` · last order ${formatPlanDate(s.last_order)}` : ""}
                  {plan !== "free" ? (s.end_date ? ` · until ${formatPlanDate(s.end_date)}${left !== null && left <= 7 ? ` (${left <= 0 ? "today" : `${left} day${left === 1 ? "" : "s"}`})` : ""}` : " · no end date") : ""}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-stretch gap-1.5 sm:items-end">
                {s.store_slug && (
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Category for ${s.store_name ?? "store"}`}
                      value={s.category ?? ""}
                      onChange={(e) => saveStore(s, { category: e.target.value || null })}
                      className="h-8 rounded-md border bg-background px-2 text-xs"
                    >
                      <option value="">No category</option>
                      {STORE_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                    </select>
                    <button
                      type="button"
                      aria-pressed={s.show_in_discover !== false}
                      onClick={() => saveStore(s, { showInDiscover: s.show_in_discover === false })}
                      className={`h-8 rounded-md border px-2 text-xs ${
                        s.show_in_discover !== false ? "border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : "text-muted-foreground"
                      }`}
                      title="Show this store on the public Discover page"
                    >
                      {s.show_in_discover !== false ? "✓ On Discover" : "Hidden from Discover"}
                    </button>
                    <button
                      type="button"
                      aria-pressed={s.is_verified === true}
                      onClick={() => {
                        if (s.is_verified || confirm(`Show the Verified tick on ${s.store_name ?? "this store"}? Only for stores you have checked are real.`)) {
                          void saveStore(s, { verified: !s.is_verified });
                        }
                      }}
                      className={`h-8 rounded-md border px-2 text-xs ${
                        s.is_verified ? "border-sky-600 bg-sky-50 text-sky-800 dark:bg-sky-950 dark:text-sky-200" : "text-muted-foreground"
                      }`}
                      title="Verified tick next to the store name"
                    >
                      {s.is_verified ? "✓ Verified" : "Verify store"}
                    </button>
                    {s.is_verified && plan === "free" ? (
                      <span className="text-[11px] text-amber-700 dark:text-amber-300" title="The tick only shows on Pro and Business">Tick hidden on Free</span>
                    ) : null}
                  </div>
                )}
                <div className="flex items-center gap-2">
                  {rowState[s.user_id] ? <span className="text-xs text-muted-foreground">{rowState[s.user_id]}</span> : null}
                  <Button size="sm" variant="outline" onClick={() => open(s)}>
                    Change plan
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <Dialog open={!!target} onOpenChange={(o) => !o && !busy && setTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{target?.store_name || target?.email}</DialogTitle>
            <DialogDescription>
              Now: {t ? `${getPlan(t.plan).name}${t.trial ? " trial" : ""}` : ""}
              {t && t.plan !== "free" && target?.end_date ? ` until ${formatPlanDate(target.end_date)}` : ""}
              {target?.store_slug ? ` · ${paymentReference(target.store_slug)}` : ""}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <p className="mb-1 text-sm font-medium">Plan</p>
              <div className="flex gap-2">
                {(["pro", "business"] as PlanId[]).map((p) => (
                  <Button key={p} size="sm" variant={plan === p ? "default" : "outline"} onClick={() => setPlan(p)}>
                    {PLANS[p].name}
                  </Button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-1 text-sm font-medium">Paid for</p>
              <div className="flex flex-wrap gap-2">
                {[1, 3, 6, 12].map((m) => (
                  <Button key={m} size="sm" variant={months === m ? "default" : "outline"} onClick={() => setMonths(m)}>
                    {m === 12 ? "1 year" : `${m} month${m === 1 ? "" : "s"}`}
                  </Button>
                ))}
              </div>
            </div>
            <p className="rounded-md bg-muted p-2 text-sm">
              Expected payment: <strong>BND {amount}</strong>.{" "}
              {extends_
                ? `Adds ${months === 12 ? "1 year" : `${months} month${months === 1 ? "" : "s"}`} to the current end date.`
                : "Starts today."}{" "}
              The seller gets a notification.
            </p>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button className="flex-1" disabled={busy} onClick={() => submit(plan)}>
                {busy ? "Saving…" : `Activate ${PLANS[plan].name}`}
              </Button>
              {t && t.plan !== "free" && (
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm("Move this seller to the Free plan now? Their store keeps taking orders.")) submit("free");
                  }}
                >
                  Move to Free
                </Button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
