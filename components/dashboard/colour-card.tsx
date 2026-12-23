"use client";

import { useEffect, useState } from "react";
import { Check, Plus, X } from "lucide-react";

import { ACCENT_PRESETS, normalizeHex, readableAccent, UNSET_THEME } from "@/lib/accent";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

export const THEME_CHANGED_EVENT = "nodebn:theme-changed";

/**
 * For sellers who haven't chosen a store colour yet: pick one of the
 * presets, see it on a small preview of their store, save with one tap.
 */
export function ColourCard({ storeId, storeName, storeSlug, ownerId, themeColor }: { storeId: string; storeName: string; storeSlug: string; ownerId: string; themeColor: string | null | undefined }) {
  const key = `nodebn:colour-card-closed:${storeId}`;
  const chosenAlready = (() => {
    const c = normalizeHex(themeColor);
    return Boolean(c && c !== UNSET_THEME);
  })();
  const [hidden, setHidden] = useState(true);
  const [pick, setPick] = useState<string>(ACCENT_PRESETS[0].hex);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  useEffect(() => {
    try {
      setHidden(chosenAlready || Boolean(localStorage.getItem(key)));
    } catch {
      setHidden(chosenAlready);
    }
  }, [chosenAlready, key]);

  if (hidden) return null;

  const close = () => {
    try {
      localStorage.setItem(key, String(Date.now()));
    } catch {
      /* storage unavailable */
    }
    setHidden(true);
  };

  const save = async () => {
    setState("saving");
    const { error } = await createBrowserSupabaseClient()
      .from("stores")
      .update({ theme_color: pick, updated_at: new Date().toISOString() })
      .eq("id", storeId)
      .eq("owner_id", ownerId);
    if (error) {
      setState("error");
      return;
    }
    await fetch(`/api/revalidate?slug=${encodeURIComponent(storeSlug)}`, { method: "POST" }).catch(() => {});
    window.dispatchEvent(new CustomEvent(THEME_CHANGED_EVENT, { detail: pick }));
    setState("saved");
    setTimeout(close, 4000);
  };

  const accent = readableAccent(pick);

  return (
    <div className="relative rounded-2xl border bg-card p-4">
      <button type="button" onClick={close} aria-label="Not now" className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-full text-muted-foreground">
        <X className="size-4" />
      </button>
      <p className="pr-8 font-semibold">🎨 Give your store its own colour</p>
      <p className="mt-0.5 text-sm text-muted-foreground">Used for your buttons, cart and highlights. Pick the colour of your brand.</p>

      <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Store colour">
        {ACCENT_PRESETS.map((c) => (
          <button
            key={c.hex}
            type="button"
            role="radio"
            aria-checked={pick === c.hex}
            aria-label={c.name}
            title={c.name}
            onClick={() => {
              setPick(c.hex);
              setState("idle");
            }}
            className={`flex size-10 items-center justify-center rounded-full border-2 text-white transition ${pick === c.hex ? "border-foreground ring-2 ring-foreground/20" : "border-white shadow"}`}
            style={{ background: c.hex }}
          >
            {pick === c.hex ? <Check className="size-4" strokeWidth={3} /> : null}
          </button>
        ))}
      </div>

      {/* How the store will look */}
      <div className="mt-3 rounded-xl border bg-zinc-50 p-3 dark:bg-zinc-900" aria-label="Preview">
        <p className="text-sm font-bold">{storeName}</p>
        <div className="mt-2 flex gap-1.5">
          <span className="rounded-full px-3 py-1 text-xs font-medium text-white" style={{ background: accent }}>All</span>
          <span className="rounded-full border bg-white px-3 py-1 text-xs dark:bg-zinc-800">Menu</span>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <span className="relative h-12 w-12 rounded-lg bg-zinc-200 dark:bg-zinc-700">
            <span className="absolute -bottom-1 -right-1 flex size-6 items-center justify-center rounded-full text-white ring-2 ring-white" style={{ background: accent }}>
              <Plus className="size-3.5" strokeWidth={3} />
            </span>
          </span>
          <span className="flex h-9 flex-1 items-center justify-between rounded-xl px-3 text-xs font-semibold text-white" style={{ background: accent }}>
            <span>BND 12.00</span>
            <span className="rounded-lg bg-white px-2 py-1 text-zinc-900">Checkout ›</span>
          </span>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void save()}
          disabled={state === "saving" || state === "saved"}
          className="inline-flex h-10 items-center rounded-lg px-4 text-sm font-semibold text-white disabled:opacity-70"
          style={{ background: accent }}
        >
          {state === "saving" ? "Saving…" : state === "saved" ? "Saved ✓" : "Use this colour"}
        </button>
        {state === "saved" ? (
          <a href={`/${storeSlug}`} target="_blank" rel="noreferrer" className="text-sm font-medium underline-offset-2 hover:underline">
            See my store
          </a>
        ) : (
          <span className="text-xs text-muted-foreground">You can change it any time in Store settings.</span>
        )}
        {state === "error" ? <span className="text-xs text-red-600">Could not save. Please try again.</span> : null}
      </div>
    </div>
  );
}
