import { NextRequest, NextResponse } from "next/server";

import { getAdminUser } from "@/lib/admin";
import { getServerSupabase } from "@/lib/supabase/public";
import { STORE_CATEGORIES } from "@/lib/store-categories";
import { PREVIEW_DAYS, newPreviewCode } from "@/lib/previews";

export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "private, no-store" };

/** All previews, newest first, with product counts. Admins only. */
export async function GET() {
  if (!(await getAdminUser())) return NextResponse.json({ error: "Not allowed" }, { status: 403, headers: noStore });
  const db = getServerSupabase();
  const { data, error } = await db
    .from("store_previews")
    .select("*, preview_products(id, name, category, price_cents, image_url, sort_order)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) return NextResponse.json({ error: error.message }, { status: 500, headers: noStore });
  return NextResponse.json({ previews: data ?? [] }, { headers: noStore });
}

/** Start a preview: { name, category }. Admins only. */
export async function POST(request: NextRequest) {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ error: "Not allowed" }, { status: 403, headers: noStore });
  const body = await request.json().catch(() => ({}));
  const name = String(body?.name ?? "").trim().replace(/\s+/g, " ");
  const category = STORE_CATEGORIES.some((c) => c.id === body?.category) ? String(body.category) : null;
  if (name.length < 2 || name.length > 60) return NextResponse.json({ error: "Store name must be 2 to 60 characters." }, { status: 400, headers: noStore });
  const { data, error } = await getServerSupabase()
    .from("store_previews")
    .insert({
      code: newPreviewCode(name),
      name,
      category,
      created_by: admin.id,
      expires_at: new Date(Date.now() + PREVIEW_DAYS * 86400000).toISOString(),
    })
    .select("*")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500, headers: noStore });
  return NextResponse.json({ preview: { ...data, preview_products: [] } }, { headers: noStore });
}
