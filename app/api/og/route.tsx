import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import sharp from "sharp";
import { getServerSupabase } from "@/lib/supabase/public";
import { getStorePlan } from "@/lib/store-plan";
import { showsBranding } from "@/lib/plans";
import { formatMoney } from "@/lib/format";
import { interBold, interRegular } from "@/lib/og/fonts";

/**
 * Link-preview images (1200×630 JPEG) for WhatsApp, Instagram, Facebook…
 *   /api/og                         NodeBN
 *   /api/og?store=slug              a store: logo, name, product photos
 *   /api/og?store=slug&product=p    a product: photo, name, price
 * Pictures are only fetched from this project's own storage.
 */
export const runtime = "nodejs";
export const revalidate = 3600;

const W = 1200;
const H = 630;
const GREEN = "#16a34a";
const STORAGE = `${process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""}/storage/v1/object/public/`;

/** Our own storage only, resized and turned into a small JPEG. */
async function picture(url: string | null | undefined, w: number, h: number): Promise<string | null> {
  if (!url || !process.env.NEXT_PUBLIC_SUPABASE_URL || !url.startsWith(STORAGE)) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 8 * 1024 * 1024) return null;
    const out = await sharp(buf).rotate().resize(w, h, { fit: "cover" }).jpeg({ quality: 80 }).toBuffer();
    return `data:image/jpeg;base64,${out.toString("base64")}`;
  } catch {
    return null;
  }
}

const initial = (name: string) => (name.trim()[0] ?? "N").toUpperCase();

function Logo({ src, name, size }: { src: string | null; name: string; size: number }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} width={size} height={size} style={{ borderRadius: size / 2, objectFit: "cover", border: "4px solid #fff" }} alt="" />
  ) : (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        background: GREEN,
        color: "#fff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: size * 0.5,
        fontWeight: 800,
      }}
    >
      {initial(name)}
    </div>
  );
}

function Pill({ text }: { text: string }) {
  return (
    <div style={{ display: "flex", alignSelf: "flex-start", background: GREEN, color: "#fff", borderRadius: 999, padding: "14px 28px", fontSize: 30, fontWeight: 800 }}>
      {text}
    </div>
  );
}

function Footer({ url, branding }: { url: string; branding: boolean }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 24, color: "#6b7280" }}>
      <span>{url}</span>
      {branding ? <span>Powered by NodeBN</span> : <span />}
    </div>
  );
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

async function toJpeg(image: ImageResponse) {
  const png = Buffer.from(await image.arrayBuffer());
  const jpg = await sharp(png).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(jpg), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}

const fonts = [
  { name: "Inter", data: interRegular, weight: 400 as const, style: "normal" as const },
  { name: "Inter", data: interBold, weight: 800 as const, style: "normal" as const },
];

function siteCard() {
  return new ImageResponse(
    (
      <div style={{ width: W, height: H, display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "linear-gradient(135deg,#ecfdf5,#ffffff)", fontFamily: "Inter" }}>
        <div style={{ fontSize: 92, fontWeight: 800, color: "#111827" }}>NODE.BN</div>
        <div style={{ fontSize: 44, color: "#374151", marginTop: 16, maxWidth: 900 }}>Shop from Brunei sellers and order on WhatsApp</div>
        <div style={{ display: "flex", marginTop: 44 }}>
          <Pill text="Discover stores" />
        </div>
      </div>
    ),
    { width: W, height: H, fonts },
  );
}

export async function GET(request: NextRequest) {
  const storeSlug = request.nextUrl.searchParams.get("store");
  const productSlug = request.nextUrl.searchParams.get("product");
  if (!storeSlug) return toJpeg(siteCard());

  const db = getServerSupabase();
  const { data: store } = await db
    .from("stores")
    .select("id, name, slug, description, logo_url, owner_id")
    .eq("slug", storeSlug)
    .eq("is_active", true)
    .maybeSingle();
  if (!store) return toJpeg(siteCard());

  const branding = showsBranding((await getStorePlan(store.owner_id)).plan);
  const host = (process.env.NEXT_PUBLIC_APP_URL || "https://nodebn.vercel.app").replace(/^https?:\/\//, "");

  if (productSlug) {
    const { data: product } = await db
      .from("products")
      .select("id, name, price_cents, currency")
      .eq("store_id", store.id)
      .eq("slug", productSlug)
      .eq("is_active", true)
      .maybeSingle();
    if (product) {
      const [{ data: imgs }, { data: variants }] = await Promise.all([
        db.from("product_images").select("url").eq("product_id", product.id).order("sort_order").limit(1),
        db.from("product_variants").select("price_cents").eq("product_id", product.id).eq("is_active", true),
      ]);
      const prices = (variants ?? []).map((v) => v.price_cents as number).filter((p) => Number.isFinite(p));
      const price = prices.length
        ? `${prices.length > 1 && Math.min(...prices) !== Math.max(...prices) ? "From " : ""}${formatMoney(Math.min(...prices), product.currency || "BND")}`
        : formatMoney(product.price_cents ?? 0, product.currency || "BND");
      const [photo, logo] = await Promise.all([picture(imgs?.[0]?.url, H, H), picture(store.logo_url, 96, 96)]);

      return toJpeg(
        new ImageResponse(
          (
            <div style={{ width: W, height: H, display: "flex", background: "#fff", fontFamily: "Inter" }}>
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo} width={H} height={H} style={{ objectFit: "cover" }} alt="" />
              ) : (
                <div style={{ width: H, height: H, display: "flex", alignItems: "center", justifyContent: "center", background: "#ecfdf5" }}>
                  <Logo src={logo} name={store.name} size={260} />
                </div>
              )}
              <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "52px 48px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                  <Logo src={logo} name={store.name} size={72} />
                  <span style={{ fontSize: 30, color: "#374151", fontWeight: 800 }}>{clip(store.name, 22)}</span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                  <div style={{ fontSize: 52, fontWeight: 800, color: "#111827", lineHeight: 1.1 }}>{clip(product.name, 48)}</div>
                  <div style={{ fontSize: 46, fontWeight: 800, color: GREEN }}>{price}</div>
                  <Pill text="Order on WhatsApp" />
                </div>
                <Footer url={`${host}/${store.slug}`} branding={branding} />
              </div>
            </div>
          ),
          { width: W, height: H, fonts },
        ),
      );
    }
  }

  // Store card: logo, name, description and up to three product photos.
  const { data: products } = await db
    .from("products")
    .select("id, product_images(url, sort_order)")
    .eq("store_id", store.id)
    .eq("is_active", true)
    .order("sort_order")
    .limit(12);
  const urls = (products ?? [])
    .map((p) => [...((p.product_images as { url: string; sort_order: number }[] | null) ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0]?.url)
    .filter(Boolean)
    .slice(0, 3) as string[];
  const [logo, ...photos] = await Promise.all([picture(store.logo_url, 160, 160), ...urls.map((u) => picture(u, 300, 300))]);
  const shown = photos.filter(Boolean) as string[];

  return toJpeg(
    new ImageResponse(
      (
        <div style={{ width: W, height: H, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 56, background: "linear-gradient(135deg,#ecfdf5,#ffffff)", fontFamily: "Inter" }}>
          <div style={{ display: "flex", gap: 48 }}>
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 20 }}>
              <Logo src={logo} name={store.name} size={140} />
              <div style={{ fontSize: 64, fontWeight: 800, color: "#111827", lineHeight: 1.05 }}>{clip(store.name, 30)}</div>
              <div style={{ fontSize: 30, color: "#4b5563", lineHeight: 1.3 }}>{clip(store.description || "Order on WhatsApp", 90)}</div>
              <Pill text="Order on WhatsApp" />
            </div>
            {shown.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", width: shown.length === 1 ? 420 : 520, gap: 16, alignContent: "flex-start" }}>
                {shown.map((src, i) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={i}
                    src={src}
                    width={shown.length === 1 ? 420 : 252}
                    height={shown.length === 1 ? 420 : 252}
                    style={{ borderRadius: 24, objectFit: "cover", boxShadow: "0 8px 24px rgba(0,0,0,0.12)" }}
                    alt=""
                  />
                ))}
              </div>
            )}
          </div>
          <Footer url={`${host}/${store.slug}`} branding={branding} />
        </div>
      ),
      { width: W, height: H, fonts },
    ),
  );
}
