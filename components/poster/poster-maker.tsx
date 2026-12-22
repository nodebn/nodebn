"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Copy, Download, Loader2, Share2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OCCASIONS, POSTER_LABELS, POSTER_STYLES, cleanLabel } from "@/lib/poster/options";

type Product = { name: string; slug: string; image: string | null };
type Props = {
  store: { name: string; slug: string; url: string };
  products: Product[];
  initialProduct: string | null;
  /** Free plan: posters left this week. Paid plans: null (unlimited). */
  freeLeft: number | null;
};

const LABEL_NAMES: Record<string, string> = {
  none: "No label",
  new: "New!",
  preorder: "Pre-order now",
  limited: "Limited stock",
  instant: "Instant delivery",
  promo: "Special price",
  lunch: "Order for lunch",
  custom: "My own…",
};

/**
 * Story poster maker: pick a product and a style, see a live preview, then
 * share straight to WhatsApp Status / Instagram or save the image.
 */
export function PosterMaker({ store, products, initialProduct, freeLeft: initialFreeLeft }: Props) {
  const withPhoto = products.filter((p) => p.image);
  const [product, setProduct] = useState(products.find((p) => p.slug === initialProduct)?.slug ?? withPhoto[0]?.slug ?? products[0]?.slug ?? "");
  const [style, setStyle] = useState<string>("bold");
  const [label, setLabel] = useState<string>("none");
  const [text, setText] = useState("");
  const [showPrice, setShowPrice] = useState(true);
  const [occasion, setOccasion] = useState<string>("raya");
  const [items, setItems] = useState<string[]>(withPhoto.slice(0, 3).map((p) => p.slug));
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [freeLeft, setFreeLeft] = useState(initialFreeLeft);

  const params = useMemo(() => {
    const q = new URLSearchParams({ style, label, price: showPrice ? "1" : "0", occasion });
    if (label === "custom") q.set("text", cleanLabel(text) ?? "");
    if (style === "menu") q.set("items", items.join(","));
    else q.set("product", product);
    return q;
  }, [style, label, text, showPrice, occasion, items, product]);

  // Live preview, a moment after the last change.
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  useEffect(() => {
    if (style === "menu" ? !items.length : !product) return;
    setLoading(true);
    const t = setTimeout(() => setPreviewUrl(`/api/poster?${params}&mode=preview`), label === "custom" ? 600 : 150);
    return () => clearTimeout(t);
  }, [params, style, items.length, product, label]);

  const productUrl = style === "menu" ? store.url : `${store.url}/${product}`;
  const chosen = products.find((p) => p.slug === product);

  const getPoster = async (): Promise<File | null> => {
    setMessage(null);
    const res = await fetch(`/api/poster?${params}&mode=download`, { cache: "no-store" });
    if (!res.ok) {
      const { error } = await res.json().catch(() => ({ error: null }));
      setMessage(error || "Could not make the poster. Please try again.");
      return null;
    }
    if (freeLeft !== null) setFreeLeft((n) => Math.max(0, (n ?? 1) - 1));
    const blob = await res.blob();
    return new File([blob], `${store.slug}-${style}-poster.jpg`, { type: "image/jpeg" });
  };

  // The finished poster for the current choices. Made with one tap ("Create
  // poster"), then shared with a second tap: iPhone Safari only opens the
  // share menu straight from a tap, not after waiting for the poster.
  const [ready, setReady] = useState<{ key: string; file: File } | null>(null);
  const isReady = ready?.key === params.toString();

  const create = async () => {
    setBusy(true);
    try {
      const file = await getPoster();
      if (file) setReady({ key: params.toString(), file });
    } finally {
      setBusy(false);
    }
  };

  const share = () => {
    if (!ready) return;
    setMessage(null);
    const data = { files: [ready.file], text: `Order here: ${productUrl}` };
    if (!navigator.canShare?.(data)) {
      setMessage("This browser can't share images. Tap Save image, then post it from your photos.");
      return;
    }
    // No waiting before this line: the share menu must open straight from the tap.
    navigator.share(data).catch((err: unknown) => {
      if ((err as { name?: string })?.name !== "AbortError") {
        setMessage("The share menu didn't open. Tap Save image, then post it from your photos.");
      }
    });
  };

  const save = () => {
    if (!ready) return;
    const url = URL.createObjectURL(ready.file);
    const a = document.createElement("a");
    a.href = url;
    a.download = ready.file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(productUrl);
    } catch {
      window.prompt("Copy your link:", productUrl);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!products.length) {
    return (
      <div className="mx-auto max-w-md px-4 py-10 text-center">
        <p className="text-lg font-semibold">Add a product first</p>
        <p className="mt-1 text-sm text-muted-foreground">Posters are made from your products&apos; photos and prices.</p>
        <Button className="mt-4" asChild><Link href="/dashboard?tab=products">Add products</Link></Button>
      </div>
    );
  }

  const outOfFree = freeLeft === 0;

  return (
    <div className="mx-auto max-w-5xl px-4 py-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <Link href="/dashboard?tab=products" className="flex items-center gap-1 text-sm text-muted-foreground hover:underline">
          <ArrowLeft className="h-4 w-4" /> Dashboard
        </Link>
        {freeLeft !== null && (
          <span className="rounded-full bg-muted px-3 py-1 text-xs">
            {freeLeft > 0 ? `${freeLeft} free poster this week` : "Free poster used this week"} ·{" "}
            <Link href="/dashboard?tab=upgrade" className="font-medium underline">Unlimited with Pro</Link>
          </span>
        )}
      </div>
      <h1 className="text-2xl font-bold">Story posters</h1>
      <p className="text-sm text-muted-foreground">For your WhatsApp Status and Instagram Story. Your link and a QR code are on every poster.</p>

      <div className="mt-5 grid gap-6 md:grid-cols-[1fr_360px]">
        <div className="order-2 space-y-5 md:order-1">
          <section>
            <h2 className="mb-2 text-sm font-semibold">Style</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {POSTER_STYLES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setStyle(s.id)}
                  className={`rounded-lg border p-3 text-left ${style === s.id ? "border-emerald-500 bg-emerald-50 ring-1 ring-emerald-500 dark:bg-emerald-950" : "hover:bg-muted/50"}`}
                  aria-pressed={style === s.id}
                >
                  <span className="block text-sm font-semibold">{s.name}</span>
                  <span className="block text-xs text-muted-foreground">{s.hint}</span>
                </button>
              ))}
            </div>
          </section>

          {style === "festive" && (
            <section>
              <h2 className="mb-2 text-sm font-semibold">Occasion</h2>
              <div className="flex flex-wrap gap-2">
                {OCCASIONS.map((o) => (
                  <Button key={o.id} size="sm" variant={occasion === o.id ? "default" : "outline"} onClick={() => setOccasion(o.id)}>
                    {o.name}
                  </Button>
                ))}
              </div>
            </section>
          )}

          {style === "menu" ? (
            <section>
              <h2 className="mb-2 text-sm font-semibold">Products <span className="font-normal text-muted-foreground">(up to 4)</span></h2>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {products.map((p) => {
                  const on = items.includes(p.slug);
                  return (
                    <button
                      key={p.slug}
                      onClick={() => setItems((list) => (on ? list.filter((x) => x !== p.slug) : list.length >= 4 ? list : [...list, p.slug]))}
                      className={`flex items-center gap-2 rounded-lg border p-2 text-left text-xs ${on ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950" : "hover:bg-muted/50"}`}
                      aria-pressed={on}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {p.image ? <img src={p.image} alt="" className="h-9 w-9 shrink-0 rounded object-cover" /> : <span className="h-9 w-9 shrink-0 rounded bg-muted" />}
                      <span className="line-clamp-2">{p.name}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          ) : (
            <section>
              <h2 className="mb-2 text-sm font-semibold">Product</h2>
              <select value={product} onChange={(e) => setProduct(e.target.value)} className="h-10 w-full rounded-md border bg-background px-3 text-sm">
                {products.map((p) => (
                  <option key={p.slug} value={p.slug}>{p.name}{p.image ? "" : " (no photo)"}</option>
                ))}
              </select>
              {chosen && !chosen.image && <p className="mt-1 text-xs text-amber-700">This product has no photo yet. Posters look best with one.</p>}
            </section>
          )}

          <section>
            <h2 className="mb-2 text-sm font-semibold">{style === "menu" ? "Heading" : "Label"}</h2>
            <div className="flex flex-wrap gap-2">
              {[...POSTER_LABELS.map((l) => l.id), "custom"].map((id) => (
                <Button key={id} size="sm" variant={label === id ? "default" : "outline"} onClick={() => setLabel(id)}>
                  {id === "none" && style === "menu" ? "Today's menu" : LABEL_NAMES[id]}
                </Button>
              ))}
            </div>
            {label === "custom" && (
              <input
                value={text}
                onChange={(e) => setText(e.target.value.slice(0, 22))}
                placeholder="e.g. Raya cookies are back"
                className="mt-2 h-10 w-full rounded-md border bg-background px-3 text-base"
                maxLength={22}
              />
            )}
          </section>

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4" checked={showPrice} onChange={(e) => setShowPrice(e.target.checked)} />
            Show price
          </label>
        </div>

        <div className="order-1 md:order-2">
          <div className="relative mx-auto aspect-[9/16] w-full max-w-[300px] overflow-hidden rounded-xl border bg-muted shadow-sm md:max-w-none">
            {previewUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={previewUrl}
                src={previewUrl}
                alt="Poster preview"
                className={`h-full w-full object-cover transition-opacity ${loading ? "opacity-40" : "opacity-100"}`}
                onLoad={() => setLoading(false)}
                onError={() => setLoading(false)}
              />
            )}
            {loading && <Loader2 className="absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 animate-spin text-muted-foreground" />}
          </div>

          <div className="mx-auto mt-3 grid max-w-[300px] gap-2 md:max-w-none">
            {isReady ? (
              <>
                <Button size="lg" onClick={share} className="bg-emerald-600 text-white hover:bg-emerald-700">
                  <Share2 className="mr-2 h-4 w-4" /> Share to Status / Story
                </Button>
                <p className="text-center text-xs text-muted-foreground">Your poster is ready. Change any option to make a new one.</p>
              </>
            ) : (
              <Button size="lg" onClick={create} disabled={busy || loading || outOfFree}>
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                {busy ? "Creating poster…" : "Create poster"}
              </Button>
            )}
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={save} disabled={!isReady}>
                <Download className="mr-1 h-4 w-4" /> Save image
              </Button>
              <Button variant="outline" onClick={copyLink}>
                {copied ? <Check className="mr-1 h-4 w-4" /> : <Copy className="mr-1 h-4 w-4" />} {copied ? "Copied" : "Copy link"}
              </Button>
            </div>
            {outOfFree && !isReady && (
              <Button variant="secondary" asChild>
                <Link href="/dashboard?tab=upgrade">Get unlimited posters with Pro</Link>
              </Button>
            )}
            {message && <p className="text-sm text-red-600">{message}</p>}
            <p className="text-xs text-muted-foreground">
              iPhone: in the share menu, pick WhatsApp or Instagram, or <strong>Save Image</strong> to keep it in Photos. Instagram: add a <strong>Link sticker</strong> and paste your link (tap Copy link first).
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
