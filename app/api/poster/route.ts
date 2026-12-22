import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getServerSupabase } from "@/lib/supabase/public";
import { getStorePlan } from "@/lib/store-plan";
import { showsBranding } from "@/lib/plans";
import { formatMoney } from "@/lib/format";
import { SITE_URL } from "@/lib/link-preview";
import { fetchPicture, renderPoster, type Occasion, type PosterItem, type PosterStyle } from "@/lib/poster/render";
import { FREE_POSTERS_PER_WEEK, POSTER_LABELS, cleanLabel } from "@/lib/poster/options";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const noStore = { "Cache-Control": "private, no-store" };
const WEEK = 7 * 24 * 3600e3;

type ProductRow = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price_cents: number | null;
  currency: string | null;
  product_images: { url: string; sort_order: number }[] | null;
  product_variants: { price_cents: number | null; is_active: boolean | null }[] | null;
};

function priceText(p: ProductRow) {
  const prices = (p.product_variants ?? []).filter((v) => v.is_active !== false && typeof v.price_cents === "number").map((v) => v.price_cents as number);
  const cur = p.currency || "BND";
  if (!prices.length) return formatMoney(p.price_cents ?? 0, cur);
  const min = Math.min(...prices);
  return `${Math.max(...prices) !== min ? "From " : ""}${formatMoney(min, cur)}`;
}

function subtitle(p: ProductRow) {
  const n = (p.product_variants ?? []).filter((v) => v.is_active !== false).length;
  const first = (p.description ?? "").split(/[\n.]/)[0]?.trim();
  if (first && first.length <= 44) return first;
  return n > 1 ? `${n} options` : null;
}

/**
 * Story poster for the signed-in seller's own products.
 * ?product=slug (or ?items=a,b,c for menu) &style=bold|clean|festive|menu
 * &label=new|…|custom&text=… &price=0 &occasion=raya|cny &mode=preview|download
 * Downloads count towards the Free plan's weekly allowance.
 */
export async function GET(request: NextRequest) {
  const { data: auth } = await createServerSupabaseClient().auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Not logged in" }, { status: 401, headers: noStore });

  const db = getServerSupabase();
  const { data: store } = await db.from("stores").select("id, name, slug, logo_url").eq("owner_id", auth.user.id).maybeSingle();
  if (!store) return NextResponse.json({ error: "No store" }, { status: 404, headers: noStore });

  const q = request.nextUrl.searchParams;
  const style = (["bold", "clean", "festive", "menu"].includes(q.get("style") ?? "") ? q.get("style") : "bold") as PosterStyle;
  const occasion = (q.get("occasion") === "cny" ? "cny" : "raya") as Occasion;
  const labelId = q.get("label") ?? "none";
  const label = labelId === "custom" ? cleanLabel(q.get("text")) : (POSTER_LABELS.find((l) => l.id === labelId)?.text ?? null);
  const showPrice = q.get("price") !== "0";
  const download = q.get("mode") === "download";
  const slugs = (style === "menu" ? (q.get("items") ?? "") : (q.get("product") ?? "")).split(",").map((s) => s.trim()).filter(Boolean).slice(0, 4);
  if (!slugs.length) return NextResponse.json({ error: "Choose a product" }, { status: 400, headers: noStore });

  // Plan: Free stores get FREE_POSTERS_PER_WEEK downloads and a small NodeBN mark.
  const plan = (await getStorePlan(auth.user.id)).plan;
  const free = showsBranding(plan);
  if (download && free) {
    const { count } = await db
      .from("poster_usage")
      .select("id", { count: "exact", head: true })
      .eq("store_id", store.id)
      .gte("created_at", new Date(Date.now() - WEEK).toISOString());
    if ((count ?? 0) >= FREE_POSTERS_PER_WEEK) {
      return NextResponse.json(
        { error: "You've used this week's free poster. Upgrade to Pro for unlimited posters, or try again next week." },
        { status: 402, headers: noStore },
      );
    }
  }

  const { data: rows } = await db
    .from("products")
    .select("id, name, slug, description, price_cents, currency, product_images(url, sort_order), product_variants(price_cents, is_active)")
    .eq("store_id", store.id)
    .eq("is_active", true)
    .in("slug", slugs);
  const products = slugs.map((s) => (rows as ProductRow[] | null)?.find((r) => r.slug === s)).filter(Boolean) as ProductRow[];
  if (!products.length) return NextResponse.json({ error: "Product not found" }, { status: 404, headers: noStore });

  const firstImage = (p: ProductRow) => [...(p.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0]?.url;
  const [logo, ...photos] = await Promise.all([fetchPicture(store.logo_url), ...products.map((p) => fetchPicture(firstImage(p)))]);
  const items: PosterItem[] = products.map((p) => ({ name: p.name, subtitle: subtitle(p), price: showPrice ? priceText(p) : null, photo: firstImage(p) ?? null }));
  const path = style === "menu" ? `/${store.slug}` : `/${store.slug}/${products[0].slug}`;

  const png = await renderPoster(
    {
      style,
      occasion,
      label,
      store: { name: store.name, link: `${SITE_URL.replace(/^https?:\/\//, "")}/${store.slug}`, url: `${SITE_URL}${path}`, logo: null },
      items,
      branding: free,
    },
    photos,
    logo,
  );

  const out = download
    ? await sharp(png).jpeg({ quality: 90, mozjpeg: true }).toBuffer()
    : await sharp(png).resize(540, 960).jpeg({ quality: 80 }).toBuffer();

  if (download) {
    await db.from("poster_usage").insert({ store_id: store.id, style });
  }

  return new Response(new Uint8Array(out), {
    headers: {
      ...noStore,
      "Content-Type": "image/jpeg",
      ...(download ? { "Content-Disposition": `attachment; filename="${store.slug}-${style}-poster.jpg"` } : {}),
    },
  });
}
