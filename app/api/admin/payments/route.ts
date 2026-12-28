import { NextRequest, NextResponse } from "next/server";

import { getAdminUser } from "@/lib/admin";
import { getServerSupabase } from "@/lib/supabase/public";
import { refreshStorePages } from "@/lib/refresh-store";
import { PocketError, decryptSecret, encryptSecret, pocketNewOrderId, type PocketMode } from "@/lib/pocket-pay";

export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "private, no-store" };
const deny = () => NextResponse.json({ error: "Not allowed" }, { status: 403, headers: noStore });
const isId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);

/** Stores with an online payment connection. Keys are never returned. */
export async function GET() {
  if (!(await getAdminUser())) return deny();
  const db = getServerSupabase();
  const { data } = await db.from("store_payment_gateways").select("store_id, provider, enabled, mode, key_hint, verified_at, updated_at");
  const ids = (data ?? []).map((r) => r.store_id as string);
  const { data: stores } = ids.length ? await db.from("stores").select("id, name, slug").in("id", ids) : { data: [] };
  return NextResponse.json(
    { connections: (data ?? []).map((r) => ({ ...r, store: (stores ?? []).find((s) => s.id === r.store_id) ?? null })) },
    { headers: noStore },
  );
}

/**
 * Connect or update a store's Pocket Pay keys: { storeSlug, apiKey, salt, mode }.
 * Saved switched off; checked with Pocket first so wrong keys are refused.
 */
export async function POST(request: NextRequest) {
  if (!(await getAdminUser())) return deny();
  const body = await request.json().catch(() => ({}));
  const slug = typeof body?.storeSlug === "string" ? body.storeSlug.trim().toLowerCase() : "";
  const apiKey = typeof body?.apiKey === "string" ? body.apiKey.trim() : "";
  const salt = typeof body?.salt === "string" ? body.salt.trim() : "";
  const mode: PocketMode = body?.mode === "live" ? "live" : "test";
  if (!slug || apiKey.length < 8 || salt.length < 4 || apiKey.length > 500 || salt.length > 500) {
    return NextResponse.json({ error: "Enter the store link, API key and salt." }, { status: 400, headers: noStore });
  }
  const db = getServerSupabase();
  const { data: store } = await db.from("stores").select("id, name").eq("slug", slug).maybeSingle();
  if (!store) return NextResponse.json({ error: `No store at nodebn.vercel.app/${slug}` }, { status: 404, headers: noStore });

  try {
    await pocketNewOrderId({ apiKey, salt, mode });
  } catch (e) {
    const msg = e instanceof PocketError ? e.message : "Couldn't reach Pocket";
    return NextResponse.json({ error: `Pocket didn't accept these keys (${mode} server): ${msg}` }, { status: 400, headers: noStore });
  }
  const now = new Date().toISOString();
  const { error } = await db.from("store_payment_gateways").upsert(
    {
      store_id: store.id,
      provider: "pocket",
      enabled: false,
      mode,
      api_key_enc: encryptSecret(apiKey),
      salt_enc: encryptSecret(salt),
      key_hint: apiKey.slice(-4),
      verified_at: now,
      updated_at: now,
    },
    { onConflict: "store_id" },
  );
  if (error) return NextResponse.json({ error: error.message }, { status: 500, headers: noStore });
  await refreshStore(store.id);
  return NextResponse.json({ ok: true }, { headers: noStore });
}

/** Switch on/off, or check the saved keys again: { storeId, enabled?, test? }. */
export async function PATCH(request: NextRequest) {
  if (!(await getAdminUser())) return deny();
  const body = await request.json().catch(() => ({}));
  if (!isId(body?.storeId)) return NextResponse.json({ error: "Missing store" }, { status: 400, headers: noStore });
  const db = getServerSupabase();
  const { data: row } = await db.from("store_payment_gateways").select("*").eq("store_id", body.storeId).maybeSingle();
  if (!row) return NextResponse.json({ error: "Not connected" }, { status: 404, headers: noStore });
  if (body.test) {
    try {
      await pocketNewOrderId({ apiKey: decryptSecret(row.api_key_enc), salt: decryptSecret(row.salt_enc), mode: row.mode as PocketMode });
    } catch (e) {
      return NextResponse.json({ error: `Connection failed: ${(e as Error).message}` }, { status: 400, headers: noStore });
    }
    await db.from("store_payment_gateways").update({ verified_at: new Date().toISOString() }).eq("store_id", body.storeId);
    return NextResponse.json({ ok: true, message: "Connected ✓" }, { headers: noStore });
  }
  if (typeof body.enabled === "boolean") {
    await db.from("store_payment_gateways").update({ enabled: body.enabled, updated_at: new Date().toISOString() }).eq("store_id", body.storeId);
    await refreshStore(body.storeId);
    return NextResponse.json({ ok: true }, { headers: noStore });
  }
  return NextResponse.json({ error: "Nothing to change" }, { status: 400, headers: noStore });
}

/** Disconnect: deletes the saved keys. { storeId } */
export async function DELETE(request: NextRequest) {
  if (!(await getAdminUser())) return deny();
  const body = await request.json().catch(() => ({}));
  if (!isId(body?.storeId)) return NextResponse.json({ error: "Missing store" }, { status: 400, headers: noStore });
  await getServerSupabase().from("store_payment_gateways").delete().eq("store_id", body.storeId);
  await refreshStore(body.storeId);
  return NextResponse.json({ ok: true }, { headers: noStore });
}

/** Store pages are cached: refresh them so "Pay online" appears or disappears right away. */
async function refreshStore(storeId: string) {
  const { data } = await getServerSupabase().from("stores").select("slug").eq("id", storeId).maybeSingle();
  if (data?.slug) refreshStorePages(data.slug as string);
}
