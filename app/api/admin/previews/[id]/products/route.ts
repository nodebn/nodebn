import { NextRequest, NextResponse } from "next/server";

import { getAdminUser } from "@/lib/admin";
import { getServerSupabase } from "@/lib/supabase/public";
import { parseProductLines } from "@/lib/previews";

export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "private, no-store" };
const isId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);

async function openPreview(id: string) {
  const { data } = await getServerSupabase().from("store_previews").select("id, accepted_at").eq("id", id).maybeSingle();
  return data && !data.accepted_at ? data : null;
}

/** Add products from a pasted list: { lines }. Returns what was added and skipped. */
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  if (!(await getAdminUser())) return NextResponse.json({ error: "Not allowed" }, { status: 403, headers: noStore });
  if (!isId(params.id) || !(await openPreview(params.id))) return NextResponse.json({ error: "Preview not found" }, { status: 404, headers: noStore });
  const body = await request.json().catch(() => ({}));
  const { products, skipped } = parseProductLines(String(body?.lines ?? "").slice(0, 20000));
  if (!products.length) return NextResponse.json({ error: "No products found. Write one per line with a price, e.g. \"Kuih Lapis 1 box - 8\".", skipped }, { status: 400, headers: noStore });
  const db = getServerSupabase();
  const { count } = await db.from("preview_products").select("id", { count: "exact", head: true }).eq("preview_id", params.id);
  if ((count ?? 0) + products.length > 300) return NextResponse.json({ error: "A preview can have up to 300 products." }, { status: 400, headers: noStore });
  const rows = products.map((p, i) => ({ preview_id: params.id, name: p.name, category: p.category, price_cents: p.price_cents, sort_order: (count ?? 0) + i + 1 }));
  const { data, error } = await db.from("preview_products").insert(rows).select("id, name, category, price_cents, image_url, sort_order");
  if (error) return NextResponse.json({ error: error.message }, { status: 500, headers: noStore });
  return NextResponse.json({ added: data ?? [], skipped }, { headers: noStore });
}

/** Edit one product: { productId, name?, price_cents? }. */
export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  if (!(await getAdminUser())) return NextResponse.json({ error: "Not allowed" }, { status: 403, headers: noStore });
  const body = await request.json().catch(() => ({}));
  if (!isId(params.id) || !isId(body?.productId) || !(await openPreview(params.id))) return NextResponse.json({ error: "Not found" }, { status: 404, headers: noStore });
  const update: Record<string, unknown> = {};
  if (typeof body.name === "string" && body.name.trim()) update.name = body.name.trim().slice(0, 120);
  if (Number.isInteger(body.price_cents) && body.price_cents >= 0 && body.price_cents <= 100000000) update.price_cents = body.price_cents;
  if ("category" in body) update.category = typeof body.category === "string" && body.category.trim() ? body.category.trim().replace(/\s+/g, " ").slice(0, 60) : null;
  if (!Object.keys(update).length) return NextResponse.json({ error: "Nothing to change" }, { status: 400, headers: noStore });
  const { data, error } = await getServerSupabase().from("preview_products").update(update).eq("id", body.productId).eq("preview_id", params.id).select("id, name, category, price_cents, image_url, sort_order").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500, headers: noStore });
  return NextResponse.json({ product: data }, { headers: noStore });
}

/** Remove one product: { productId }. */
export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  if (!(await getAdminUser())) return NextResponse.json({ error: "Not allowed" }, { status: 403, headers: noStore });
  const body = await request.json().catch(() => ({}));
  if (!isId(params.id) || !isId(body?.productId) || !(await openPreview(params.id))) return NextResponse.json({ error: "Not found" }, { status: 404, headers: noStore });
  await getServerSupabase().from("preview_products").delete().eq("id", body.productId).eq("preview_id", params.id);
  return NextResponse.json({ ok: true }, { headers: noStore });
}
