"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, ImagePlus, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { BANK_LOGOS, BRUNEI_BANKS, CASH_ON_DELIVERY, accountLabel } from "@/lib/banks";
import { parseDollarsToCents } from "@/lib/format";
import { slugify } from "@/lib/slugify";
import { SETUP_LATER_COOKIE, SETUP_LATER_DAYS } from "@/lib/setup";
import { uploadLogo } from "@/components/dashboard/store-settings-form";
import { uploadNewImages } from "@/components/dashboard/product-manager";

type Store = { id: string; name: string; slug: string; whatsapp: string; logoUrl: string | null };
type Props = { store: Store; hasPayment: boolean; hasService: boolean; productsCount: number };
type Step = "welcome" | "whatsapp" | "payment" | "service" | "product" | "done";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://nodebn.vercel.app";
const STEPS: Step[] = ["whatsapp", "payment", "service", "product"];

function refreshStore(slug: string) {
  return fetch(`/api/revalidate?slug=${encodeURIComponent(slug)}`, { method: "POST" }).catch(() => {});
}

/**
 * Setup guide: walks a seller through what their store needs before it can
 * take an order (WhatsApp number, a way to pay, a first product), one screen
 * at a time. Steps already done are skipped; every step can be skipped.
 */
export function SetupGuide({ store, hasPayment: initialPayment, hasService: initialService, productsCount: initialProducts }: Props) {
  const router = useRouter();
  // Same rule as the dashboard: any saved number counts.
  const [whatsappDone, setWhatsappDone] = useState(Boolean(store.whatsapp.trim()));
  const [paymentDone, setPaymentDone] = useState(initialPayment);
  const [serviceDone, setServiceDone] = useState(initialService);
  const [products, setProducts] = useState(initialProducts);
  const done: Record<string, boolean> = { whatsapp: whatsappDone, payment: paymentDone, service: serviceDone, product: products > 0 };
  const firstOpen = STEPS.find((s) => !done[s]);
  const [step, setStep] = useState<Step>(firstOpen ? "welcome" : "done");

  const goNext = (from: Step) => {
    const next = STEPS.slice(STEPS.indexOf(from) + 1).find((s) => !done[s]);
    setStep(next ?? "done");
    window.scrollTo({ top: 0 });
  };
  const skip = (from: Step) => goNext(from);

  const later = () => {
    document.cookie = `${SETUP_LATER_COOKIE}=${store.id}; path=/; max-age=${SETUP_LATER_DAYS * 86400}; samesite=lax`;
    router.push("/dashboard?tab=settings");
  };
  const leave = () => {
    // With something still missing, don't bounce straight back here.
    if (!whatsappDone || !paymentDone || !serviceDone || products === 0) {
      document.cookie = `${SETUP_LATER_COOKIE}=${store.id}; path=/; max-age=${SETUP_LATER_DAYS * 86400}; samesite=lax`;
    }
    router.push("/dashboard?tab=orders");
    router.refresh();
  };

  const position = STEPS.indexOf(step as Step);

  return (
    <div className="min-h-[100dvh] bg-gradient-to-b from-emerald-50 to-background px-4 py-6 dark:from-emerald-950/30">
      <div className="mx-auto max-w-md">
        <div className="mb-5 flex items-center justify-between">
          <span className="text-sm font-semibold">NodeBN · Store setup</span>
          {step !== "done" && (
            <button className="text-sm text-muted-foreground underline-offset-2 hover:underline" onClick={later}>
              Do this later
            </button>
          )}
        </div>

        {position >= 0 && (
          <div className="mb-5 flex gap-1.5" aria-label={`Step ${position + 1} of ${STEPS.length}`}>
            {STEPS.map((s, i) => (
              <div
                key={s}
                className={`h-1.5 flex-1 rounded-full ${
                  done[s] ? "bg-emerald-500" : i === position ? "bg-emerald-300" : "bg-muted"
                }`}
              />
            ))}
          </div>
        )}

        <div className="rounded-xl border bg-background p-5 shadow-sm">
          {step === "welcome" && (
            <Welcome
              storeName={store.name}
              todo={STEPS.filter((s) => !done[s])}
              onStart={() => setStep(firstOpen ?? "done")}
            />
          )}
          {step === "whatsapp" && (
            <WhatsappStep
              store={store}
              onSaved={() => {
                setWhatsappDone(true);
                goNext("whatsapp");
              }}
              onSkip={() => skip("whatsapp")}
            />
          )}
          {step === "payment" && (
            <PaymentStep
              store={store}
              onSaved={() => {
                setPaymentDone(true);
                goNext("payment");
              }}
              onSkip={() => skip("payment")}
            />
          )}
          {step === "service" && (
            <ServiceStep
              store={store}
              onSaved={() => {
                setServiceDone(true);
                goNext("service");
              }}
              onSkip={() => skip("service")}
            />
          )}
          {step === "product" && (
            <ProductStep
              store={store}
              count={products}
              onSaved={() => setProducts((n) => n + 1)}
              onContinue={() => goNext("product")}
              onSkip={() => skip("product")}
            />
          )}
          {step === "done" && (
            <Done
              store={store}
              missing={STEPS.filter((s) => !done[s])}
              onDashboard={leave}
            />
          )}
        </div>
      </div>
    </div>
  );
}

const LABELS: Record<string, string> = {
  whatsapp: "Your WhatsApp number, where orders arrive",
  payment: "How customers pay you",
  service: "How customers get their order",
  product: "Your first product",
};

function Welcome({ storeName, todo, onStart }: { storeName: string; todo: Step[]; onStart: () => void }) {
  return (
    <div className="space-y-4">
      <div>
        <p className="text-3xl">👋</p>
        <h1 className="mt-2 text-xl font-bold">Let&apos;s get {storeName} ready for orders</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {todo.length} quick step{todo.length === 1 ? "" : "s"}, about {todo.length + 1} minutes. Customers can order as soon as you&apos;re done.
        </p>
      </div>
      <ol className="space-y-2">
        {todo.map((s, i) => (
          <li key={s} className="flex items-center gap-3 text-sm">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-xs font-semibold text-emerald-800 dark:bg-emerald-900 dark:text-emerald-100">
              {i + 1}
            </span>
            {LABELS[s]}
          </li>
        ))}
      </ol>
      <Button className="w-full" size="lg" onClick={onStart}>
        Let&apos;s start
      </Button>
    </div>
  );
}

function StepHeader({ emoji, title, text }: { emoji: string; title: string; text: string }) {
  return (
    <div className="mb-4">
      <p className="text-2xl">{emoji}</p>
      <h2 className="mt-1 text-lg font-bold">{title}</h2>
      <p className="text-sm text-muted-foreground">{text}</p>
    </div>
  );
}

function SkipLink({ onSkip }: { onSkip: () => void }) {
  return (
    <button type="button" className="mt-3 w-full text-center text-sm text-muted-foreground hover:underline" onClick={onSkip}>
      Skip for now
    </button>
  );
}

function WhatsappStep({ store, onSaved, onSkip }: { store: Store; onSaved: () => void; onSkip: () => void }) {
  const [number, setNumber] = useState(store.whatsapp || "+673");
  const [logo, setLogo] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(store.logoUrl);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = number.replace(/[\s-]/g, "");
    if (!/^\+673\d{7}$/.test(clean)) {
      setError("Enter a Brunei WhatsApp number: +673 and 7 digits, e.g. +6738881234.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      let logoUrl = store.logoUrl;
      if (logo) logoUrl = await uploadLogo(logo, store.id);
      const { error: err } = await createBrowserSupabaseClient()
        .from("stores")
        .update({ whatsapp_number: clean, logo_url: logoUrl, updated_at: new Date().toISOString() })
        .eq("id", store.id);
      if (err) throw err;
      await refreshStore(store.slug);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save}>
      <StepHeader emoji="💬" title="Where should orders go?" text="Customers' orders are sent to this WhatsApp number." />
      <Label htmlFor="wa">WhatsApp number</Label>
      <Input id="wa" inputMode="tel" autoComplete="tel" value={number} onChange={(e) => setNumber(e.target.value)} className="mt-1 text-base" />

      <div className="mt-4">
        <Label>Logo <span className="font-normal text-muted-foreground">(optional)</span></Label>
        <label className="mt-1 flex cursor-pointer items-center gap-3 rounded-lg border border-dashed p-3 text-sm text-muted-foreground hover:bg-muted/50">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="h-12 w-12 rounded-md object-cover" />
          ) : (
            <ImagePlus className="h-6 w-6" />
          )}
          <span>{preview ? "Change logo" : "Add your logo"}</span>
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                setLogo(f);
                setPreview(URL.createObjectURL(f));
              }
            }}
          />
        </label>
      </div>

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      <Button type="submit" className="mt-5 w-full" size="lg" disabled={busy}>
        {busy ? "Saving…" : "Save and continue"}
      </Button>
      <SkipLink onSkip={onSkip} />
    </form>
  );
}

function PaymentStep({ store, onSaved, onSkip }: { store: Store; onSaved: () => void; onSkip: () => void }) {
  const [bank, setBank] = useState<string | null>(null);
  const [account, setAccount] = useState("");
  const [holder, setHolder] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isCash = bank === CASH_ON_DELIVERY;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bank) return setError("Choose how customers pay you.");
    if (!isCash && (!account.trim() || !holder.trim())) return setError(`Enter the ${accountLabel(bank).toLowerCase()} and the account name.`);
    setBusy(true);
    setError(null);
    try {
      const { error: err } = await createBrowserSupabaseClient().from("payments").insert({
        store_id: store.id,
        bank_name: bank,
        account_number: isCash ? "" : account.trim(),
        account_holder: isCash ? "" : holder.trim(),
        is_active: true,
      });
      if (err) throw err;
      await refreshStore(store.slug);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save}>
      <StepHeader emoji="💳" title="How do customers pay you?" text="Shown at checkout. You can add more ways later in Payments." />
      <div className="grid grid-cols-2 gap-2">
        {BRUNEI_BANKS.map((b) => (
          <button
            key={b}
            type="button"
            onClick={() => setBank(b)}
            className={`flex items-center gap-2 rounded-lg border p-2 text-left text-xs font-medium ${
              bank === b ? "border-emerald-500 bg-emerald-50 ring-1 ring-emerald-500 dark:bg-emerald-950" : "hover:bg-muted/50"
            }`}
            aria-pressed={bank === b}
          >
            {b === CASH_ON_DELIVERY ? (
              <span className="text-lg">💵</span>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={BANK_LOGOS[b]} alt="" className="h-6 w-6 rounded object-contain" />
            )}
            <span className="min-w-0">{b === "Bank Islam Brunei Darussalam" ? "BIBD" : b === CASH_ON_DELIVERY ? "Cash on delivery" : b}</span>
          </button>
        ))}
      </div>

      {bank && !isCash && (
        <div className="mt-4 space-y-3">
          <div>
            <Label htmlFor="acc">{accountLabel(bank)}</Label>
            <Input id="acc" inputMode="numeric" value={account} onChange={(e) => setAccount(e.target.value)} className="mt-1 text-base" />
          </div>
          <div>
            <Label htmlFor="holder">Account name</Label>
            <Input id="holder" value={holder} onChange={(e) => setHolder(e.target.value)} className="mt-1 text-base" />
          </div>
        </div>
      )}

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      <Button type="submit" className="mt-5 w-full" size="lg" disabled={busy || !bank}>
        {busy ? "Saving…" : "Save and continue"}
      </Button>
      <SkipLink onSkip={onSkip} />
    </form>
  );
}

const SERVICE_CHOICES = [
  { id: "store", name: "Pickup in store", note: "Customers collect at your shop", shopperNote: "Collect from the shop", fee: false, place: false },
  { id: "pickup", name: "Pickup", note: "Customers collect from you", shopperNote: "Collect from the seller", fee: false, place: true },
  { id: "delivery", name: "Delivery", note: "You deliver to the customer", shopperNote: "Delivered to you", fee: true, place: false },
  { id: "online", name: "Online delivery", note: "Sent online, e.g. top-up codes", shopperNote: "Sent to you online", fee: false, place: false },
] as const;

function ServiceStep({ store, onSaved, onSkip }: { store: Store; onSaved: () => void; onSkip: () => void }) {
  // The Free plan allows 2 services; more can be added later in Services.
  const [chosen, setChosen] = useState<string[]>([]);
  const [fee, setFee] = useState("");
  const [place, setPlace] = useState("");
  const [shopInfo, setShopInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = (id: string) =>
    setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length >= 2 ? [c[1], id] : [...c, id]));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chosen.length) return setError("Choose at least one way customers get their order.");
    const feeCents = chosen.includes("delivery") && fee.trim() ? parseDollarsToCents(fee) : 0;
    if (!Number.isFinite(feeCents) || feeCents < 0) return setError("Enter a delivery fee, e.g. 3.00, or leave it empty for free delivery.");
    setBusy(true);
    setError(null);
    try {
      const rows = SERVICE_CHOICES.filter((c) => chosen.includes(c.id)).map((c) => ({
        store_id: store.id,
        name: c.id === "pickup" && place.trim() ? `Pickup @ ${place.trim().replace(/\s+/g, " ").slice(0, 120)}` : c.name,
        // Shoppers see this at checkout, so it is written for them.
        description: c.id === "store" && shopInfo.trim() ? shopInfo.trim().replace(/\s+/g, " ").slice(0, 160) : c.shopperNote,
        fee_cents: c.id === "delivery" ? feeCents : 0,
        is_active: true,
      }));
      const { error: err } = await createBrowserSupabaseClient().from("services").insert(rows);
      if (err) throw err;
      await refreshStore(store.slug);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save}>
      <StepHeader emoji="🚚" title="How do customers get their order?" text="Customers choose one at checkout. Pick up to 2 now; you can add more later in Services." />
      <div className="space-y-2">
        {SERVICE_CHOICES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => toggle(c.id)}
            aria-pressed={chosen.includes(c.id)}
            className={`flex w-full items-center gap-3 rounded-lg border p-3 text-left ${
              chosen.includes(c.id) ? "border-emerald-500 bg-emerald-50 ring-1 ring-emerald-500 dark:bg-emerald-950" : "hover:bg-muted/50"
            }`}
          >
            <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${chosen.includes(c.id) ? "border-emerald-600 bg-emerald-600 text-white" : ""}`}>
              {chosen.includes(c.id) ? <Check className="h-3.5 w-3.5" /> : null}
            </span>
            <span>
              <span className="block text-sm font-semibold">{c.name}</span>
              <span className="block text-xs text-muted-foreground">{c.note}</span>
            </span>
          </button>
        ))}
      </div>

      {chosen.includes("store") && (
        <div className="mt-3">
          <Label htmlFor="shop-info">Shop address &amp; hours <span className="font-normal text-muted-foreground">(optional)</span></Label>
          <Input id="shop-info" value={shopInfo} onChange={(e) => setShopInfo(e.target.value)} className="mt-1 text-base" placeholder="e.g. Unit 12, Kiulap Plaza · 10am–6pm" maxLength={160} />
        </div>
      )}
      {chosen.includes("pickup") && (
        <div className="mt-3">
          <Label htmlFor="pickup-place">Pickup place <span className="font-normal text-muted-foreground">(optional)</span></Label>
          <Input id="pickup-place" value={place} onChange={(e) => setPlace(e.target.value)} className="mt-1 text-base" placeholder="e.g. Kiulap, Gadong" maxLength={120} />
        </div>
      )}
      {chosen.includes("delivery") && (
        <div className="mt-3">
          <Label htmlFor="delivery-fee">Delivery fee (BND) <span className="font-normal text-muted-foreground">(empty = free)</span></Label>
          <Input id="delivery-fee" inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} className="mt-1 text-base" placeholder="3.00" />
        </div>
      )}

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      <Button type="submit" className="mt-5 w-full" size="lg" disabled={busy || !chosen.length}>
        {busy ? "Saving…" : "Save and continue"}
      </Button>
      <SkipLink onSkip={onSkip} />
    </form>
  );
}

function ProductStep({
  store,
  count,
  onSaved,
  onContinue,
  onSkip,
}: {
  store: Store;
  count: number;
  onSaved: () => void;
  onContinue: () => void;
  onSkip: () => void;
}) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<string[]>([]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceCents = parseDollarsToCents(price);
    if (!name.trim()) return setError("Give your product a name.");
    if (!Number.isFinite(priceCents) || priceCents < 0) return setError("Enter a price, e.g. 12.50.");
    setBusy(true);
    setError(null);
    const supabase = createBrowserSupabaseClient();
    try {
      // Product links must be unique in a store: add -2, -3… if the name repeats.
      const base = slugify(name) || "product";
      let id: string | null = null;
      for (let n = 1; n <= 20 && !id; n++) {
        const { data, error: err } = await supabase
          .from("products")
          .insert({
            store_id: store.id,
            name: name.trim(),
            slug: n === 1 ? base : `${base}-${n}`,
            price_cents: priceCents,
            currency: "BND",
            sort_order: count + added.length + 1,
            is_active: true,
          })
          .select("id")
          .single();
        if (err && err.code !== "23505") throw err;
        if (data) id = data.id as string;
      }
      if (!id) throw new Error("Could not save this product. Try a different name.");
      if (photo) await uploadNewImages(supabase, store.id, store.slug, id, [photo], 0);
      await refreshStore(store.slug);
      setAdded((a) => [...a, name.trim()]);
      onSaved();
      setName("");
      setPrice("");
      setPhoto(null);
      setPreview(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save}>
      <StepHeader
        emoji="🛍️"
        title={added.length ? "Add another product?" : "Add your first product"}
        text="Just a photo, name and price for now. Add options, stock and categories later in Products."
      />
      {added.length > 0 && (
        <ul className="mb-4 space-y-1 rounded-lg bg-emerald-50 p-3 text-sm dark:bg-emerald-950/40">
          {added.map((n, i) => (
            <li key={i} className="flex items-center gap-2">
              <Check className="h-4 w-4 text-emerald-600" /> {n} added
            </li>
          ))}
        </ul>
      )}

      <label className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed p-4 text-sm text-muted-foreground hover:bg-muted/50">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" className="h-32 w-32 rounded-md object-cover" />
        ) : (
          <>
            <ImagePlus className="h-7 w-7" />
            <span>Add a photo</span>
          </>
        )}
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) {
              setPhoto(f);
              setPreview(URL.createObjectURL(f));
            }
          }}
        />
      </label>
      <div className="mt-3 space-y-3">
        <div>
          <Label htmlFor="pname">Product name</Label>
          <Input id="pname" value={name} onChange={(e) => setName(e.target.value)} className="mt-1 text-base" placeholder="e.g. Kuih Lapis (1 box)" />
        </div>
        <div>
          <Label htmlFor="pprice">Price (BND)</Label>
          <Input id="pprice" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className="mt-1 text-base" placeholder="12.50" />
        </div>
      </div>

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      <Button type="submit" className="mt-5 w-full" size="lg" disabled={busy} variant={added.length ? "outline" : "default"}>
        {busy ? "Saving…" : added.length ? "Add this product" : "Save product"}
      </Button>
      {added.length > 0 || count > 0 ? (
        <Button type="button" className="mt-2 w-full" size="lg" onClick={onContinue}>
          Continue
        </Button>
      ) : (
        <SkipLink onSkip={onSkip} />
      )}
    </form>
  );
}

function Done({
  store,
  missing,
  onDashboard,
}: {
  store: Store;
  missing: Step[];
  onDashboard: () => void;
}) {
  const url = `${APP_URL}/${store.slug}`;
  const [copied, setCopied] = useState(false);
  const shareText = useMemo(() => `Order from ${store.name} on WhatsApp: ${url}`, [store.name, url]);
  const markShared = () => localStorage.setItem(`nodebn:shared:${store.id}`, "1");
  const ready = missing.length === 0;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt("Copy your store link:", url);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    markShared();
  };
  const share = async () => {
    if (!navigator.share) return copy();
    try {
      await navigator.share({ title: store.name, text: `Order from ${store.name} on WhatsApp`, url });
      markShared();
    } catch {
      // Share sheet closed.
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <p className="text-3xl">{ready ? "🎉" : "👍"}</p>
        <h2 className="mt-1 text-xl font-bold">{ready ? "Your store is ready for orders!" : "Good progress!"}</h2>
        <p className="text-sm text-muted-foreground">
          {ready
            ? "Share your link so customers can find you. Orders arrive on your WhatsApp and in the Orders tab."
            : `Still to do: ${missing.map((m) => LABELS[m].split(",")[0].toLowerCase()).join(", ")}. You'll find it in the checklist on your dashboard.`}
        </p>
      </div>

      <div className="rounded-lg border bg-muted/40 p-3">
        <p className="text-xs text-muted-foreground">Your store link</p>
        <p className="break-all font-medium">{url}</p>
      </div>

      {ready && (
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={share}>
            <Share2 className="mr-1 h-4 w-4" /> Share
          </Button>
          <Button variant="outline" onClick={copy}>
            {copied ? <Check className="mr-1 h-4 w-4" /> : <Copy className="mr-1 h-4 w-4" />}
            {copied ? "Copied" : "Copy link"}
          </Button>
          <Button variant="outline" className="col-span-2" asChild>
            <a href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer" onClick={markShared}>
              Send on WhatsApp
            </a>
          </Button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" asChild>
          <a href={`/${store.slug}`} target="_blank" rel="noopener noreferrer">View my store</a>
        </Button>
        <Button variant={ready ? "secondary" : "default"} onClick={onDashboard}>
          Go to dashboard
        </Button>
      </div>
    </div>
  );
}
