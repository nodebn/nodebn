import { NextRequest, NextResponse } from "next/server";

import { getAdminUser } from "@/lib/admin";
import { getServerSupabase } from "@/lib/supabase/public";
import { STORE_CATEGORIES } from "@/lib/store-categories";
import { PREVIEW_DAYS, cleanDeliveryOptions, deletePreviewFiles } from "@/lib/previews";
import { BRUNEI_BANKS } from "@/lib/banks";

export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "private, no-store" };
const isId = (v: string) => /^[0-9a-f-]{36}$/i.test(v);

/** Edit a preview: { name?, category?, extend?: true }. Admins only. */
export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  if (!(await getAdminUser())) return NextResponse.json({ error: "Not allowed" }, { status: 403, headers: noStore });
  if (!isId(params.id)) return NextResponse.json({ error: "Not found" }, { status: 404, headers: noStore });
  const body = await request.json().catch(() => ({}));
  const db = getServerSupabase();
  const { data: current } = await db.from("store_previews").select("id, expires_at, accepted_at").eq("id", params.id).maybeSingle();
  if (!current) return NextResponse.json({ error: "Not found" }, { status: 404, headers: noStore });
  if (current.accepted_at) return NextResponse.json({ error: "This preview was already accepted." }, { status: 409, headers: noStore });

  const update: Record<string, unknown> = {};
  if (typeof body?.name === "string") {
    const name = body.name.trim().replace(/\s+/g, " ");
    if (name.length < 2 || name.length > 60) return NextResponse.json({ error: "Store name must be 2 to 60 characters." }, { status: 400, headers: noStore });
    update.name = name;
  }
  if ("category" in (body ?? {})) update.category = STORE_CATEGORIES.some((c) => c.id === body.category) ? body.category : null;
  if (body?.extend) {
    const from = Math.max(Date.now(), new Date(current.expires_at as string).getTime());
    update.expires_at = new Date(from + PREVIEW_DAYS * 86400000).toISOString();
  }
  if (body?.removeLogo) update.logo_url = null;
  if ("delivery_options" in (body ?? {})) {
    const delivery = cleanDeliveryOptions(body.delivery_options);
    if (!delivery) return NextResponse.json({ error: "Check the delivery options: each needs a name, and fees must be 0 to 1000." }, { status: 400, headers: noStore });
    update.delivery_options = delivery;
  }
  if ("banks" in (body ?? {})) {
    if (!Array.isArray(body.banks) || body.banks.some((b: unknown) => typeof b !== "string" || !BRUNEI_BANKS.includes(b))) {
      return NextResponse.json({ error: "Unknown bank" }, { status: 400, headers: noStore });
    }
    update.banks = BRUNEI_BANKS.filter((b) => body.banks.includes(b));
  }
  if (!Object.keys(update).length) return NextResponse.json({ error: "Nothing to change" }, { status: 400, headers: noStore });
  const { data, error } = await db.from("store_previews").update(update).eq("id", params.id).select("*").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500, headers: noStore });
  return NextResponse.json({ preview: data }, { headers: noStore });
}

/** Delete a preview and its photos. Admins only. */
export async function DELETE(_request: NextRequest, { params }: { params: { id: string } }) {
  if (!(await getAdminUser())) return NextResponse.json({ error: "Not allowed" }, { status: 403, headers: noStore });
  if (!isId(params.id)) return NextResponse.json({ error: "Not found" }, { status: 404, headers: noStore });
  const db = getServerSupabase();
  const { data: current } = await db.from("store_previews").select("id, accepted_at").eq("id", params.id).maybeSingle();
  if (!current) return NextResponse.json({ ok: true }, { headers: noStore });
  // An accepted preview's photos now belong to the seller's store: keep them.
  if (!current.accepted_at) await deletePreviewFiles(params.id);
  await db.from("store_previews").delete().eq("id", params.id);
  return NextResponse.json({ ok: true }, { headers: noStore });
}
