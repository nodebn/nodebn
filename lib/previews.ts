import { randomBytes } from "crypto";

import { getServerSupabase } from "@/lib/supabase/public";
import { slugFromName } from "@/lib/slug-from-name";
import { PRODUCT_IMAGES_BUCKET } from "@/lib/storage";

export const PREVIEW_DAYS = 14;

export type PreviewProduct = {
  id: string;
  name: string;
  category: string | null;
  price_cents: number;
  description: string | null;
  image_url: string | null;
  sort_order: number;
};

/** A delivery option shown at a preview's checkout (and copied to the store when kept). */
export type PreviewDelivery = { kind: "store" | "pickup" | "delivery" | "online"; name: string; description: string; fee_cents: number };

export const DELIVERY_KINDS: { kind: PreviewDelivery["kind"]; name: string; description: string }[] = [
  { kind: "store", name: "Pickup in store", description: "Collect from the shop" },
  { kind: "pickup", name: "Pickup", description: "Collect from the seller" },
  { kind: "delivery", name: "Delivery", description: "Delivered to you" },
  { kind: "online", name: "Online delivery", description: "Sent to you online" },
];

/** Cleans delivery options sent by the admin form. Returns null if invalid. */
export function cleanDeliveryOptions(input: unknown): PreviewDelivery[] | null {
  if (!Array.isArray(input) || input.length > 6) return null;
  const out: PreviewDelivery[] = [];
  for (const raw of input) {
    const o = (raw ?? {}) as Record<string, unknown>;
    const kind = DELIVERY_KINDS.find((k) => k.kind === o.kind)?.kind;
    const name = typeof o.name === "string" ? o.name.trim().replace(/\s+/g, " ").slice(0, 120) : "";
    const description = typeof o.description === "string" ? o.description.trim().replace(/\s+/g, " ").slice(0, 160) : "";
    const fee = Number(o.fee_cents ?? 0);
    if (!kind || !name || !Number.isInteger(fee) || fee < 0 || fee > 100000) return null;
    out.push({ kind, name, description, fee_cents: kind === "delivery" ? fee : 0 });
  }
  return out;
}

export type StorePreview = {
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
  accepted_store_id: string | null;
  delivery_options: PreviewDelivery[];
  banks: string[];
};

/** "Kuih Mama" → "kuih-mama-8f3k2": readable, but impossible to guess. */
export function newPreviewCode(name: string) {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = randomBytes(8);
  const suffix = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
  return `${slugFromName(name).slice(0, 30)}-${suffix}`;
}

export type PreviewState = "open" | "expired" | "accepted";
export function previewState(p: Pick<StorePreview, "accepted_at" | "expires_at">): PreviewState {
  if (p.accepted_at) return "accepted";
  return new Date(p.expires_at).getTime() <= Date.now() ? "expired" : "open";
}

/** A preview and its products by its secret code (server only). */
export async function getPreviewByCode(code: string) {
  if (!/^[a-z0-9-]{6,60}$/.test(code)) return null;
  const db = getServerSupabase();
  const { data: preview } = await db.from("store_previews").select("*").eq("code", code).maybeSingle();
  if (!preview) return null;
  const { data: products } = await db
    .from("preview_products")
    .select("id, name, category, price_cents, description, image_url, sort_order")
    .eq("preview_id", preview.id)
    .order("sort_order")
    .order("created_at");
  return { preview: preview as StorePreview, products: (products ?? []) as PreviewProduct[] };
}

/**
 * Reads a pasted product list, one product per line:
 *   "Kuih Lapis 1 box - 8"   "Bingka Pandan: BND 10.50"   "Roti | $3"
 * A line starting with "#" is a category for the products under it:
 *   "# Kuih"
 * Returns the products found and the lines that had no price.
 */
export function parseProductLines(text: string) {
  const products: { name: string; price_cents: number; category: string | null }[] = [];
  const skipped: string[] = [];
  let category: string | null = null;
  for (const raw of text.split(/\r?\n/)) {
    const heading = raw.trim().match(/^#+\s*(.*)$/);
    if (heading) {
      category = heading[1].trim().replace(/\s+/g, " ").slice(0, 60) || null;
      continue;
    }
    const line = raw.replace(/^[\s•*\-–—\d.)]+(?=\D)/, "").trim();
    if (!line) continue;
    const m = line.match(/^(.*?)[\s\-–—:|,=@]*(?:BND|B\$|\$)?\s*(\d{1,6}(?:\.\d{1,2})?)\s*(?:BND|dollars?)?\s*$/i);
    const name = m?.[1]?.replace(/[\s\-–—:|,=@]+$/, "").trim();
    if (!m || !name) {
      skipped.push(raw.trim());
      continue;
    }
    products.push({ name: name.slice(0, 120), price_cents: Math.round(Number(m[2]) * 100), category });
  }
  return { products, skipped };
}

/** Where a preview's photos are stored. */
export function previewFolder(previewId: string) {
  return `previews/${previewId}`;
}

/** Deletes every photo stored for a preview (best effort). */
export async function deletePreviewFiles(previewId: string) {
  const db = getServerSupabase();
  const folder = previewFolder(previewId);
  const { data } = await db.storage.from(PRODUCT_IMAGES_BUCKET).list(folder, { limit: 1000 });
  const paths = (data ?? []).map((f) => `${folder}/${f.name}`);
  if (paths.length) await db.storage.from(PRODUCT_IMAGES_BUCKET).remove(paths);
}

/**
 * Moves a preview into a seller's new store: products, photos, logo and
 * category. Claims the preview first, so it can only be taken once.
 * Returns how many products were copied, or null if it was no longer open.
 */
export async function acceptPreview(code: string, storeId: string): Promise<number | null> {
  const db = getServerSupabase();
  const { data: claimed } = await db
    .from("store_previews")
    .update({ accepted_at: new Date().toISOString(), accepted_store_id: storeId })
    .eq("code", code)
    .is("accepted_at", null)
    .gt("expires_at", new Date().toISOString())
    .select("id, name, logo_url, category, delivery_options")
    .maybeSingle();
  if (!claimed) return null;

  // Delivery options carry over (bank accounts can't: the seller adds their own).
  const delivery = cleanDeliveryOptions(claimed.delivery_options) ?? [];
  if (delivery.length) {
    const { error: svcErr } = await db
      .from("services")
      .insert(delivery.map((d) => ({ store_id: storeId, name: d.name, description: d.description || null, fee_cents: d.fee_cents, is_active: true })));
    if (svcErr) console.error("acceptPreview delivery:", svcErr.message);
  }

  const storeUpdate: Record<string, unknown> = {};
  if (claimed.logo_url) storeUpdate.logo_url = claimed.logo_url;
  if (claimed.category) storeUpdate.category = claimed.category;
  if (Object.keys(storeUpdate).length) await db.from("stores").update(storeUpdate).eq("id", storeId);

  const { data: items } = await db
    .from("preview_products")
    .select("name, category, price_cents, description, image_url, sort_order")
    .eq("preview_id", claimed.id)
    .order("sort_order")
    .order("created_at");
  if (!items?.length) return 0;

  // The preview's categories become the store's categories, in the same order.
  const categoryNames = Array.from(new Set(items.map((p) => (p.category as string | null)?.trim()).filter((c): c is string => Boolean(c))));
  const categoryId = new Map<string, string>();
  if (categoryNames.length) {
    const { data: cats, error: catErr } = await db
      .from("categories")
      .insert(categoryNames.map((name, i) => ({ store_id: storeId, name, sort_order: i + 1 })))
      .select("id, name");
    if (catErr) console.error("acceptPreview categories:", catErr.message);
    for (const c of cats ?? []) categoryId.set(c.name as string, c.id as string);
  }

  // Unique links within the new store: "kuih-lapis", "kuih-lapis-2", …
  const used = new Set<string>();
  const rows = items.map((p, i) => {
    const base = slugFromName(p.name as string).replace(/-shop$/, "") || "product";
    let slug = base;
    for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;
    used.add(slug);
    return {
      store_id: storeId,
      name: p.name,
      slug,
      description: p.description ?? null,
      price_cents: p.price_cents,
      currency: "BND",
      sort_order: i + 1,
      is_active: true,
      category_id: categoryId.get(((p.category as string | null) ?? "").trim()) ?? null,
    };
  });
  const { data: inserted, error } = await db.from("products").insert(rows).select("id, slug");
  if (error || !inserted) {
    console.error("acceptPreview products:", error?.message);
    return 0;
  }
  const idBySlug = new Map(inserted.map((r) => [r.slug as string, r.id as string]));
  const images = rows
    .map((r, i) => ({ product_id: idBySlug.get(r.slug), url: items[i].image_url as string | null, sort_order: 0 }))
    .filter((r): r is { product_id: string; url: string; sort_order: number } => Boolean(r.product_id && r.url));
  if (images.length) {
    const { error: imgErr } = await db.from("product_images").insert(images);
    if (imgErr) console.error("acceptPreview images:", imgErr.message);
  }
  return inserted.length;
}
