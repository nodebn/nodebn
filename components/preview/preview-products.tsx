"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Minus, Package, Plus, ShoppingBag, X } from "lucide-react";

import { formatMoney } from "@/lib/format";
import { BANK_LOGOS } from "@/lib/banks";
import { BankIcon, CashIcon, DeliveryIcon } from "@/components/storefront/delivery-icon";

export type PreviewItem = { id: string; name: string; price_cents: number; description: string | null; image_url: string | null };
export type PreviewDeliveryOption = { kind: string; name: string; description: string; fee_cents: number };

const BANK_NAME: Record<string, string> = {
  "Bank Islam Brunei Darussalam": "BIBD",
  "BIBD VCARD": "BIBD VCard",
  "Baiduri Bank": "Baiduri Bank",
  TAIB: "TAIB",
  "Standard Chartered Brunei": "Standard Chartered",
  "Cash Upon Delivery": "Cash on delivery",
};

/**
 * A preview store's products, cart and checkout, so the seller can see how
 * customers would order. Nothing is ever sent: the last step leads to
 * "Keep this store". The cart is kept only on this phone.
 */
export function PreviewProducts({
  groups,
  storeName,
  code,
  delivery,
  banks,
}: {
  groups: { name: string; anchor: string; items: PreviewItem[] }[];
  storeName: string;
  code: string;
  delivery: PreviewDeliveryOption[];
  banks: string[];
}) {
  const all = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const [open, setOpen] = useState<PreviewItem | null>(null);
  const [qty, setQty] = useState(1);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [checkout, setCheckout] = useState(false);
  const [chosenDelivery, setChosenDelivery] = useState(0);
  const [chosenBank, setChosenBank] = useState(0);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const storageKey = `preview-cart:${code}`;

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
      if (saved && typeof saved === "object") setCart(saved);
    } catch {
      /* ignore */
    }
  }, [storageKey]);
  const saveCart = (next: Record<string, number>) => {
    setCart(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };
  const add = (id: string, n = 1) => saveCart({ ...cart, [id]: Math.min(99, (cart[id] ?? 0) + n) });
  const change = (id: string, n: number) => {
    const next = { ...cart };
    const v = (next[id] ?? 0) + n;
    if (v <= 0) delete next[id];
    else next[id] = Math.min(99, v);
    saveCart(next);
  };

  const lines = all.filter((p) => cart[p.id]).map((p) => ({ ...p, qty: cart[p.id] }));
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const subtotal = lines.reduce((s, l) => s + l.qty * l.price_cents, 0);
  const fee = delivery[chosenDelivery]?.fee_cents ?? 0;

  const sheetOpen = Boolean(open) || checkout;
  useEffect(() => {
    if (!sheetOpen) return;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(null);
      setCheckout(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      html.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [sheetOpen]);
  useEffect(() => {
    if (checkout && count === 0) setCheckout(false);
  }, [checkout, count]);

  const many = groups.length > 1;
  const close = () => {
    setOpen(null);
    setCheckout(false);
  };

  return (
    <>
      {many ? (
        <nav aria-label="Categories" className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {groups.map((g) => (
            <a key={g.anchor} href={`#${g.anchor}`} className="shrink-0 rounded-full border bg-white px-3.5 py-1.5 text-sm font-medium text-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
              {g.name}
            </a>
          ))}
        </nav>
      ) : null}
      {groups.map((g) => (
        <section key={g.anchor} id={g.anchor} className="mb-6 scroll-mt-16">
          {many ? <h3 className="mb-2 text-base font-bold">{g.name}</h3> : null}
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {g.items.map((p) => (
              <li key={p.id} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(p);
                    setQty(1);
                  }}
                  className="block w-full overflow-hidden rounded-2xl bg-white text-left shadow-sm ring-1 ring-black/5 transition active:scale-[0.98] dark:bg-zinc-900"
                >
                  <div className="relative aspect-square bg-zinc-100 dark:bg-zinc-800">
                    {p.image_url ? (
                      <Image src={p.image_url} alt={p.name} fill sizes="(max-width: 640px) 50vw, 25vw" className="object-cover" />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        <Package className="size-10 text-zinc-300" aria-hidden />
                      </div>
                    )}
                  </div>
                  <div className="p-3">
                    <p className="line-clamp-2 text-sm font-semibold leading-snug">{p.name}</p>
                    <p className="mt-1 text-sm tabular-nums text-zinc-600 dark:text-zinc-300">{formatMoney(p.price_cents, "BND")}</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => add(p.id)}
                  aria-label={`Add ${p.name} to cart`}
                  className="absolute right-2 top-[calc(100%-5.6rem)] flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-zinc-900 text-white shadow-md transition active:scale-90"
                >
                  {cart[p.id] ? <span className="text-sm font-bold tabular-nums">{cart[p.id]}</span> : <Plus className="size-5" aria-hidden />}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {/* Cart bar (above the "Keep this store" bar) */}
      {count > 0 && !sheetOpen ? (
        <button
          type="button"
          onClick={() => setCheckout(true)}
          className="fixed inset-x-3 bottom-[calc(96px+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-lg items-center justify-between rounded-2xl bg-white px-4 py-3 text-left shadow-2xl ring-1 ring-black/10"
        >
          <span className="flex items-center gap-2 font-semibold">
            <ShoppingBag className="size-5" aria-hidden /> {count} item{count === 1 ? "" : "s"}
          </span>
          <span className="font-bold tabular-nums">View cart · {formatMoney(subtotal, "BND")}</span>
        </button>
      ) : null}

      {sheetOpen ? (
        <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center" role="presentation">
          <div className="absolute inset-0 bg-black/45 animate-in fade-in duration-200" onClick={close} aria-hidden />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={checkout ? "Checkout" : open?.name}
            className="relative max-h-[92dvh] w-full overflow-y-auto rounded-t-[28px] bg-white p-4 shadow-2xl animate-in slide-in-from-bottom-8 fade-in dark:bg-zinc-950 sm:max-w-lg sm:rounded-[28px]"
          >
            <button type="button" onClick={close} aria-label="Close" className="absolute right-3 top-3 z-10 flex size-9 items-center justify-center rounded-full bg-white/90 text-zinc-700 shadow-md dark:bg-zinc-800/90 dark:text-zinc-100">
              <X className="size-[18px]" />
            </button>

            {open && !checkout ? (
              <>
                <div className="relative aspect-[4/3] max-h-[40vh] w-full overflow-hidden rounded-3xl bg-zinc-100 dark:bg-zinc-800">
                  {open.image_url ? (
                    <Image src={open.image_url} alt={open.name} fill sizes="(max-width: 640px) 100vw, 512px" className="object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center">
                      <Package className="size-12 text-zinc-300" aria-hidden />
                    </div>
                  )}
                </div>
                <h2 className="mt-4 text-[22px] font-bold leading-tight tracking-tight">{open.name}</h2>
                <p className="mt-1 text-[15px] font-semibold tabular-nums text-zinc-700 dark:text-zinc-200">{formatMoney(open.price_cents, "BND")}</p>
                {open.description ? <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">{open.description}</p> : null}
                <div className="mt-5 flex items-center gap-3">
                  <div className="flex items-center rounded-2xl border">
                    <button type="button" aria-label="Less" onClick={() => setQty((q) => Math.max(1, q - 1))} className="flex size-12 items-center justify-center">
                      <Minus className="size-4" />
                    </button>
                    <span className="w-8 text-center font-bold tabular-nums" aria-live="polite">{qty}</span>
                    <button type="button" aria-label="More" onClick={() => setQty((q) => Math.min(99, q + 1))} className="flex size-12 items-center justify-center">
                      <Plus className="size-4" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      add(open.id, qty);
                      setOpen(null);
                    }}
                    className="h-12 flex-1 rounded-2xl bg-zinc-900 text-[15px] font-bold text-white dark:bg-white dark:text-zinc-900"
                  >
                    Add to cart · {formatMoney(open.price_cents * qty, "BND")}
                  </button>
                </div>
              </>
            ) : null}

            {checkout ? (
              <div className="space-y-4 pt-1">
                <h2 className="text-xl font-bold">Checkout</h2>

                <section className="rounded-2xl border p-3">
                  <h3 className="mb-2 font-semibold">Your order</h3>
                  <ul className="space-y-2">
                    {lines.map((l) => (
                      <li key={l.id} className="flex items-center gap-3">
                        <span className="min-w-0 flex-1 text-sm">
                          <span className="block truncate font-medium">{l.name}</span>
                          <span className="text-zinc-500 tabular-nums">{formatMoney(l.price_cents * l.qty, "BND")}</span>
                        </span>
                        <span className="flex items-center rounded-xl border">
                          <button type="button" aria-label={`Less ${l.name}`} onClick={() => change(l.id, -1)} className="flex size-9 items-center justify-center">
                            <Minus className="size-3.5" />
                          </button>
                          <span className="w-6 text-center text-sm font-bold tabular-nums">{l.qty}</span>
                          <button type="button" aria-label={`More ${l.name}`} onClick={() => change(l.id, 1)} className="flex size-9 items-center justify-center">
                            <Plus className="size-3.5" />
                          </button>
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>

                <section className="rounded-2xl border p-3">
                  <h3 className="mb-2 font-semibold">Delivery option</h3>
                  {delivery.length ? (
                    <div className="space-y-2" role="radiogroup" aria-label="Delivery option">
                      {delivery.map((d, i) => (
                        <button
                          key={i}
                          type="button"
                          role="radio"
                          aria-checked={chosenDelivery === i}
                          onClick={() => setChosenDelivery(i)}
                          className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left ${chosenDelivery === i ? "border-zinc-900 bg-zinc-50 ring-1 ring-zinc-900 dark:bg-zinc-900" : ""}`}
                        >
                          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-zinc-100 dark:bg-zinc-800">
                            <DeliveryIcon name={d.name} className="size-5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-semibold leading-snug">{d.name}</span>
                            <span className="block text-sm text-zinc-500">
                              {d.fee_cents ? formatMoney(d.fee_cents, "BND") : "Free"}
                              {d.description ? ` · ${d.description}` : ""}
                            </span>
                          </span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-zinc-500">The store&apos;s delivery and pickup options will show here.</p>
                  )}
                </section>

                <section className="rounded-2xl border p-3">
                  <h3 className="mb-2 font-semibold">Your details</h3>
                  <label htmlFor="pv-name" className="text-sm font-medium">Name</label>
                  <input id="pv-name" className="mt-1 h-11 w-full rounded-xl border px-3 text-base" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="off" />
                  <label htmlFor="pv-phone" className="mt-3 block text-sm font-medium">WhatsApp number</label>
                  <div className="mt-1 flex h-11 overflow-hidden rounded-xl border">
                    <span className="flex items-center border-r px-3 text-zinc-500">+673</span>
                    <input id="pv-phone" inputMode="numeric" className="min-w-0 flex-1 px-3 text-base outline-none" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 7))} placeholder="8123456" autoComplete="off" />
                  </div>
                </section>

                <section className="rounded-2xl border p-3">
                  <h3 className="mb-2 font-semibold">Payment</h3>
                  {banks.length ? (
                    <div className="space-y-2" role="radiogroup" aria-label="Payment">
                      {banks.map((b, i) => {
                        const cash = /cash/i.test(b);
                        const logo = BANK_LOGOS[b];
                        return (
                          <button
                            key={b}
                            type="button"
                            role="radio"
                            aria-checked={chosenBank === i}
                            onClick={() => setChosenBank(i)}
                            className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left ${chosenBank === i ? "border-zinc-900 bg-zinc-50 ring-1 ring-zinc-900 dark:bg-zinc-900" : ""}`}
                          >
                            <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white ring-1 ring-black/5">
                              {logo && !cash ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={logo} alt="" className="size-8 object-contain" />
                              ) : cash ? (
                                <CashIcon className="size-5 text-zinc-600" />
                              ) : (
                                <BankIcon className="size-5 text-zinc-600" />
                              )}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block font-semibold">{BANK_NAME[b] ?? b}</span>
                              <span className="block text-sm text-zinc-500">
                                {cash ? "Pay when you receive your order" : b === "BIBD VCARD" ? "The store's phone number will show here" : "The store's account number will show here"}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-zinc-500">The store&apos;s banks will show here.</p>
                  )}
                </section>

                <section className="space-y-1 rounded-2xl bg-zinc-50 p-3 text-sm dark:bg-zinc-900">
                  <p className="flex justify-between"><span>Items</span><span className="tabular-nums">{formatMoney(subtotal, "BND")}</span></p>
                  {delivery.length ? <p className="flex justify-between"><span>Delivery</span><span className="tabular-nums">{fee ? formatMoney(fee, "BND") : "Free"}</span></p> : null}
                  <p className="flex justify-between pt-1 text-base font-bold"><span>Total</span><span className="tabular-nums">{formatMoney(subtotal + fee, "BND")}</span></p>
                </section>

                <div className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                  This is a preview, so no order is sent. Once {storeName} keeps this store, customers order here and the order goes to their WhatsApp.
                </div>
                <Link href={`/preview/${code}/keep`} className="flex h-12 w-full items-center justify-center rounded-2xl bg-[#25D366] text-[15px] font-extrabold text-[#04140a]">
                  Orders open when you keep this store →
                </Link>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
