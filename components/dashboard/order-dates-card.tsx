"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DEFAULT_SLOTS,
  SLOT_CHOICES,
  addDays,
  bruneiToday,
  dateLabel,
  openDates,
  slotLabel,
  type FulfilmentSettings,
} from "@/lib/fulfilment";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const WEEKDAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** Monday-first weekday index (0 = Monday) of a YYYY-MM-DD date. */
const weekday = (d: string) => (new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7;

/**
 * Seller's order dates: which dates (and times) customers can choose for
 * products with "Customers choose a date" turned on.
 */
export function OrderDatesCard({ scheduledProducts }: { scheduledProducts: number }) {
  const today = bruneiToday();
  const [settings, setSettings] = useState<FulfilmentSettings | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [month, setMonth] = useState(today.slice(0, 7)); // YYYY-MM
  const [repeatDay, setRepeatDay] = useState(5); // Saturday
  const [repeatWeeks, setRepeatWeeks] = useState(8);

  useEffect(() => {
    fetch("/api/fulfilment-settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((s: FulfilmentSettings | null) => {
        if (!s) return;
        const clean = { ...s, dates: s.dates.filter((d) => d >= today) };
        setSettings(clean);
        setSaved(JSON.stringify(clean));
      })
      .catch(() => setMessage("Could not load your order dates."));
  }, [today]);

  const dirty = settings && JSON.stringify(settings) !== saved;
  const chosen = useMemo(() => new Set(settings?.dates ?? []), [settings]);

  const days = useMemo(() => {
    const first = `${month}-01`;
    const lead = weekday(first);
    const count = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
    return [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => addDays(first, i))] as (string | null)[];
  }, [month]);

  if (!settings) {
    return (
      <Card>
        <CardContent className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
          {message ?? (<><Loader2 className="h-4 w-4 animate-spin" /> Loading order dates…</>)}
        </CardContent>
      </Card>
    );
  }

  const update = (patch: Partial<FulfilmentSettings>) => {
    setMessage(null);
    setSettings((s) => (s ? { ...s, ...patch } : s));
  };
  const toggleDate = (d: string) => {
    const next = new Set(chosen);
    if (next.has(d)) next.delete(d);
    else next.add(d);
    update({ dates: Array.from(next).sort() });
  };
  const addWeekly = () => {
    const next = new Set(chosen);
    let d = today;
    while (weekday(d) !== repeatDay) d = addDays(d, 1);
    for (let i = 0; i < repeatWeeks; i++) next.add(addDays(d, i * 7));
    update({ dates: Array.from(next).sort() });
  };
  const slots = settings.slots.length ? settings.slots : DEFAULT_SLOTS;
  const toggleSlot = (t: string) => {
    const next = new Set(slots);
    if (next.has(t)) next.delete(t);
    else next.add(t);
    update({ slots: Array.from(next).sort() });
  };

  const save = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/fulfilment-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Could not save.");
      setSettings(json);
      setSaved(JSON.stringify(json));
      setMessage("Saved. Your store shows these dates now.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  };

  const monthName = new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const shiftMonth = (n: number) => {
    const d = new Date(`${month}-01T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + n);
    setMonth(d.toISOString().slice(0, 7));
  };
  const open = openDates(settings);
  const lastMonth = addDays(today, 365).slice(0, 7);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><CalendarDays className="h-5 w-5" /> Order dates</CardTitle>
        <CardDescription>
          Choose the dates customers can pick for their order, for products with &ldquo;Customers choose a date&rdquo; turned on
          {scheduledProducts ? ` (${scheduledProducts} of your products)` : " (turn it on when editing a product)"}.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <label className="flex items-start gap-3 rounded-md border p-3 text-sm">
          <input type="checkbox" className="mt-0.5 h-4 w-4" checked={settings.enabled} onChange={(e) => update({ enabled: e.target.checked })} />
          <span>
            <span className="font-medium">Customers can only choose these dates</span>
            <span className="block text-xs text-muted-foreground">Off: customers can pick any date from today.</span>
          </span>
        </label>

        <div className={settings.enabled ? "" : "pointer-events-none opacity-50"} aria-disabled={!settings.enabled}>
          <div className="flex items-center justify-between">
            <Button type="button" size="icon" variant="ghost" onClick={() => shiftMonth(-1)} disabled={month <= today.slice(0, 7)} aria-label="Previous month">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm font-semibold">{monthName}</span>
            <Button type="button" size="icon" variant="ghost" onClick={() => shiftMonth(1)} disabled={month >= lastMonth} aria-label="Next month">
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <div className="mt-2 grid grid-cols-7 gap-1 text-center text-xs">
            {WEEKDAYS.map((w) => <span key={w} className="py-1 text-muted-foreground">{w}</span>)}
            {days.map((d, i) =>
              d ? (
                <button
                  key={d}
                  type="button"
                  disabled={d < today}
                  onClick={() => toggleDate(d)}
                  aria-pressed={chosen.has(d)}
                  aria-label={dateLabel(d)}
                  className={`h-10 rounded-md text-sm ${
                    chosen.has(d)
                      ? "bg-emerald-600 font-semibold text-white"
                      : d < today
                      ? "text-muted-foreground/40"
                      : "hover:bg-muted"
                  } ${d === today && !chosen.has(d) ? "ring-1 ring-emerald-500" : ""}`}
                >
                  {Number(d.slice(8))}
                </button>
              ) : (
                <span key={`b${i}`} />
              ),
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span>Every</span>
            <select value={repeatDay} onChange={(e) => setRepeatDay(Number(e.target.value))} className="h-9 rounded-md border bg-background px-2">
              {WEEKDAY_NAMES.map((n, i) => <option key={n} value={i}>{n}</option>)}
            </select>
            <span>for</span>
            <select value={repeatWeeks} onChange={(e) => setRepeatWeeks(Number(e.target.value))} className="h-9 rounded-md border bg-background px-2">
              {[4, 8, 12].map((n) => <option key={n} value={n}>{n} weeks</option>)}
            </select>
            <Button type="button" size="sm" variant="outline" onClick={addWeekly}>Add dates</Button>
            {settings.dates.length > 0 && (
              <Button type="button" size="sm" variant="ghost" onClick={() => update({ dates: [] })}>Clear all</Button>
            )}
          </div>

          <p className="mt-3 text-sm">
            {settings.dates.length === 0 ? (
              <span className="text-amber-700">No dates chosen yet. Customers can&apos;t order scheduled products until you add some.</span>
            ) : (
              <>
                <strong>{open.length}</strong> date{open.length === 1 ? "" : "s"} open now
                {open.length > 0 ? `: ${open.slice(0, 6).map(dateLabel).join(", ")}${open.length > 6 ? "…" : ""}` : ""}
              </>
            )}
          </p>
        </div>

        <div>
          <p className="text-sm font-semibold">Times customers can choose</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {SLOT_CHOICES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => toggleSlot(t)}
                aria-pressed={slots.includes(t)}
                className={`rounded-full border px-2.5 py-1 text-xs ${slots.includes(t) ? "border-emerald-600 bg-emerald-600 text-white" : "hover:bg-muted"}`}
              >
                {slotLabel(t)}
              </button>
            ))}
          </div>
          {settings.slots.length === 0 && <p className="mt-1 text-xs text-muted-foreground">Using the standard times (9 AM – 8 PM). Tap to change.</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold">Orders close</span>
          <select
            value={settings.cutoffDays}
            onChange={(e) => update({ cutoffDays: Number(e.target.value) })}
            className="h-9 rounded-md border bg-background px-2"
          >
            <option value={0}>on the same day</option>
            {[1, 2, 3, 5, 7].map((n) => <option key={n} value={n}>{n} day{n > 1 ? "s" : ""} before</option>)}
          </select>
          <select
            value={settings.cutoffTime ?? ""}
            onChange={(e) => update({ cutoffTime: e.target.value || null })}
            className="h-9 rounded-md border bg-background px-2"
          >
            <option value="">at midnight</option>
            {SLOT_CHOICES.map((t) => <option key={t} value={t}>at {slotLabel(t)}</option>)}
          </select>
        </div>

        <div className="flex items-center gap-3">
          <Button type="button" onClick={save} disabled={busy || !dirty}>
            {busy ? "Saving…" : "Save order dates"}
          </Button>
          {message && <span className="text-sm text-muted-foreground">{message}</span>}
        </div>
      </CardContent>
    </Card>
  );
}
