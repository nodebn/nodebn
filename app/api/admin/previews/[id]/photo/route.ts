import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";

import { getAdminUser } from "@/lib/admin";
import { getServerSupabase } from "@/lib/supabase/public";
import { PRODUCT_IMAGES_BUCKET } from "@/lib/storage";
import { previewFolder } from "@/lib/previews";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const noStore = { "Cache-Control": "private, no-store" };
const isId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);

/**
 * Upload a photo for a preview: form fields "file" and either "productId"
 * (product photo) or "logo=1" (store logo). Resized to a 1200px JPEG.
 */
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  if (!(await getAdminUser())) return NextResponse.json({ error: "Not allowed" }, { status: 403, headers: noStore });
  if (!isId(params.id)) return NextResponse.json({ error: "Not found" }, { status: 404, headers: noStore });
  const db = getServerSupabase();
  const { data: preview } = await db.from("store_previews").select("id, accepted_at").eq("id", params.id).maybeSingle();
  if (!preview || preview.accepted_at) return NextResponse.json({ error: "Preview not found" }, { status: 404, headers: noStore });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const productId = form?.get("productId");
  const isLogo = form?.get("logo") === "1";
  if (!(file instanceof Blob) || file.size === 0) return NextResponse.json({ error: "Choose a photo." }, { status: 400, headers: noStore });
  if (file.size > 8 * 1024 * 1024) return NextResponse.json({ error: "That photo is too large (max 8 MB)." }, { status: 400, headers: noStore });
  if (!isLogo && !isId(productId)) return NextResponse.json({ error: "Missing product" }, { status: 400, headers: noStore });

  let jpeg: Buffer;
  try {
    jpeg = await sharp(Buffer.from(await file.arrayBuffer()))
      .rotate()
      .resize({ width: isLogo ? 512 : 1200, height: isLogo ? 512 : 1200, fit: isLogo ? "cover" : "inside", withoutEnlargement: true })
      .jpeg({ quality: 82 })
      .toBuffer();
  } catch {
    return NextResponse.json({ error: "That file isn't a photo we can read. Try a JPG or PNG." }, { status: 400, headers: noStore });
  }

  const path = `${previewFolder(params.id)}/${isLogo ? "logo" : String(productId)}-${Date.now()}.jpg`;
  const { error: upErr } = await db.storage.from(PRODUCT_IMAGES_BUCKET).upload(path, jpeg, { contentType: "image/jpeg", upsert: false, cacheControl: "31536000" });
  if (upErr) return NextResponse.json({ error: upErr.message }, { status: 500, headers: noStore });
  const url = db.storage.from(PRODUCT_IMAGES_BUCKET).getPublicUrl(path).data.publicUrl;

  if (isLogo) {
    await db.from("store_previews").update({ logo_url: url }).eq("id", params.id);
  } else {
    const { data: updated } = await db.from("preview_products").update({ image_url: url }).eq("id", productId as string).eq("preview_id", params.id).select("id").maybeSingle();
    if (!updated) {
      await db.storage.from(PRODUCT_IMAGES_BUCKET).remove([path]);
      return NextResponse.json({ error: "Product not found" }, { status: 404, headers: noStore });
    }
  }
  return NextResponse.json({ url }, { headers: noStore });
}
