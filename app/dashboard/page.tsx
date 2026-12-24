import { redirect } from "next/navigation";

import { DashboardClient } from "@/components/dashboard/dashboard-client";
import type {
  DashboardProduct,
  DashboardStore,
  DashboardCategory,
  DashboardService,
  DashboardPromo,
  DashboardPayment,
} from "@/components/dashboard/types";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { effectivePlanId } from "@/lib/plans";
import { cookies } from "next/headers";
import { SETUP_LATER_COOKIE, needsSetup } from "@/lib/setup";

export default async function DashboardPage({ searchParams }: { searchParams?: { tab?: string } }) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // The store and the seller's plan only need the user, so load them together.
  const [{ data: storeRow, error: storeError }, { data: subData, error: subError }] = await Promise.all([
    supabase
      .from("stores")
      .select("id, name, slug, whatsapp_number, description, logo_url, is_active, plan, category, show_in_discover, theme_color, cover_url, is_verified")
      .eq("owner_id", user.id)
      .maybeSingle(),
    supabase
      .from("subscriptions")
      .select("plan, status, end_date, is_trial, free_alerts, updated_at")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (storeError) console.error("Dashboard store error:", storeError.message);
  if (subError) console.error("Dashboard subscription error:", subError.message);

  // The plan the seller actually has now: an expired or ended paid plan
  // counts as Free. paid_plan and end_date are kept to show renewal notices.
  const subscription = subData
    ? {
        plan: effectivePlanId(subData),
        status: subData.status as string,
        end_date: (subData.end_date as string | null) ?? null,
        paid_plan: subData.plan as string,
        is_trial: Boolean(subData.is_trial),
        free_alerts: Boolean(subData.free_alerts),
      }
    : { plan: "free", status: "active", end_date: null, paid_plan: "free", is_trial: false, free_alerts: false };

  const store = storeRow as DashboardStore | null;
  let products: DashboardProduct[] = [];
  let categories: DashboardCategory[] = [];
  let services: DashboardService[] = [];
  let promos: DashboardPromo[] = [];
  let payments: DashboardPayment[] = [];
  let productsCount = 0;
  let ordersCount = 0;
  let newestOrderAt: string | null = null;

  if (store) {
    // Everything below only needs the store: load it all at the same time.
    const productsQuery = supabase
      .from("products")
      .select("*, product_images ( id, url, sort_order, variant_id ), categories ( name ), sort_order, created_at")
      .eq("store_id", store.id)
      .order("sort_order", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(100); // Limit for dashboard performance

    // Product options need the product ids, so they follow the products query.
    const productsWithVariants = productsQuery.then(async ({ data: rows }) => {
      const productIds = (rows ?? []).map((r) => r.id);
      if (productIds.length === 0) return { rows: rows ?? [], variantsData: [] };
      const { data: variantsData } = await supabase
        .from("product_variants")
        .select("id, product_id, name, price_cents, stock_quantity, is_active")
        .in("product_id", productIds)
        .eq("is_active", true);
      return { rows: rows ?? [], variantsData: variantsData ?? [] };
    });

    const [
      { rows, variantsData },
      { count },
      { data: catRows },
      { data: servRows },
      { data: promoRows },
      { data: paymentRows },
      { count: orderCount },
      { data: newestOrder },
    ] = await Promise.all([
      productsWithVariants,
      // Total count for plan limits
      supabase.from("products").select("*", { count: "exact", head: true }).eq("store_id", store.id),
      supabase
        .from("categories")
        .select("id, store_id, name, sort_order")
        .eq("store_id", store.id)
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true }),
      supabase
        .from("services")
        .select("id, store_id, name, description, fee_cents, is_active")
        .eq("store_id", store.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("promo_codes")
        .select("id, store_id, code, discount_type, value, is_active")
        .eq("store_id", store.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("payments")
        .select("id, store_id, bank_name, account_number, account_holder, is_active")
        .eq("store_id", store.id)
        .order("created_at", { ascending: false }),
      // Only the number, for the "Get your first order" checklist.
      supabase.from("orders").select("id", { count: "exact", head: true }).eq("store_id", store.id),
      // When the newest order came in, for the "order waited hours" suggestion.
      supabase.from("orders").select("created_at").eq("store_id", store.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    ]);

    productsCount = count || 0;
    ordersCount = orderCount || 0;
    newestOrderAt = (newestOrder?.created_at as string | undefined) ?? null;

    const variantsMap: Record<string, DashboardProduct["product_variants"]> = {};
    variantsData.forEach((v) => {
      if (!variantsMap[v.product_id]) variantsMap[v.product_id] = [];
      variantsMap[v.product_id].push(v as DashboardProduct["product_variants"][0]);
    });

    products = rows.map((row) => ({
      id: row.id as string,
      store_id: row.store_id as string,
      name: row.name as string,
      slug: row.slug as string,
      description: (row.description as string | null) ?? null,
      price_cents: row.price_cents as number,
      currency: (row.currency as string) || "USD",
      stock_quantity: (row.stock_quantity as number | null) ?? null,
      is_active: Boolean(row.is_active),
      category_id: row.category_id as string | null,
      categories: row.categories as { name: string } | null,
      sort_order: row.sort_order as number | null,
      created_at: row.created_at as string,
      badge_text: (row.badge_text as string) || null,
      badge_style: (row.badge_style as string) || "neutral",
      enable_fulfilment_scheduling: Boolean(row.enable_fulfilment_scheduling),
      product_images: Array.isArray(row.product_images)
        ? (row.product_images as DashboardProduct["product_images"])
        : [],
      product_variants: variantsMap[row.id] || [],
    }));

    categories = (catRows ?? []).map((row) => ({
      id: row.id as string,
      store_id: row.store_id as string,
      name: row.name as string,
      sort_order: (row.sort_order as number) || 0,
    }));

    services = (servRows ?? []).map((row) => ({
      id: row.id as string,
      store_id: row.store_id as string,
      name: row.name as string,
      description: (row.description as string | null) ?? null,
      fee_cents: row.fee_cents as number,
      is_active: Boolean(row.is_active),
    }));

    promos = (promoRows ?? []).map((row) => ({
      id: row.id as string,
      store_id: row.store_id as string,
      code: row.code as string,
      discount_type: row.discount_type as "fixed" | "percentage",
      value: row.value as number,
      is_active: Boolean(row.is_active),
    }));

    payments = (paymentRows ?? []).map((row) => ({
      id: row.id as string,
      store_id: row.store_id as string,
      bank_name: row.bank_name as string,
      account_number: row.account_number as string,
      account_holder: row.account_holder as string,
      is_active: Boolean(row.is_active),
    }));
  }

  // Stores that can't take orders yet open the setup guide, unless the seller
  // chose "Do this later" (for a few days) or opened a specific tab.
  if (
    store &&
    !searchParams?.tab &&
    cookies().get(SETUP_LATER_COOKIE)?.value !== store.id &&
    needsSetup({
      hasWhatsapp: Boolean(store.whatsapp_number?.trim()),
      hasPayment: payments.some((p) => p.is_active),
      hasService: services.some((sv) => sv.is_active),
      hasProduct: productsCount > 0,
    })
  ) {
    redirect("/dashboard/setup");
  }

  return (
    <DashboardClient
      key={subscription.plan + subscription.status}  // Force re-render on subscription change
      userId={user.id}
      userEmail={user.email ?? ""}
      emailVerified={user.user_metadata?.nodebn_email_verified !== false}
      store={store}
      products={products}
      categories={categories}
      services={services}
      promos={promos}
      payments={payments}
      subscription={subscription}
      productsCount={productsCount}
      ordersCount={ordersCount}
      newestOrderAt={newestOrderAt}
    />
  );
}
