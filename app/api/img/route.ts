import { NextRequest } from "next/server";
import sharp from "sharp";

// Sizes Next.js asks for (deviceSizes + imageSizes); anything else is refused,
// so nobody can make us produce endless variants.
const WIDTHS = new Set([16, 32, 48, 64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920, 2048, 3840]);
const MAX_SOURCE_BYTES = 12_000_000;

function allowed(url: URL) {
  const own = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).host : null;
  const hostOk = url.hostname === "ckxmwscmwojfjimhwvij.supabase.co" || url.hostname === "i.ibb.co" || url.host === own;
  const protoOk = url.protocol === "https:" || (url.host === own && url.protocol === "http:");
  return hostOk && protoOk && (url.hostname === "i.ibb.co" || url.pathname.startsWith("/storage/v1/object/public/"));
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  let src: URL;
  try {
    src = new URL(q.get("url") ?? "");
  } catch {
    return new Response("Bad image address", { status: 400 });
  }
  const w = Number(q.get("w"));
  const quality = Math.min(90, Math.max(30, Number(q.get("q")) || 75));
  if (!allowed(src) || !WIDTHS.has(w)) return new Response("Not allowed", { status: 400 });

  let res: Response;
  try {
    res = await fetch(src, { signal: AbortSignal.timeout(8000), cache: "no-store" });
  } catch {
    return new Response("Image unavailable", { status: 502 });
  }
  if (!res.ok) return new Response("Image unavailable", { status: res.status === 404 ? 404 : 502 });
  const input = Buffer.from(await res.arrayBuffer());
  if (input.length > MAX_SOURCE_BYTES) return new Response("Image too large", { status: 413 });

  try {
    // WebP: small, quick to make, and shown by every phone and browser in use today.
    const out = await sharp(input, { failOn: "none" }).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality }).toBuffer();
    return new Response(new Uint8Array(out), {
      headers: {
        "Content-Type": "image/webp",
        // Cached on Vercel's network and in browsers; a new photo gets a new address.
        "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch {
    return new Response("Could not read image", { status: 415 });
  }
}
