import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Server-side order pricing.
 *
 * Never trust prices or totals sent from the browser: anyone can edit the
 * request. Every price, fee and discount here is read from the database.
 */

export type CartItemInput = {
  productId: string;
  variant_id?: string | null;
  quantity: number;
};

export type PricedLine = {
  productId: string;
  variant_id: string | null;
  variant_name: string | null;
  name: string;
  price_cents: number;
  quantity: number;
  currency: string;
};

export type PricedOrder = {
  lines: PricedLine[];
  subtotalCents: number;
  serviceFeeCents: number;
  discountCents: number;
  totalCents: number;
  currency: string;
};

export class PricingError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

const MAX_QUANTITY = 999;
const MAX_LINES = 100;

export async function priceOrder(
  supabase: SupabaseClient,
  opts: {
    storeId: string;
    cartItems: CartItemInput[];
    serviceId?: string | null;
    promoCode?: string | null;
  },
): Promise<PricedOrder> {
  const { storeId, cartItems, serviceId, promoCode } = opts;

  if (!storeId || typeof storeId !== "string") {
    throw new PricingError("Missing store");
  }
  if (!Array.isArray(cartItems) || cartItems.length === 0) {
    throw new PricingError("Cart is empty");
  }
  if (cartItems.length > MAX_LINES) {
    throw new PricingError("Too many items in cart");
  }
  for (const item of cartItems) {
    if (
      !item ||
      typeof item.productId !== "string" ||
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > MAX_QUANTITY
    ) {
      throw new PricingError("Invalid cart item");
    }
  }

  const { data: store } = await supabase
    .from("stores")
    .select("id, is_active")
    .eq("id", storeId)
    .single();
  if (!store || store.is_active === false) {
    throw new PricingError("Store not found", 404);
  }

  const productIds = Array.from(new Set(cartItems.map((i) => i.productId)));
  const { data: products, error: productsError } = await supabase
    .from("products")
    .select(
      "id, name, price_cents, currency, is_active, product_variants(id, name, price_cents, is_active)",
    )
    .eq("store_id", storeId)
    .in("id", productIds);

  if (productsError) {
    console.error("Pricing: product lookup failed", productsError);
    throw new PricingError("Could not load products", 500);
  }

  type VariantRow = { id: string; name: string; price_cents: number; is_active: boolean };
  type ProductRow = {
    id: string;
    name: string;
    price_cents: number;
    currency: string | null;
    is_active: boolean;
    product_variants: VariantRow[] | null;
  };
  const byId = new Map<string, ProductRow>(
    ((products ?? []) as ProductRow[]).map((p) => [p.id, p]),
  );

  const lines: PricedLine[] = cartItems.map((item) => {
    const product = byId.get(item.productId);
    if (!product || !product.is_active) {
      throw new PricingError("A product in your cart is no longer available", 409);
    }

    let price = product.price_cents;
    let variantName: string | null = null;
    let variantId: string | null = null;

    if (item.variant_id) {
      const variant = (product.product_variants ?? []).find(
        (v) => v.id === item.variant_id,
      );
      if (!variant || !variant.is_active) {
        throw new PricingError("A product option in your cart is no longer available", 409);
      }
      price = variant.price_cents;
      variantName = variant.name;
      variantId = variant.id;
    }

    if (!Number.isInteger(price) || price < 0) {
      throw new PricingError("Invalid product price", 500);
    }

    return {
      productId: product.id,
      variant_id: variantId,
      variant_name: variantName,
      name: product.name,
      price_cents: price,
      quantity: item.quantity,
      currency: product.currency || "BND",
    };
  });

  const currency = lines[0].currency;
  if (lines.some((l) => l.currency !== currency)) {
    throw new PricingError("Mixed currencies in cart");
  }

  const subtotalCents = lines.reduce((sum, l) => sum + l.price_cents * l.quantity, 0);

  let serviceFeeCents = 0;
  if (serviceId) {
    const { data: service } = await supabase
      .from("services")
      .select("id, fee_cents, is_active")
      .eq("id", serviceId)
      .eq("store_id", storeId)
      .single();
    if (!service || !service.is_active) {
      throw new PricingError("That delivery option is no longer available. Please choose another.", 409);
    }
    serviceFeeCents = service.fee_cents ?? 0;
  }

  let discountCents = 0;
  const code = promoCode?.trim().toUpperCase();
  if (code) {
    const { data: promos } = await supabase
      .from("promo_codes")
      .select("code, discount_type, value, is_active")
      .eq("store_id", storeId)
      .eq("is_active", true);
    const promo = (promos ?? []).find(
      (p: { code: string }) => p.code.toUpperCase() === code,
    );
    if (!promo) {
      throw new PricingError("Promo code is not valid", 409);
    }
    // Same rules as the storefront: fixed value is in whole BND, percentage is of subtotal.
    if (promo.discount_type === "fixed") {
      discountCents = promo.value * 100;
    } else if (promo.discount_type === "percentage") {
      discountCents = Math.round(subtotalCents * (promo.value / 100));
    }
  }

  // A discount can never make the order negative.
  discountCents = Math.min(Math.max(discountCents, 0), subtotalCents + serviceFeeCents);

  return {
    lines,
    subtotalCents,
    serviceFeeCents,
    discountCents,
    totalCents: subtotalCents + serviceFeeCents - discountCents,
    currency,
  };
}
