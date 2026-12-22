/**
 * NodeBN plans: the one place for prices, limits and features.
 * The upgrade pages, the dashboard limit checks and the storefront all read
 * from here, so what a plan promises always matches what it does.
 */

export type PlanId = "free" | "starter" | "professional" | "enterprise";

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
  priceBnd: number;
  description: string;
  limits: PlanLimits;
  /** Shows "Powered by NodeBN" on the store and in WhatsApp order messages. */
  showsBranding: boolean;
  prioritySupport: boolean;
  popular?: boolean;
};

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: "free",
    name: "Free",
    priceBnd: 0,
    description: "Perfect for getting started",
    limits: { products: 25, categories: 5, services: 2, promos: 1, payments: 1 },
    showsBranding: true,
    prioritySupport: false,
  },
  starter: {
    id: "starter",
    name: "Starter",
    priceBnd: 15,
    description: "For small businesses",
    limits: { products: 50, categories: 15, services: 5, promos: 3, payments: 2 },
    showsBranding: false,
    prioritySupport: false,
  },
  professional: {
    id: "professional",
    name: "Professional",
    priceBnd: 45,
    description: "Most popular choice",
    limits: { products: 100, categories: 30, services: 10, promos: 10, payments: 5 },
    showsBranding: false,
    prioritySupport: true,
    popular: true,
  },
  enterprise: {
    id: "enterprise",
    name: "Enterprise",
    priceBnd: 139,
    description: "For large catalogues",
    limits: { products: Infinity, categories: Infinity, services: Infinity, promos: Infinity, payments: Infinity },
    showsBranding: false,
    prioritySupport: true,
  },
};

export const PLAN_ORDER: PlanId[] = ["free", "starter", "professional", "enterprise"];

export function getPlan(plan: string | null | undefined): Plan {
  return PLANS[(plan?.toLowerCase() as PlanId) ?? "free"] ?? PLANS.free;
}

export function planLimits(plan: string | null | undefined): PlanLimits {
  return getPlan(plan).limits;
}

/** Whether the store shows "Powered by NodeBN" (Free plan only). */
export function showsBranding(plan: string | null | undefined): boolean {
  return getPlan(plan).showsBranding;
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
  return [
    "1 store with your own logo & link",
    count(l.products, "product", "products"),
    count(l.categories, "category", "categories"),
    count(l.services, "service", "services"),
    count(l.promos, "promo code", "promo codes"),
    count(l.payments, "payment method", "payment methods"),
    "WhatsApp ordering & order alerts",
    p.showsBranding ? "“Powered by NodeBN” on your store" : "No “Powered by NodeBN” branding",
    p.prioritySupport ? "Priority WhatsApp support" : "WhatsApp support",
  ];
}

// ---- Plan expiry ----

export type SubscriptionRow = {
  plan: string | null;
  status: string | null;
  end_date?: string | null;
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
