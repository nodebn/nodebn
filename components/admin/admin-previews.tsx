"use client";

import { useCallback, useEffect, useState } from "react";
import imageCompression from "browser-image-compression";
import { Check, Copy, ExternalLink, ImagePlus, Loader2, Trash2 } from "lucide-react";

import { STORE_CATEGORIES } from "@/lib/store-categories";
import { BRUNEI_BANKS } from "@/lib/banks";

type Product = { id: string; name: string; category: string | null; price_cents: number; image_url: string | null; sort_order: number };
type Preview = {
  id: string;
  code: string;
  name: string;
  category: string | null;
  logo_url: string | null;
  created_at: string;
  expires_at: string;
  views: number;
  last_viewed_at: string | null;
  accepted_at: string | null;
  delivery_options: Delivery[];
  banks: string[];
  preview_products: Product[];
};
type Delivery = { kind: "store" | "pickup" | "delivery" | "online"; name: string; description: string; fee_cents: number };

const DELIVERY_KINDS: { kind: Delivery["kind"]; name: string; description: string; hint: string }[] = [
  { kind: "store", name: "Pickup in store", description: "", hint: "Shop address, opening hours" },
  { kind: "pickup", name: "Pickup", description: "Collect from the seller", hint: "e.g. Kiulap, Gadong" },
  { kind: "delivery", name: "Delivery", description: "Delivered to you", hint: "e.g. Brunei-Muara only" },
  { kind: "online", name: "Online delivery", description: "Sent to you online", hint: "e.g. codes sent on WhatsApp" },
];

/** Products grouped by category, in the order categories first appear. null = no categories at all. */
function groupByCategory(products: Product[]): [string | null, Product[]][] {
  if (!products.some((p) => p.category)) return [[null, products]];
  const groups = new Map<string, Product[]>();
  for (const p of products) {
    const key = p.category ?? "";
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  const named = Array.from(groups.entries()).filter(([k]) => k !== "");
  const none = groups.get("");
  return none ? [...named, ["", none]] : named;
}

const money = (c: number) => `BND ${(c / 100).toFixed(2)}`;
const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const stateOf = (p: Preview) => (p.accepted_at ? "accepted" : new Date(p.expires_at).getTime() <= Date.now() ? "expired" : "open");

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: "no-store", ...init });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong. Please try again.");
  return data as T;
}

/** NodeBN admin: private preview stores to show sellers before they sign up. */
export function AdminPreviews() {
  const [previews, setPreviews] = useState<Preview[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await api<{ previews: Preview[] }>("/api/admin/previews");
      setPreviews(data.previews.map((p) => ({ ...p, preview_products: [...(p.preview_products ?? [])].sort((a, b) => a.sort_order - b.sort_order) })));
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => void load(), [load]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { preview } = await api<{ preview: Preview }>("/api/admin/previews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, category: category || null }),
      });
      setPreviews((list) => [preview, ...(list ?? [])]);
      setOpen(preview.id);
      setName("");
      setCategory("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const update = (id: string, fn: (p: Preview) => Preview) => setPreviews((list) => (list ?? []).map((p) => (p.id === id ? fn(p) : p)));

  return (
    <section className="mt-8 rounded-2xl border bg-background p-4 sm:p-5" aria-labelledby="previews-title">
      <h2 id="previews-title" className="text-lg font-bold">Store previews</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Build a private preview from a seller&apos;s catalog and send them the link. Only people with the link can see it, it can&apos;t take
        orders, and it&apos;s deleted after 14 days unless the seller keeps it.
      </p>

      <form onSubmit={create} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input
          aria-label="Store name"
          className="h-11 flex-1 rounded-xl border px-3 text-base"
          placeholder="Store name, e.g. Kuih Mama"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
        />
        <select aria-label="Store type" className="h-11 rounded-xl border px-3 text-base" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Type of store</option>
          {STORE_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </select>
        <button type="submit" disabled={busy || name.trim().length < 2} className="h-11 rounded-xl bg-zinc-900 px-4 font-semibold text-white disabled:opacity-50">
          {busy ? "Creating…" : "New preview"}
        </button>
      </form>
      {error ? <p role="alert" className="mt-2 text-sm text-red-600">{error}</p> : null}

      <ul className="mt-4 space-y-3">
        {previews === null ? (
          <li className="text-sm text-muted-foreground">Loading…</li>
        ) : previews.length === 0 ? (
          <li className="text-sm text-muted-foreground">No previews yet.</li>
        ) : (
          previews.map((p) => (
            <PreviewCard
              key={p.id}
              preview={p}
              expanded={open === p.id}
              onToggle={() => setOpen(open === p.id ? null : p.id)}
              onChange={(fn) => update(p.id, fn)}
              onDeleted={() => setPreviews((list) => (list ?? []).filter((x) => x.id !== p.id))}
            />
          ))
        )}
      </ul>
    </section>
  );
}

function PreviewCard({
  preview: p,
  expanded,
  onToggle,
  onChange,
  onDeleted,
}: {
  preview: Preview;
  expanded: boolean;
  onToggle: () => void;
  onChange: (fn: (p: Preview) => Preview) => void;
  onDeleted: () => void;
}) {
  const state = stateOf(p);
  const [lines, setLines] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<"link" | "msg" | null>(null);
  const url = typeof window !== "undefined" ? `${window.location.origin}/preview/${p.code}` : `/preview/${p.code}`;
  const message = `Hi ${p.name}! 👋 We turned your catalog into an online shop for you, free 🙂\n\nHave a look: ${url}\n\nCustomers order in one tap and the order comes straight to your WhatsApp. Want to keep it? Just tap "Keep this store".`;
  const editable = state === "open";

  const copy = async (what: "link" | "msg") => {
    try {
      await navigator.clipboard.writeText(what === "link" ? url : message);
      setCopied(what);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      window.prompt("Copy this:", what === "link" ? url : message);
    }
  };

  const addProducts = async () => {
    setBusy(true);
    setNote(null);
    try {
      const data = await api<{ added: Product[]; skipped: string[] }>(`/api/admin/previews/${p.id}/products`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lines }),
      });
      onChange((x) => ({ ...x, preview_products: [...x.preview_products, ...data.added] }));
      setLines(data.skipped.join("\n"));
      setNote(
        `Added ${data.added.length} product${data.added.length === 1 ? "" : "s"}.` +
          (data.skipped.length ? ` ${data.skipped.length} line${data.skipped.length === 1 ? " has" : "s have"} no price and stayed in the box.` : ""),
      );
    } catch (e) {
      setNote((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const upload = async (file: File, target: { productId?: string; logo?: boolean }) => {
    setNote(null);
    try {
      const small = await imageCompression(file, { maxSizeMB: 1.5, maxWidthOrHeight: 1600, useWebWorker: true });
      const form = new FormData();
      form.append("file", small, "photo.jpg");
      if (target.logo) form.append("logo", "1");
      if (target.productId) form.append("productId", target.productId);
      const { url: photo } = await api<{ url: string }>(`/api/admin/previews/${p.id}/photo`, { method: "POST", body: form });
      onChange((x) =>
        target.logo
          ? { ...x, logo_url: photo }
          : { ...x, preview_products: x.preview_products.map((pp) => (pp.id === target.productId ? { ...pp, image_url: photo } : pp)) },
      );
    } catch (e) {
      setNote((e as Error).message);
    }
  };

  const editProduct = async (prod: Product) => {
    const newName = window.prompt("Product name", prod.name);
    if (newName === null) return;
    const priceText = window.prompt("Price (BND)", (prod.price_cents / 100).toFixed(2));
    if (priceText === null) return;
    const categoryText = window.prompt("Category (leave empty for none)", prod.category ?? "");
    if (categoryText === null) return;
    const cents = Math.round(Number(priceText.replace(/[^\d.]/g, "")) * 100);
    if (!Number.isFinite(cents) || cents < 0) return setNote("Enter a valid price.");
    try {
      const { product } = await api<{ product: Product }>(`/api/admin/previews/${p.id}/products`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: prod.id, name: newName, price_cents: cents, category: categoryText }),
      });
      onChange((x) => ({ ...x, preview_products: x.preview_products.map((pp) => (pp.id === product.id ? product : pp)) }));
    } catch (e) {
      setNote((e as Error).message);
    }
  };

  const removeProduct = async (prod: Product) => {
    if (!window.confirm(`Remove "${prod.name}"?`)) return;
    try {
      await api(`/api/admin/previews/${p.id}/products`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: prod.id }),
      });
      onChange((x) => ({ ...x, preview_products: x.preview_products.filter((pp) => pp.id !== prod.id) }));
    } catch (e) {
      setNote((e as Error).message);
    }
  };

  const extend = async () => {
    try {
      const { preview } = await api<{ preview: Preview }>(`/api/admin/previews/${p.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ extend: true }),
      });
      onChange((x) => ({ ...x, expires_at: preview.expires_at }));
    } catch (e) {
      setNote((e as Error).message);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete the preview for ${p.name}? Its photos are deleted too.`)) return;
    try {
      await api(`/api/admin/previews/${p.id}`, { method: "DELETE" });
      onDeleted();
    } catch (e) {
      setNote((e as Error).message);
    }
  };

  const badge =
    state === "accepted"
      ? "bg-emerald-100 text-emerald-800"
      : state === "expired"
        ? "bg-zinc-200 text-zinc-700"
        : p.views
          ? "bg-sky-100 text-sky-800"
          : "bg-amber-100 text-amber-800";
  const status =
    state === "accepted"
      ? `Accepted ${shortDate(p.accepted_at as string)}`
      : state === "expired"
        ? "Expired"
        : p.views
          ? `Opened ${p.views}×`
          : "Not opened yet";

  return (
    <li className="rounded-xl border p-3" data-preview={p.code}>
      <button type="button" onClick={onToggle} className="flex w-full items-center gap-3 text-left" aria-expanded={expanded}>
        <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-zinc-100 text-sm font-bold">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {p.logo_url ? <img src={p.logo_url} alt="" className="size-full object-cover" /> : p.name.slice(0, 1).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{p.name}</span>
          <span className="block text-xs text-muted-foreground">
            {p.preview_products.length} products · {state === "open" ? `until ${shortDate(p.expires_at)}` : `made ${shortDate(p.created_at)}`}
          </span>
        </span>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${badge}`}>{status}</span>
      </button>

      {expanded ? (
        <div className="mt-3 space-y-4 border-t pt-3">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void copy("msg")} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#25D366] px-3 text-sm font-semibold text-[#04140a]">
              {copied === "msg" ? <Check className="size-4" /> : <Copy className="size-4" />} Copy WhatsApp message
            </button>
            <button type="button" onClick={() => void copy("link")} className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold">
              {copied === "link" ? <Check className="size-4" /> : <Copy className="size-4" />} Copy link
            </button>
            <a href={`/preview/${p.code}`} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold">
              <ExternalLink className="size-4" /> Open
            </a>
            {state !== "accepted" ? (
              <>
                <button type="button" onClick={() => void extend()} className="h-9 rounded-lg border px-3 text-sm font-semibold">+14 days</button>
                <button type="button" onClick={() => void remove()} className="h-9 rounded-lg border border-red-200 px-3 text-sm font-semibold text-red-600">Delete</button>
              </>
            ) : null}
          </div>

          {editable ? (
            <>
              <label className="flex w-fit cursor-pointer items-center gap-2 text-sm font-semibold">
                <ImagePlus className="size-4" /> {p.logo_url ? "Change logo" : "Add logo"}
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0], { logo: true })} />
              </label>

              <div>
                <label htmlFor={`lines-${p.id}`} className="text-sm font-semibold">Add products (one per line, with a price)</label>
                <p className="text-xs text-muted-foreground">Start a line with # for a category, e.g. <code># Kuih</code>. Products under it go into that category.</p>
                <textarea
                  id={`lines-${p.id}`}
                  rows={5}
                  className="mt-1 w-full rounded-xl border p-3 text-base"
                  placeholder={"# Kuih\nKuih Lapis 1 box - 8\nBingka Pandan 8x8 - 10\n# Drinks\nTeh Tarik - 1.50"}
                  value={lines}
                  onChange={(e) => setLines(e.target.value)}
                />
                <button type="button" disabled={busy || !lines.trim()} onClick={() => void addProducts()} className="mt-2 inline-flex h-10 items-center gap-2 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white disabled:opacity-50">
                  {busy ? <Loader2 className="size-4 animate-spin" /> : null} Add products
                </button>
              </div>
            </>
          ) : null}

          {editable ? <CheckoutEditor preview={p} onSaved={(d, banks) => onChange((x) => ({ ...x, delivery_options: d, banks }))} /> : null}

          {note ? <p role="status" className="text-sm text-zinc-700">{note}</p> : null}

          {p.preview_products.length ? (
            <ul className="divide-y rounded-xl border">
              {groupByCategory(p.preview_products).flatMap(([cat, prods]) => [
                cat !== null ? (
                  <li key={`cat-${cat}`} className="bg-zinc-50 px-2.5 py-1.5 text-xs font-bold uppercase tracking-wide text-zinc-500">{cat || "No category"}</li>
                ) : null,
                ...prods.map((prod) => (
                <li key={prod.id} className="flex items-center gap-3 p-2.5">
                  <label className={`relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-zinc-100 ${editable ? "cursor-pointer" : ""}`} title={editable ? "Add or change photo" : undefined}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {prod.image_url ? <img src={prod.image_url} alt="" className="size-full object-cover" /> : <ImagePlus className="size-5 text-zinc-400" aria-label="Add photo" />}
                    {editable ? (
                      <input type="file" accept="image/*" className="sr-only" aria-label={`Photo for ${prod.name}`} onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0], { productId: prod.id })} />
                    ) : null}
                  </label>
                  <button type="button" disabled={!editable} onClick={() => void editProduct(prod)} className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-sm font-medium">{prod.name}</span>
                    <span className="block text-xs tabular-nums text-muted-foreground">{money(prod.price_cents)}</span>
                  </button>
                  {editable ? (
                    <button type="button" onClick={() => void removeProduct(prod)} aria-label={`Remove ${prod.name}`} className="rounded-lg p-2 text-zinc-400 hover:text-red-600">
                      <Trash2 className="size-4" />
                    </button>
                  ) : null}
                </li>
              )),
              ])}
            </ul>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

const BANK_LABEL: Record<string, string> = {
  "Bank Islam Brunei Darussalam": "BIBD",
  "BIBD VCARD": "BIBD VCard",
  "Baiduri Bank": "Baiduri",
  TAIB: "TAIB",
  "Standard Chartered Brunei": "Standard Chartered",
  "Cash Upon Delivery": "Cash on delivery",
};

/** Delivery options and banks shown at the preview's checkout. */
function CheckoutEditor({ preview, onSaved }: { preview: Preview; onSaved: (d: Delivery[], banks: string[]) => void }) {
  const [delivery, setDelivery] = useState<Delivery[]>(preview.delivery_options ?? []);
  const [banks, setBanks] = useState<string[]>(preview.banks ?? []);
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [msg, setMsg] = useState<string | null>(null);

  const add = (kind: Delivery["kind"]) => {
    const k = DELIVERY_KINDS.find((x) => x.kind === kind)!;
    setDelivery((d) => [...d, { kind, name: k.name, description: k.description, fee_cents: 0 }]);
    setState("idle");
  };
  const set = (i: number, patch: Partial<Delivery>) => {
    setDelivery((d) => d.map((x, j) => (j === i ? { ...x, ...patch } : x)));
    setState("idle");
  };
  const save = async () => {
    setState("saving");
    setMsg(null);
    try {
      const { preview: saved } = await api<{ preview: Preview }>(`/api/admin/previews/${preview.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ delivery_options: delivery, banks }),
      });
      onSaved(saved.delivery_options, saved.banks);
      setState("saved");
    } catch (e) {
      setMsg((e as Error).message);
      setState("idle");
    }
  };

  return (
    <div className="space-y-3 rounded-xl border p-3">
      <div>
        <p className="text-sm font-semibold">Delivery options at checkout</p>
        <p className="text-xs text-muted-foreground">These carry over to the seller&apos;s store when they keep it.</p>
        <ul className="mt-2 space-y-2">
          {delivery.map((d, i) => {
            const hint = DELIVERY_KINDS.find((k) => k.kind === d.kind)?.hint;
            return (
              <li key={i} className="space-y-1.5 rounded-lg bg-zinc-50 p-2">
                <div className="flex gap-2">
                  <input aria-label="Option name" className="h-9 min-w-0 flex-1 rounded-lg border px-2 text-base" value={d.name} maxLength={120} onChange={(e) => set(i, { name: e.target.value })} />
                  {d.kind === "delivery" ? (
                    <input
                      aria-label="Delivery fee (BND)"
                      inputMode="decimal"
                      className="h-9 w-20 rounded-lg border px-2 text-base"
                      placeholder="Fee"
                      defaultValue={d.fee_cents ? (d.fee_cents / 100).toFixed(2) : ""}
                      onChange={(e) => set(i, { fee_cents: Math.max(0, Math.round(Number(e.target.value.replace(/[^\d.]/g, "") || 0) * 100)) })}
                    />
                  ) : null}
                  <button type="button" aria-label={`Remove ${d.name}`} onClick={() => { setDelivery((x) => x.filter((_, j) => j !== i)); setState("idle"); }} className="px-1 text-zinc-400 hover:text-red-600">
                    <Trash2 className="size-4" />
                  </button>
                </div>
                <input aria-label="Description" className="h-9 w-full rounded-lg border px-2 text-base" placeholder={hint} value={d.description} maxLength={160} onChange={(e) => set(i, { description: e.target.value })} />
              </li>
            );
          })}
        </ul>
        {delivery.length < 6 ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {DELIVERY_KINDS.map((k) => (
              <button key={k.kind} type="button" onClick={() => add(k.kind)} className="h-8 rounded-full border px-3 text-xs font-semibold">+ {k.name}</button>
            ))}
          </div>
        ) : null}
      </div>
      <div>
        <p className="text-sm font-semibold">Payment at checkout</p>
        <p className="text-xs text-muted-foreground">Shown as examples only. No account numbers are shown on previews.</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {BRUNEI_BANKS.map((b) => {
            const on = banks.includes(b);
            return (
              <button
                key={b}
                type="button"
                aria-pressed={on}
                onClick={() => { setBanks((x) => (on ? x.filter((y) => y !== b) : [...x, b])); setState("idle"); }}
                className={`h-8 rounded-full border px-3 text-xs font-semibold ${on ? "border-zinc-900 bg-zinc-900 text-white" : ""}`}
              >
                {on ? "✓ " : ""}{BANK_LABEL[b] ?? b}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => void save()} disabled={state === "saving"} className="h-9 rounded-lg bg-zinc-900 px-4 text-sm font-semibold text-white disabled:opacity-50">
          {state === "saving" ? "Saving…" : state === "saved" ? "Saved ✓" : "Save checkout"}
        </button>
        {msg ? <span role="alert" className="text-sm text-red-600">{msg}</span> : null}
      </div>
    </div>
  );
}
