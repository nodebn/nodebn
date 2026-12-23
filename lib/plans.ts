/**
 * NodeBN plans: the one place for prices, limits and features.
 * The upgrade pages, the dashboard limit checks and the storefront all read
 * from here, so what a plan promises always matches what it does.
 */

export type PlanId = "free" | "pro" | "business";

export type PlanLimits = {
  products: number;
  categories: number;
  services: number;
  promos: number;
  payments: number;
};

type Plan = {
  id: PlanId;
  name: string;
  /** Monthly price in BND. */
  priceBnd: number;
  /** Price for 12 months paid up front (about 2 months free). */
  priceYearBnd: number;
  description: string;
  limits: PlanLimits;
  /** Shows "Powered by NodeBN" on the store and in WhatsApp order messages. */
  showsBranding: boolean;
  /** New-order alerts on the seller's phone. */
  orderAlerts: boolean;
  /** Sales tab: revenue, best sellers, CSV export. */
  salesSummary: boolean;
  prioritySupport: boolean;
  popular?: boolean;
};

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: "free",
    name: "Free",
    priceBnd: 0,
    priceYearBnd: 0,
    description: "Everything you need to start selling",
    limits: { products: 25, categories: 5, services: 2, promos: 1, payments: 1 },
    showsBranding: true,
    orderAlerts: false,
    salesSummary: false,
    prioritySupport: false,
  },
  pro: {
    id: "pro",
    name: "Pro",
    priceBnd: 15,
    priceYearBnd: 150,
    description: "For sellers getting regular orders",
    limits: { products: 200, categories: 30, services: 10, promos: 10, payments: Infinity },
    showsBranding: false,
    orderAlerts: true,
    salesSummary: true,
    prioritySupport: false,
    popular: true,
  },
  business: {
    id: "business",
    name: "Business",
    priceBnd: 45,
    priceYearBnd: 450,
    description: "For big catalogues and busy stores",
    limits: { products: Infinity, categories: Infinity, services: Infinity, promos: Infinity, payments: Infinity },
    showsBranding: false,
    orderAlerts: true,
    salesSummary: true,
    prioritySupport: true,
  },
};

export const PLAN_ORDER: PlanId[] = ["free", "pro", "business"];
export const PAID_PLANS: PlanId[] = ["pro", "business"];

/** New sellers get this plan free for TRIAL_DAYS days. */
export const TRIAL_PLAN: PlanId = "pro";
export const TRIAL_DAYS = 14;

/** Old plan names, kept so any old record still maps to the right plan. */
const LEGACY: Record<string, PlanId> = {
  starter: "pro",
  professional: "business",
  enterprise: "business",
};

export function getPlan(plan: string | null | undefined): Plan {
  const key = (plan ?? "free").toLowerCase();
  return PLANS[(LEGACY[key] ?? key) as PlanId] ?? PLANS.free;
}

export function planLimits(plan: string | null | undefined): PlanLimits {
  return getPlan(plan).limits;
}

/** Whether the store shows "Powered by NodeBN" (Free plan only). */
export function showsBranding(plan: string | null | undefined): boolean {
  return getPlan(plan).showsBranding;
}

/**
 * Whether a seller gets new-order alerts on their phone: paid plans, plus
 * sellers who turned alerts on before alerts became a paid feature.
 */
export function hasOrderAlerts(plan: string | null | undefined, freeAlerts?: boolean | null): boolean {
  return getPlan(plan).orderAlerts || Boolean(freeAlerts);
}

/**
 * The Verified tick shows on Pro and Business stores the admin has checked.
 * On Free it's hidden (the check is kept, and shows again after upgrading).
 */
export function showsVerifiedTick(plan: string | null | undefined, isVerified: boolean | null | undefined): boolean {
  return Boolean(isVerified) && !getPlan(plan).showsBranding;
}

export function hasSalesSummary(plan: string | null | undefined): boolean {
  return getPlan(plan).salesSummary;
}

export function formatLimit(n: number): string {
  return n === Infinity ? "Unlimited" : String(n);
}

const count = (n: number, one: string, many: string) =>
  n === Infinity ? `Unlimited ${many}` : `${n} ${n === 1 ? one : many}`;

/** What a plan includes, in plain words. Only lists things NodeBN really does. */
export function planFeatures(plan: string | null | undefined): string[] {
  const p = getPlan(plan);
  const l = p.limits;
  const features = [
    "1 store with your own logo & link",
    "WhatsApp ordering, bank transfer & cash on delivery",
    "Shopper app icon & order updates",
    count(l.products, "product", "products"),
    count(l.categories, "category", "categories"),
    count(l.services, "delivery option", "delivery options"),
    count(l.promos, "promo code", "promo codes"),
    l.payments === Infinity ? "All payment methods" : count(l.payments, "payment method", "payment methods"),
  ];
  if (p.orderAlerts) features.push("📲 New-order alerts on your phone");
  if (p.salesSummary) features.push("Sales summary: revenue, best sellers, CSV export");
  if (!p.showsBranding) features.push("✓ Verified tick next to your store name, once NodeBN has checked your store");
  features.push(p.showsBranding ? "1 story poster a week" : "Unlimited story posters for Status & Stories");
  features.push(p.showsBranding ? "“Powered by NodeBN” on your store" : "No “Powered by NodeBN” branding");
  features.push(p.prioritySupport ? "Priority WhatsApp support" : "WhatsApp support");
  return features;
}

/** Bank-transfer reference a seller should use, e.g. "NODEBN-CHERRYTOPUP". */
export function paymentReference(storeSlug: string | null | undefined): string {
  const slug = (storeSlug ?? "").toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "");
  return slug ? `NODEBN-${slug}`.slice(0, 30) : "NODEBN";
}

// ---- Plan expiry ----

export type SubscriptionRow = {
  plan: string | null;
  status: string | null;
  end_date?: string | null;
  is_trial?: boolean | null;
};

/**
 * The plan a seller actually gets right now: their plan while it is active
 * and before its end date (no end date = no expiry), otherwise Free.
 */
export function effectivePlanId(sub: SubscriptionRow | null | undefined, now = Date.now()): PlanId {
  if (!sub) return "free";
  const active = (sub.status ?? "active") === "active";
  const notEnded = !sub.end_date || new Date(sub.end_date).getTime() > now;
  return active && notEnded ? getPlan(sub.plan).id : "free";
}

/** Whole days until a date (0 on the last day, negative once passed). */
export function daysUntil(date: string | null | undefined, now = Date.now()): number | null {
  if (!date) return null;
  return Math.ceil((new Date(date).getTime() - now) / (24 * 60 * 60 * 1000));
}

export function formatPlanDate(date: string): string {
  return new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Brunei",
  });
}
