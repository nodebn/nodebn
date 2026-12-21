import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { getPublicSupabase } from "@/lib/supabase/public";

const SIZES = new Set([180, 192, 512]);

/**
 * A store's logo as a square PNG, for home-screen and app icons.
 * GET /api/store-icon/<slug>?size=192
 */
export async function GET(request: NextRequest, { params }: { params: { slug: string } }) {
  const size = Number(new URL(request.url).searchParams.get("size") ?? 192);
  const fallback = NextResponse.redirect(
    new URL(size >= 512 ? "/icons/icon-512.png" : size === 180 ? "/icons/apple-touch-icon.png" : "/icons/icon-192.png", request.url),
  );
  if (!SIZES.has(size)) return fallback;

  const { data: store } = await getPublicSupabase()
    .from("stores")
    .select("logo_url")
    .eq("slug", params.slug.trim().toLowerCase())
    .eq("is_active", true)
    .maybeSingle();

  const logoUrl: string | undefined = store?.logo_url ?? undefined;
  // Only fetch images from our own Supabase storage.
  const storagePrefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/`;
  if (!logoUrl || !logoUrl.startsWith(storagePrefix)) return fallback;

  try {
    const res = await fetch(logoUrl, { cache: "no-store" });
    if (!res.ok) return fallback;
    const input = Buffer.from(await res.arrayBuffer());
    if (input.length > 10 * 1024 * 1024) return fallback;

    // Fill the square with the logo's main colour so non-square logos look intentional.
    const { dominant } = await sharp(input).stats();
    const png = await sharp(input)
      .rotate()
      .resize(size, size, { fit: "contain", background: { ...dominant, alpha: 1 } })
      .flatten({ background: dominant })
      .png()
      .toBuffer();

    return new NextResponse(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
      },
    });
  } catch (error) {
    console.error("store-icon error:", error);
    return fallback;
  }
}
