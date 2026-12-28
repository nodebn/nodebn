"use client";

import { showsBranding } from "@/lib/plans";
import { EMPTY_SETTINGS, bruneiToday, dateLabel, openDates, slotLabel, timeSlots, type FulfilmentSettings } from "@/lib/fulfilment";
import { OrderPlacedDialog } from "@/components/storefront/order-placed-dialog";
import { saveLastOrder } from "@/lib/last-order";
import { memo, useEffect, useMemo, useState } from "react";
import Image from 'next/image';
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { CreditCard, Minus, Plus, Trash2, Tag, X } from "lucide-react";

// Simplified checkout - no mobile-specific debugging needed

import { useCart, type CartLine } from "@/hooks/useCart";
import { formatMoney } from "@/lib/format";
import { getPublicSupabase } from "@/lib/supabase/public";
import { type CustomerDetails } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { cn } from "@/lib/utils";
import { toast } from "@/components/storefront/toast";
import { CashIcon, DeliveryIcon } from "@/components/storefront/delivery-icon";
import { POCKET_PAYMENT_ID, POCKET_PAY_LABEL } from "@/lib/pocket-constants";

const BANK_LOGOS: Record<string, string> = {
  'Baiduri Bank': '/images/banks/baiduri.svg',
  'Bank Islam Brunei Darussalam': '/images/banks/bibd.jpg',
  'Standard Chartered Brunei': '/images/banks/scb.png',
  'TAIB': '/images/banks/taib.png',
  'BIBD VCARD': '/images/banks/bibd-vcard.jpg',
  'Cash Upon Delivery': '/images/banks/cod.png',
};

const RETIRED_PAYMENT_METHODS = ['Pocket', 'Visa/Mastercard'];

function digitsOnly(whatsappNumber: string) {
  return whatsappNumber.replace(/\D/g, "");
}

/**
 * Builds a WhatsApp-ready order message (plain text).
 */
export function formatWhatsAppOrderMessage(
  storeName: string,
  cartItems: CartLine[],
  customer: CustomerDetails,
  totalCents: number,
  currency: string,
  paymentMethod?: string,
  paymentDetails?: { bank_name: string; account_number: string; account_holder: string },
  showBranding = true,
): string {
  const lines: string[] = [
    "*NEW ORDER*",
    `*Store:* ${storeName}`,
    "",
    "*Customer:*",
    `  • *Name:* ${customer.name.trim()}`,
    `  • *Delivery:* ${customer.address.trim()}`,
    customer.notes.trim() && customer.notes.trim() !== `Delivery: ${customer.address.trim()}` && customer.notes.trim() !== `Service: ${customer.address.trim()}` ? `  • *Notes:* ${customer.notes.trim()}` : "",
    customer.fulfilmentDate && customer.fulfilmentTime ? `  • *Fulfilment:* ${dateLabel(customer.fulfilmentDate)} at ${slotLabel(customer.fulfilmentTime)}` : "",
    "",
    "*Items:*",
  ];

  cartItems.forEach((item, index) => {
    const lineTotal = item.price_cents * item.quantity;
    const variantText = item.variant_name ? ` (${item.variant_name})` : '';
    lines.push(
      `  ${index + 1}. ${item.name}${variantText} x${item.quantity} - ${formatMoney(lineTotal, item.currency)}`,
    );
  });

  lines.push("", `*Total:* ${formatMoney(totalCents, currency)}`, "");

  if (paymentMethod) {
    lines.push("", `*Payment:* ${paymentMethod}`);
    if (paymentMethod === 'Cash Upon Delivery') {
      lines.push("Pay cash upon delivery. Discuss delivery fee in this chat.");
    } else if (paymentDetails) {
      lines.push("After transferring payment, please reply with the receipt screenshot in this chat.");
      lines.push(`*Account:* ${paymentDetails.account_number}`);
      lines.push(`*Holder:* ${paymentDetails.account_holder}`);
    }
  }

  // Paid plans don't show NodeBN branding.
  if (showBranding) lines.push("", `*Powered by NodeBN*`);

  return lines.filter(Boolean).join("\n");
}

/**
 * Encodes the order, opens WhatsApp (same tab) via wa.me, and navigates away.
 */
/** https://wa.me link with the order message; opens the WhatsApp app on phones. */
export function buildWhatsAppUrl(
  sellerNumber: string,
  cartItems: CartLine[],
  customer: CustomerDetails,
  storeName: string,
  totalCents: number,
  currency: string,
  paymentMethod?: string,
  paymentDetails?: { bank_name: string; account_number: string; account_holder: string },
  showBranding = true,
): string | null {
  const phone = digitsOnly(sellerNumber);
  if (!phone) return null;
  const body = formatWhatsAppOrderMessage(storeName, cartItems, customer, totalCents, currency, paymentMethod, paymentDetails, showBranding);
  return `https://wa.me/${phone}?text=${encodeURIComponent(body)}`;
}

export function generateWhatsAppLink(
  sellerNumber: string,
  cartItems: CartLine[],
  customer: CustomerDetails,
  storeName: string,
  totalCents: number,
  currency: string,
  paymentMethod?: string,
  paymentDetails?: { bank_name: string; account_number: string; account_holder: string },
): void {
  const body = formatWhatsAppOrderMessage(
    storeName,
    cartItems,
    customer,
    totalCents,
    currency,
    paymentMethod,
    paymentDetails,
  );
  const phone = digitsOnly(sellerNumber);
  if (!phone) {
    console.error("[checkout] Invalid WhatsApp number");
    return;
  }
  const encoded = encodeURIComponent(body);

  // Use WhatsApp Web API URL - works in browsers and mobile
  const whatsappUrl = `https://wa.me/${phone}?text=${encoded}`;

  console.log("[checkout] Opening WhatsApp URL:", whatsappUrl);

  // Detect if we're on mobile
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

  // For mobile, use WhatsApp app URL scheme for better compatibility
  const mobileWhatsAppUrl = `whatsapp://send?phone=${phone}&text=${encoded}`;
  const webWhatsAppUrl = whatsappUrl;

  if (isMobile) {
    // On mobile, try WhatsApp app first, fallback to web
    console.log("[checkout] Mobile device detected, trying WhatsApp app");
    setTimeout(() => {
      const appWindow = window.open(mobileWhatsAppUrl, '_blank');
      if (!appWindow) {
        // If popup blocked, use location.href
        window.location.href = mobileWhatsAppUrl;
      }
      // Fallback to web after 2 seconds if app doesn't open
      setTimeout(() => {
        if (document.hasFocus()) { // If still on page, app didn't open
          window.location.href = webWhatsAppUrl;
        }
      }, 2000);
    }, 100);
  } else {
    // On desktop, use web WhatsApp
    try {
      const popup = window.open(webWhatsAppUrl, '_blank', 'noopener,noreferrer');
      if (!popup) {
        // Popup blocked, fallback to same tab
        console.warn("[checkout] Popup blocked, using same tab");
        window.location.href = webWhatsAppUrl;
      }
    } catch (error) {
      // Fallback for any errors
      console.warn("[checkout] Popup failed, using same tab:", error);
      window.location.href = webWhatsAppUrl;
    }
  }
}

type CheckoutProps = {
  storeId: string;
  storeName: string;
  ownerId: string;
  sellerWhatsappNumber: string | null;
  subscription: { plan: string; status: string };
  initialCounts: { products: number; services: number; promos: number; categories: number; payments: number };
  /** Online payment (Pocket Pay) switched on for this store by NodeBN. */
  onlinePayment?: boolean;
  /** The seller's order dates and times for scheduled products. */
  fulfilment?: FulfilmentSettings;
};

type Service = {
  id: string;
  name: string;
  description: string;
  fee_cents: number;
};

type Promo = {
  code: string;
  discount_type: "fixed" | "percentage";
  value: number;
};

type PaymentMethod = {
  id: string;
  bank_name: string;
  account_number: string;
  account_holder: string;
};

const SHOPPER_KEY = "nodebn:shopper";

export type PlacedOrder = {
  orderId: string;
  whatsappUrl: string;
  totalCents: number;
  currency: string;
  deliveryName: string | null;
  payment: { bankName: string; accountNumber: string; accountHolder: string } | null;
};

type ProductStockData = {
  stock_quantity: number | null;
  product_variants: { id: string; stock_quantity: number | null }[];
};

function Box({ id, title, error, action, children }: { id?: string; title: string; error?: string | false; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section
      id={id}
      className={cn(
        "scroll-mt-20 rounded-[20px] bg-white p-4 ring-1 ring-black/[0.06] dark:bg-zinc-900 dark:ring-white/10",
        error && "ring-2 ring-red-500",
      )}
    >
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-[15px] font-semibold">{title}</h3>
        {action}
      </div>
      {children}
      {error ? <p className="mt-2 text-[13px] font-medium text-red-600">{error}</p> : null}
    </section>
  );
}

function ChoiceRow({ on, onClick, children, role = "radio" }: { on: boolean; onClick: () => void; children: React.ReactNode; role?: string }) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={on}
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition active:scale-[0.99]",
        on
          ? "border-[var(--accent)] bg-[var(--accent-soft)] shadow-[inset_0_0_0_1px_var(--accent)] dark:bg-zinc-800"
          : "border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-700 dark:bg-zinc-900",
      )}
    >
      {children}
      <span
        aria-hidden
        className={cn(
          "ml-auto size-5 shrink-0 rounded-full border-2 transition-all",
          on ? "border-[6px] border-[var(--accent)]" : "border-zinc-300 dark:border-zinc-600",
        )}
      />
    </button>
  );
}

const CustomerCard = memo(function CustomerCard({
  name,
  setName,
  whatsappCountry,
  whatsappNumberInput,
  setWhatsappNumberInput,
  validationErrors,
  remembered,
}: {
  name: string;
  setName: (value: string) => void;
  whatsappCountry: string;
  setWhatsappCountry: (value: string) => void;
  whatsappNumberInput: string;
  setWhatsappNumberInput: (value: string) => void;
  validationErrors: string[];
  remembered: boolean;
}) {
  const nameErr = validationErrors.includes("name");
  const phoneErr = validationErrors.includes("whatsapp");
  return (
    <Box id="checkout-details" title="Your details" error={nameErr ? "Please enter your name." : phoneErr ? "Please enter a 7-digit Brunei number." : false}>
      <div className="space-y-2.5">
        <div>
          <Label htmlFor="customer-name" className="sr-only">Name</Label>
          <Input
            id="customer-name"
            name="name"
            autoComplete="name"
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={cn("h-12 rounded-xl border-zinc-200 text-base dark:border-zinc-700", nameErr && "border-red-500")}
            inputMode="text"
            autoCapitalize="words"
            autoCorrect="off"
          />
        </div>
        <div className={cn("flex h-12 items-center overflow-hidden rounded-xl border border-zinc-200 bg-white focus-within:ring-2 focus-within:ring-ring dark:border-zinc-700 dark:bg-zinc-950", phoneErr && "border-red-500")}>
          <span className="flex h-full items-center gap-1.5 border-r border-zinc-200 px-3 text-[15px] text-zinc-600 dark:border-zinc-700 dark:text-zinc-300" aria-hidden>
            🇧🇳 {whatsappCountry}
          </span>
          <Label htmlFor="customer-whatsapp" className="sr-only">WhatsApp number</Label>
          <input
            id="customer-whatsapp"
            name="whatsapp"
            placeholder="WhatsApp number"
            value={whatsappNumberInput}
            onChange={(e) => setWhatsappNumberInput(e.target.value)}
            className="h-full min-w-0 flex-1 bg-transparent px-3 text-base outline-none"
            inputMode="tel"
            autoComplete="tel-national"
            type="tel"
            maxLength={12}
          />
        </div>
        <p className="text-xs text-zinc-500">
          {remembered ? "✓ Saved on this phone from your last order" : "The store replies to this number on WhatsApp. Saved on this phone for next time."}
        </p>
      </div>
    </Box>
  );
});

const ItemsCard = memo(function ItemsCard({
  cartForThisStore,
  setQuantity,
  validationErrors,
  productStocks,
}: {
  cartForThisStore: CartLine[];
  setQuantity: (productId: string, quantity: number, variantId?: string | null) => void;
  validationErrors: string[];
  productStocks: Record<string, ProductStockData>;
}) {
  const stockOf = (line: CartLine) => {
    const prod = productStocks[line.productId];
    if (!prod) return undefined; // not loaded yet
    if (!line.variant_id) return prod.stock_quantity;
    const v = prod.product_variants.find((x) => x.id === line.variant_id);
    return v ? v.stock_quantity : 0; // null = unlimited; a removed option has none left
  };
  const count = cartForThisStore.reduce((n, l) => n + l.quantity, 0);
  return (
    <Box id="checkout-items" title={`Your order${count ? ` · ${count} item${count === 1 ? "" : "s"}` : ""}`} error={validationErrors.includes("items") && "Add something to your cart first."}>
      <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
        {cartForThisStore.map((line) => {
          const stock = stockOf(line);
          const atMax = stock === undefined || (stock !== null && line.quantity >= stock);
          return (
            <li key={line.productId + (line.variant_id || '')} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
              <div className="relative size-12 shrink-0 overflow-hidden rounded-xl bg-zinc-100 dark:bg-zinc-800">
                {line.imageUrl ? <Image src={line.imageUrl} alt="" fill sizes="48px" className="object-cover" /> : null}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{line.name}</p>
                <p className="truncate text-xs text-zinc-500">
                  {line.variant_name ? `${line.variant_name} · ` : ""}{formatMoney(line.price_cents, line.currency)}
                  {stock !== undefined && stock !== null && stock <= 3 ? <span className="font-semibold text-orange-600"> · {stock} left</span> : null}
                </p>
              </div>
              <div className="flex shrink-0 items-center rounded-full border border-zinc-200 dark:border-zinc-700">
                <button
                  type="button"
                  aria-label={line.quantity === 1 ? `Remove ${line.name}` : `Fewer ${line.name}`}
                  onClick={() => setQuantity(line.productId, line.quantity - 1, line.variant_id)}
                  className="flex size-8 items-center justify-center rounded-full text-zinc-700 active:scale-90 dark:text-zinc-200"
                >
                  {line.quantity === 1 ? <Trash2 className="size-3.5" /> : <Minus className="size-3.5" />}
                </button>
                <span className="min-w-[2ch] text-center text-sm font-semibold tabular-nums">{line.quantity}</span>
                <button
                  type="button"
                  aria-label={`More ${line.name}`}
                  disabled={atMax}
                  onClick={() => setQuantity(line.productId, line.quantity + 1, line.variant_id)}
                  className="flex size-8 items-center justify-center rounded-full text-zinc-700 active:scale-90 disabled:opacity-30 dark:text-zinc-200"
                >
                  <Plus className="size-3.5" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </Box>
  );
});

const ServiceCard = memo(function ServiceCard({
  services,
  loaded,
  selectedService,
  setSelectedService,
  validationErrors,
  currency = "BND",
}: {
  /** Services have been fetched (so an empty list means the store has none). */
  loaded: boolean;
  services: Service[];
  selectedService: string;
  setSelectedService: (value: string) => void;
  validationErrors: string[];
  currency?: string;
}) {
  return (
    <Box id="checkout-service" title="Delivery option" error={validationErrors.includes("service") && "Choose how you'll get your order."}>
      {loaded && services.length === 0 ? (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          This store hasn&apos;t set up delivery or pickup yet, so orders can&apos;t be placed here. Please message the store on WhatsApp to order.
        </p>
      ) : services.length === 0 ? (
        <div className="space-y-2"><Skeleton className="h-14 w-full rounded-2xl" /><Skeleton className="h-14 w-full rounded-2xl" /></div>
      ) : (
        <div role="radiogroup" aria-label="Delivery option" className="space-y-2">
          {services.map((service) => (
            <ChoiceRow key={service.id} on={selectedService === service.id} onClick={() => setSelectedService(service.id)}>
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"><DeliveryIcon name={service.name} className="size-[18px]" /></span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{service.name}</span>
                <span className="block text-xs text-zinc-500">
                  {service.fee_cents > 0 ? formatMoney(service.fee_cents, currency) : "Free"}
                  {service.description ? ` · ${service.description}` : ""}
                </span>
              </span>
            </ChoiceRow>
          ))}
        </div>
      )}
    </Box>
  );
});

const PaymentCard = memo(function PaymentCard({
  payments,
  selectedPayment,
  setSelectedPayment,
  validationErrors,
}: {
  payments: PaymentMethod[];
  selectedPayment: string;
  setSelectedPayment: (value: string) => void;
  validationErrors: string[];
}) {
  const chosen = payments.find((p) => p.id === selectedPayment);
  return (
    <Box id="checkout-payment" title="Pay by" error={validationErrors.includes("payment") && "Choose how you'll pay."}>
      {payments.length === 0 ? (
        <div className="space-y-2"><Skeleton className="h-14 w-full rounded-2xl" /></div>
      ) : (
        <div role="radiogroup" aria-label="Payment method" className="space-y-2">
          {payments.map((payment) => {
            const cod = payment.bank_name === "Cash Upon Delivery";
            if (payment.id === POCKET_PAYMENT_ID) {
              return (
                <ChoiceRow key={payment.id} on={selectedPayment === payment.id} onClick={() => setSelectedPayment(payment.id)}>
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300"><CreditCard className="size-[18px]" aria-hidden /></span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">Pay online</span>
                    <span className="block truncate text-xs text-zinc-500">Card or Pocket QR · {POCKET_PAY_LABEL}</span>
                  </span>
                </ChoiceRow>
              );
            }
            return (
              <ChoiceRow key={payment.id} on={selectedPayment === payment.id} onClick={() => setSelectedPayment(payment.id)}>
                {cod ? (
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"><CashIcon className="size-[18px]" /></span>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={BANK_LOGOS[payment.bank_name]}
                    alt=""
                    className="size-9 shrink-0 rounded-xl bg-white object-contain ring-1 ring-black/5"
                    onError={(e) => { e.currentTarget.style.visibility = "hidden"; }}
                  />
                )}
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{cod ? "Cash on delivery" : `${payment.bank_name === "Bank Islam Brunei Darussalam" ? "BIBD" : payment.bank_name} transfer`}</span>
                  <span className="block truncate text-xs text-zinc-500">{cod ? "Pay when you receive it" : `${payment.bank_name === "BIBD VCARD" ? "VCard" : "Account"} ${payment.account_number}`}</span>
                </span>
              </ChoiceRow>
            );
          })}
        </div>
      )}
      {chosen ? (
        <p className="mt-3 rounded-xl bg-zinc-50 px-3 py-2.5 text-xs leading-relaxed text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
          {chosen.id === POCKET_PAYMENT_ID
            ? "After placing your order you'll go to a secure Pocket Pay page to pay by card or Pocket QR. You'll come back here when it's done."
            : chosen.bank_name === "Cash Upon Delivery"
            ? "After placing your order, send it on WhatsApp and arrange delivery with the store. Pay cash when you receive it."
            : "After placing your order you'll see the account details with copy buttons. Transfer, then send the order and your receipt on WhatsApp."}
        </p>
      ) : null}
    </Box>
  );
});

const CheckoutInner = memo(function Checkout({
  storeId,
  storeName,
  sellerWhatsappNumber,
  subscription: serverSubscription,
  fulfilment: schedule = EMPTY_SETTINGS,
  initialCounts,
  onlinePayment = false,
}: CheckoutProps) {
  // Add error state for better error handling
  const [checkoutError] = useState<string | null>(null);

  const { items, storeId: cartStoreId, setQuantity, clearCart } = useCart();
  const [services, setServices] = useState<Service[]>([]);
  const [servicesLoaded, setServicesLoaded] = useState(false);
  // The code a shopper applied (checked on the server; codes are never listed to shoppers).
  const [promo, setPromo] = useState<Promo | null>(null);
  const [promoBusy, setPromoBusy] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [payments, setPayments] = useState<PaymentMethod[]>([]);

  const [name, setName] = useState("");
  const [whatsappCountry, setWhatsappCountry] = useState("+673");
  const [whatsappNumberInput, setWhatsappNumberInput] = useState("");
  const [selectedService, setSelectedService] = useState("");
  const [remembered, setRemembered] = useState(false);
  const [stockCheck, setStockCheck] = useState(0);
  const [promoCode, setPromoCode] = useState("");

  const [promoApplied, setPromoApplied] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState("");
  const [fulfilmentDate, setFulfilmentDate] = useState("");
  const [fulfilmentTime, setFulfilmentTime] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<PlacedOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  // The store's plan, only used to decide on NodeBN branding.
  const subscription = serverSubscription;
  const [productStocks, setProductStocks] = useState<Record<string, ProductStockData>>({});
  const [hasFulfilmentScheduling, setHasFulfilmentScheduling] = useState(false);
  // The seller's open dates (only when they use their own dates) and times.
  const scheduleDates = useMemo(() => (schedule.enabled ? openDates(schedule) : []), [schedule]);
  const scheduleSlots = useMemo(() => timeSlots(schedule), [schedule]);
  const noDatesOpen = hasFulfilmentScheduling && schedule.enabled && scheduleDates.length === 0;
  useEffect(() => {
    // A date that has closed since it was picked can't be used any more.
    if (schedule.enabled && fulfilmentDate && !scheduleDates.includes(fulfilmentDate)) setFulfilmentDate("");
    if (fulfilmentTime && !scheduleSlots.includes(fulfilmentTime)) setFulfilmentTime("");
  }, [schedule.enabled, scheduleDates, scheduleSlots, fulfilmentDate, fulfilmentTime]);

  const cartForThisStore = useMemo(() => {
    if (cartStoreId !== storeId) return [];
    return items;
  }, [cartStoreId, storeId, items]);

  // subscription is now managed by state with client-side fetching


  useEffect(() => {
    const fetchServices = async () => {
      const supabase = getPublicSupabase();
      const { data } = await supabase
        .from("services")
        .select("id, name, description, fee_cents")
        .eq("store_id", storeId)
        .eq("is_active", true);
      setServices(data || []);
      setServicesLoaded(true);
    };
    const fetchPayments = async () => {
      const supabase = getPublicSupabase();
      const { data } = await supabase
        .from("payments")
        .select("id, bank_name, account_number, account_holder")
        .eq("store_id", storeId)
        .eq("is_active", true);
      // Pocket and Visa/Mastercard are no longer offered; hide any old entries.
      const banks = (data || []).filter((p) => !RETIRED_PAYMENT_METHODS.includes(p.bank_name));
      // Online payment is offered first when the store has it.
      setPayments(onlinePayment ? [{ id: POCKET_PAYMENT_ID, bank_name: POCKET_PAY_LABEL, account_number: "", account_holder: "" }, ...banks] : banks);
    };
    fetchServices();
    fetchPayments();

    // Prevent page refresh on iPad keyboard interactions
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === 'Go' || (isIOS && (e.key === 'Done' || e.metaKey))) {
        e.preventDefault();
      }
    };
    const handleSubmit = (e: Event) => {
      e.preventDefault();
    };
    const handleClick = (e: MouseEvent) => {
      // Prevent any click that might trigger submit on iOS
      if (isIOS && (e.target as HTMLElement).closest('form')) {
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('submit', handleSubmit);
    if (isIOS) {
      document.addEventListener('click', handleClick);
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('submit', handleSubmit);
      document.removeEventListener('click', handleClick);
    };
  }, [storeId, onlinePayment]);

  // Desktop: the checkout column fits the visible space (it starts lower than
  // the top of the screen until the page scrolls), so the total and Place
  // order are always on screen; the column scrolls inside itself.
  useEffect(() => {
    const aside = document.getElementById("store-checkout");
    if (!aside) return;
    let frame = 0;
    const fit = () => {
      frame = 0;
      if (window.innerWidth < 1024) {
        aside.style.maxHeight = "";
        return;
      }
      const top = Math.max(aside.getBoundingClientRect().top, 16);
      aside.style.maxHeight = `${Math.max(320, window.innerHeight - top - 16)}px`;
    };
    const onChange = () => {
      if (!frame) frame = requestAnimationFrame(fit);
    };
    fit();
    window.addEventListener("scroll", onChange, { passive: true });
    window.addEventListener("resize", onChange);
    return () => {
      window.removeEventListener("scroll", onChange);
      window.removeEventListener("resize", onChange);
      if (frame) cancelAnimationFrame(frame);
      aside.style.maxHeight = "";
    };
  }, []);

  // Name and number from this shopper's last order on this phone (never stored on the server for this).
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SHOPPER_KEY) || "null") as { name?: string; phone?: string } | null;
      if (saved?.name || saved?.phone) {
        setName((n) => n || saved.name || "");
        setWhatsappNumberInput((v) => v || saved.phone || "");
        setRemembered(true);
      }
    } catch {
      /* storage unavailable */
    }
  }, []);

  // Only one way to get the order, or one way to pay: choose it for the shopper.
  useEffect(() => {
    if (services.length === 1 && !selectedService) setSelectedService(services[0].id);
  }, [services, selectedService]);
  useEffect(() => {
    if (payments.length === 1 && !selectedPayment) setSelectedPayment(payments[0].id);
  }, [payments, selectedPayment]);

  // Fetch product stock data for inventory validation
  useEffect(() => {
    const productIds = Array.from(new Set(cartForThisStore.map(item => item.productId)));
    if (productIds.length === 0) return;

    const fetchStocks = async () => {
      const supabase = getPublicSupabase();
      const { data } = await supabase
        .from('products')
        .select('id, stock_quantity, product_variants(id, stock_quantity), enable_fulfilment_scheduling')
        .in('id', productIds)
        .eq('is_active', true);
      const stocks: Record<string, ProductStockData> = {};
      let hasScheduling = false;
      data?.forEach(product => {
        stocks[product.id] = {
          stock_quantity: product.stock_quantity,
          product_variants: product.product_variants,
        };
        if (product.enable_fulfilment_scheduling) {
          hasScheduling = true;
        }
      });
      setProductStocks(stocks);
      setHasFulfilmentScheduling(hasScheduling);
    };

    fetchStocks();
  }, [cartForThisStore, stockCheck]);

  // Keep the cart within what's actually left (live from the database): an
  // item that sold out since it was added is removed, a short one reduced.
  useEffect(() => {
    for (const line of cartForThisStore) {
      const prod = productStocks[line.productId];
      if (!prod) continue;
      // null = unlimited; an option the seller removed has none left.
      const variant = line.variant_id ? prod.product_variants.find((v) => v.id === line.variant_id) : null;
      const stock = line.variant_id ? (variant ? variant.stock_quantity : 0) : prod.stock_quantity;
      if (stock !== null && line.quantity > stock) {
        setQuantity(line.productId, Math.max(0, stock), line.variant_id);
        const what = `${line.name}${line.variant_name ? ` (${line.variant_name})` : ""}`;
        toast(stock <= 0 ? `${what} just sold out and was removed` : `Only ${stock} of ${what} left: cart updated`, "info");
      }
    }
  }, [productStocks, cartForThisStore, setQuantity]);

  const selectedServiceData = services.find(s => s.id === selectedService);
  const serviceFee = selectedServiceData ? selectedServiceData.fee_cents : 0;

  const subtotal = useMemo(
    () =>
      cartForThisStore.reduce(
        (sum, line) => sum + line.price_cents * line.quantity,
        0,
      ),
    [cartForThisStore],
  );

  // Same rules as the server: fixed is whole BND, percentage is of the items; never below zero.
  const appliedDiscount = promo
    ? Math.min(promo.discount_type === "fixed" ? Math.round(promo.value * 100) : Math.round(subtotal * (promo.value / 100)), subtotal + serviceFee)
    : 0;
  const totalForDisplay = subtotal + serviceFee - appliedDiscount;

  const currency = cartForThisStore[0]?.currency ?? "BND";

  const applyPromo = async () => {
    const code = promoCode.toUpperCase().trim();
    if (!code) return setPromoError("Enter a promo code.");
    setPromoBusy(true);
    setPromoError(null);
    try {
      const res = await fetch("/api/promo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storeId, code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPromoError(data.error || "That promo code isn't valid for this store.");
        return;
      }
      setPromo({ code: data.code, discount_type: data.discount_type, value: data.value });
      setPromoCode(data.code);
      setPromoApplied(true);
    } catch {
      setPromoError("Couldn't check the code. Please try again.");
    } finally {
      setPromoBusy(false);
    }
  };

  const removePromo = () => {
    setPromoCode("");
    setPromo(null);
    setPromoApplied(false);
    setPromoError(null);
  };




  const handleCheckout = async () => {
    // SIMPLIFIED: Remove all mobile-specific logic that might cause issues
    // Just do the basic checkout flow that works on both mobile and desktop

    try {
      const errors: string[] = [];
      if (!name.trim()) errors.push("name");
      if ((whatsappCountry + whatsappNumberInput.replace(/\D/g, '')).length !== 11) errors.push("whatsapp");
      if (!selectedService || !services.find(s => s.id === selectedService)) errors.push("service");
      if (!selectedPayment || !payments.find(p => p.id === selectedPayment)) errors.push("payment");
      if (hasFulfilmentScheduling && (!fulfilmentDate || noDatesOpen)) errors.push("fulfilmentDate");
      if (hasFulfilmentScheduling && !fulfilmentTime) errors.push("fulfilmentTime");
      if (cartForThisStore.length === 0) errors.unshift("items");
      setValidationErrors(errors);

      if (errors.length > 0) {
        // Take the shopper to the first thing that needs fixing.
        // In the order the boxes appear on screen.
        const visual = ["items", "service", "fulfilmentDate", "fulfilmentTime", "name", "whatsapp", "payment"];
        const first = visual.find((k) => errors.includes(k)) ?? errors[0];
        const target = {
          items: "checkout-items", service: "checkout-service", fulfilmentDate: "checkout-date", fulfilmentTime: "checkout-date",
          name: "checkout-details", whatsapp: "checkout-details", payment: "checkout-payment",
        }[first];
        const el = target ? document.getElementById(target) : null;
        if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 16, behavior: "smooth" });
        return;
      }

      setIsSubmitting(true);
      setError(null);

      const selectedServiceData = services.find(s => s.id === selectedService);
      const customer: CustomerDetails = {
        name: name.trim(),
        address: `${selectedServiceData?.name || "Delivery"}`,
        notes: `Delivery: ${selectedServiceData?.name || selectedService}`,
        whatsapp: whatsappCountry + whatsappNumberInput.replace(/\D/g, ''),
        fulfilmentDate: hasFulfilmentScheduling ? fulfilmentDate || undefined : undefined,
        fulfilmentTime: hasFulfilmentScheduling ? fulfilmentTime || undefined : undefined,
      };

      const selectedPaymentData = payments.find(p => p.id === selectedPayment);
      const payingOnline = selectedPayment === POCKET_PAYMENT_ID;
      const whatsappMessage = formatWhatsAppOrderMessage(
        storeName,
        cartForThisStore,
        customer,
        totalForDisplay,
        currency,
        selectedPaymentData?.bank_name,
        selectedPaymentData && !payingOnline ? {
          bank_name: selectedPaymentData.bank_name,
          account_number: selectedPaymentData.account_number,
          account_holder: selectedPaymentData.account_holder,
        } : undefined,
        showsBranding(subscription.plan),
      );

      // CRITICAL FIX: Simplified approach - create order AND deduct stock in one call
      // This prevents any timing issues between mobile and desktop
      console.log('🛒 Starting simplified checkout...');

      // Use a single server action that handles both order creation and stock deduction
      const result = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId,
          cartItems: cartForThisStore,
          customer,
          totalCents: totalForDisplay,
          currency,
          whatsappMessage,
          selectedPayment,
          bankName: selectedPaymentData?.bank_name,
          serviceId: selectedService,
          promoCode: promoApplied ? promoCode : undefined,
        }),
      });

      if (!result.ok) {
        const errorData = await result.json().catch(() => ({}));
        // Something sold out meanwhile: reload live stock so the cart is corrected.
        if (result.status === 409) setStockCheck((n) => n + 1);
        throw new Error(errorData.error || 'Checkout failed');
      }

      const data = await result.json();
      console.log('✅ Checkout successful:', data);
      // Remember the order so the store can offer order updates later.
      if (data.orderId) saveLastOrder(storeId, data.orderId);

      // Online payment: go to Pocket Pay. The result page sends the order on WhatsApp once paid.
      if (data.payOnline && data.orderId) {
        try {
          localStorage.setItem(SHOPPER_KEY, JSON.stringify({ name: customer.name, phone: whatsappNumberInput.replace(/\D/g, "") }));
        } catch {
          /* storage unavailable */
        }
        const pay = await fetch("/api/payments/pocket/start", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId: data.orderId }),
        });
        const payData = await pay.json().catch(() => ({}));
        clearCart();
        window.location.href = pay.ok && payData.url ? payData.url : `/pay/${data.orderId}`;
        return;
      }

      // Confirm the order, offer order updates, then open WhatsApp from the shopper's tap.
      if (!sellerWhatsappNumber || sellerWhatsappNumber.trim() === '') {
        alert('Seller WhatsApp number not available. Please contact the seller directly.');
        return;
      }
      const waUrl = buildWhatsAppUrl(sellerWhatsappNumber, cartForThisStore, customer, storeName, totalForDisplay, currency, selectedPaymentData?.bank_name, selectedPaymentData ? {
        bank_name: selectedPaymentData.bank_name,
        account_number: selectedPaymentData.account_number,
        account_holder: selectedPaymentData.account_holder,
      } : undefined, typeof data.showBranding === 'boolean' ? data.showBranding : showsBranding(subscription.plan));
      if (waUrl && data.orderId) {
        try {
          localStorage.setItem(SHOPPER_KEY, JSON.stringify({ name: customer.name, phone: whatsappNumberInput.replace(/\D/g, "") }));
        } catch {
          /* storage unavailable */
        }
        setPlacedOrder({
          orderId: data.orderId,
          whatsappUrl: waUrl,
          totalCents: totalForDisplay,
          currency,
          deliveryName: selectedServiceData?.name ?? null,
          payment: selectedPaymentData
            ? { bankName: selectedPaymentData.bank_name, accountNumber: selectedPaymentData.account_number, accountHolder: selectedPaymentData.account_holder }
            : null,
        });
        // The order is saved and its WhatsApp message is ready: empty the cart
        // so coming back from WhatsApp can't place the same order twice.
        clearCart();
      }
    } catch (err) {
      console.error('Checkout error:', err);
      setError(err instanceof Error ? err.message : "Failed to place order");
    } finally {
      setIsSubmitting(false);
    }
  };

  const empty = cartForThisStore.length === 0;
  const steps = [
    !empty,
    !!services.find((sv) => sv.id === selectedService) && (!hasFulfilmentScheduling || (!!fulfilmentDate && !!fulfilmentTime)),
    name.trim().length > 0 && (whatsappCountry + whatsappNumberInput.replace(/\D/g, "")).length === 11,
    !!payments.find((pm) => pm.id === selectedPayment),
  ];

  return (
    <ErrorBoundary
      fallback={
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
          <h3 className="mb-2 text-lg font-semibold text-red-800">Checkout error</h3>
          <p className="mb-4 text-red-600">Something went wrong. Your cart is kept; please refresh to try again.</p>
          <button onClick={() => window.location.reload()} className="rounded-xl bg-red-600 px-4 py-2 text-white">Refresh page</button>
        </div>
      }
    >
      <div className="font-sans">
        {cartStoreId !== null && cartStoreId !== storeId && items.length > 0 ? (
          <div className="mb-3 rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-100">
            Your cart is for another store. Adding items here starts a new cart.
          </div>
        ) : null}

        <div className="mb-3 flex items-end justify-between">
          <h2 className="text-xl font-bold tracking-tight">Checkout</h2>
          {!empty ? <span className="text-xs text-zinc-500">{steps.filter(Boolean).length} of 4 done</span> : null}
        </div>
        {!empty ? (
          <div className="mb-3 flex gap-1.5" aria-hidden>
            {steps.map((done, i) => (
              <span key={i} className={cn("h-1 flex-1 rounded-full transition-colors duration-300", done ? "bg-[var(--accent)]" : "bg-zinc-200 dark:bg-zinc-800")} />
            ))}
          </div>
        ) : null}

        {empty ? (
          <div id="checkout-items" className="rounded-[20px] bg-white px-5 py-8 text-center ring-1 ring-black/[0.06] dark:bg-zinc-900 dark:ring-white/10">
            <p className="text-3xl" aria-hidden>🛍️</p>
            <p className="mt-2 font-semibold">Your cart is empty</p>
            <p className="mt-1 text-sm text-zinc-500">Tap <span className="inline-flex size-5 items-center justify-center rounded-full bg-[var(--accent)] align-middle text-white"><Plus className="size-3" /></span> on any product to add it.</p>
          </div>
        ) : (
        <>
        <form onSubmit={(e) => e.preventDefault()} className="space-y-3">
          <ItemsCard
            cartForThisStore={cartForThisStore}
            setQuantity={setQuantity}
            validationErrors={validationErrors}
            productStocks={productStocks}
          />

          <ServiceCard
            services={services}
            loaded={servicesLoaded}
            selectedService={selectedService}
            setSelectedService={setSelectedService}
            validationErrors={validationErrors}
            currency={currency}
          />

          {/* Fulfilment Scheduling - shown if any product has it enabled */}
          {hasFulfilmentScheduling && (
            <Box
              id="checkout-date"
              title="When do you want your order?"
              error={(validationErrors.includes("fulfilmentDate") || validationErrors.includes("fulfilmentTime")) && "Choose a date and time."}
            >
              {noDatesOpen ? (
                <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                  No dates are open for orders right now. Please message the store on WhatsApp to arrange a date.
                </p>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="fulfilment-date" className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Date</Label>
                    {schedule.enabled ? (
                      <div id="fulfilment-date" role="radiogroup" aria-label="Date" className="flex flex-wrap gap-2">
                        {scheduleDates.slice(0, 30).map((d) => (
                          <button
                            key={d}
                            type="button"
                            role="radio"
                            aria-checked={fulfilmentDate === d}
                            onClick={() => setFulfilmentDate(d)}
                            className={cn(
                              "rounded-xl border px-3 py-2 text-sm transition active:scale-95",
                              fulfilmentDate === d ? "border-[var(--accent)] bg-[var(--accent)] font-semibold text-white" : "border-zinc-200 bg-white hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900",
                            )}
                          >
                            {dateLabel(d)}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <Input
                        id="fulfilment-date"
                        type="date"
                        value={fulfilmentDate}
                        onChange={(e) => setFulfilmentDate(e.target.value)}
                        min={bruneiToday()}
                        className="h-12 rounded-xl text-base"
                      />
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="fulfilment-time" className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Time</Label>
                    <Select value={fulfilmentTime} onValueChange={setFulfilmentTime}>
                      <SelectTrigger id="fulfilment-time" className="h-12 rounded-xl text-base">
                        <SelectValue placeholder="Select time" />
                      </SelectTrigger>
                      <SelectContent>
                        {scheduleSlots.map((t) => (
                          <SelectItem key={t} value={t}>{slotLabel(t)}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}
            </Box>
          )}

          <CustomerCard
            name={name}
            setName={setName}
            whatsappCountry={whatsappCountry}
            setWhatsappCountry={setWhatsappCountry}
            whatsappNumberInput={whatsappNumberInput}
            setWhatsappNumberInput={setWhatsappNumberInput}
            validationErrors={validationErrors}
            remembered={remembered}
          />

          <PaymentCard
            payments={payments}
            selectedPayment={selectedPayment}
            setSelectedPayment={setSelectedPayment}
            validationErrors={validationErrors}
          />
        </form>

        {(initialCounts?.promos ?? 0) > 0 ? (
          <div className="mt-3 rounded-[20px] bg-white ring-1 ring-black/[0.06] dark:bg-zinc-900 dark:ring-white/10">
            <Accordion type="single" collapsible defaultValue={promoApplied ? "promo" : undefined}>
              <AccordionItem value="promo" className="border-0">
                <AccordionTrigger className="px-4 py-3.5 hover:no-underline">
                  <span className="flex items-center gap-2.5 text-[15px] font-semibold">
                    <Tag className="size-4 text-zinc-400" />
                    {promoApplied ? `${promoCode.toUpperCase()} applied` : "Have a promo code?"}
                  </span>
                </AccordionTrigger>
                <AccordionContent className="px-4 pb-4">
                  {promoApplied ? (
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">{promoCode.toUpperCase()}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-emerald-600">−{formatMoney(appliedDiscount, currency)}</span>
                        <button type="button" aria-label="Remove promo code" className="flex size-8 items-center justify-center rounded-full text-zinc-500 hover:text-red-500" onClick={removePromo}>
                          <X className="size-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <Input
                        placeholder="Enter code"
                        value={promoCode}
                        onChange={(e) => {
                          setPromoCode(e.target.value);
                          setPromoError(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            void applyPromo();
                          }
                        }}
                        className="h-11 rounded-xl text-base uppercase"
                        inputMode="text"
                        autoCapitalize="characters"
                        autoComplete="off"
                        aria-label="Promo code"
                      />
                      <Button variant="outline" className="h-11 rounded-xl px-5" onClick={() => void applyPromo()} disabled={promoBusy}>
                        {promoBusy ? "Checking…" : "Apply"}
                      </Button>
                    </div>
                  )}
                  {promoError ? (
                    <p role="alert" className="mt-2 text-sm text-red-600">{promoError}</p>
                  ) : null}
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        ) : null}

        {(error || checkoutError) && (
          <div role="alert" className="mt-3 rounded-2xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-900 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-100">
            {error || checkoutError}
          </div>
        )}

        {/* Total and Place order stay on screen while the checkout is in view. */}
        <div className="sticky bottom-0 z-10 -mx-4 mt-3 bg-gradient-to-t from-[hsl(var(--background))] via-[hsl(var(--background))]/95 to-transparent px-4 pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-3 lg:mx-0 lg:px-0">
          <div className="rounded-[20px] bg-white p-2.5 pt-3 shadow-xl shadow-black/[0.08] ring-1 ring-black/[0.06] dark:bg-zinc-900 dark:ring-white/10">
            <div className="mb-2.5 flex items-end justify-between gap-3 px-1">
              <p className="min-w-0 text-[12px] leading-snug text-zinc-500 dark:text-zinc-400">
                Items {formatMoney(subtotal, currency)}
                {selectedServiceData ? ` · Delivery ${serviceFee > 0 ? formatMoney(serviceFee, currency) : "free"}` : ""}
                {appliedDiscount > 0 ? <span className="text-emerald-600"> · Promo −{formatMoney(appliedDiscount, currency)}</span> : null}
              </p>
              <p className="shrink-0 text-right">
                <span className="block text-[11px] font-medium uppercase tracking-wide text-zinc-500">Total</span>
                <span className="text-lg font-bold tabular-nums leading-none">{formatMoney(totalForDisplay, currency)}</span>
              </p>
            </div>
            <button
              type="button"
              className="flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] shadow-lg shadow-[var(--accent-ring)] text-[15px] font-bold text-white transition active:scale-[0.98] disabled:opacity-60"
              disabled={isSubmitting || (servicesLoaded && services.length === 0)}
              onClick={handleCheckout}
            >
              {isSubmitting ? (
                <>
                  <span className="size-4 animate-spin rounded-full border-2 border-white/30 border-t-white" aria-hidden />
                  Placing order…
                </>
              ) : (
                "Place order"
              )}
            </button>
          </div>
        </div>
        </>
        )}
        {placedOrder && (
          <OrderPlacedDialog open onOpenChange={(o) => { if (!o) setPlacedOrder(null); }} storeId={storeId} storeName={storeName} order={placedOrder} />
        )}
      </div>
    </ErrorBoundary>
  );
});

/**
 * Exported as a plain component (not the memo object) so a soft page refresh
 * (router.refresh) keeps the checkout's state: typed name, WhatsApp number,
 * chosen service and payment. A memo export was being rebuilt on refresh.
 */
export function Checkout(props: CheckoutProps) {
  return <CheckoutInner {...props} />;
}
