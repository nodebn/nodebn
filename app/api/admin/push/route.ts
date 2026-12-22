import { NextRequest, NextResponse } from "next/server";
import { getAdminUser } from "@/lib/admin";
import { getServerSupabase } from "@/lib/supabase/public";
import { sendPushToAdmins } from "@/lib/push";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "private, no-store" };
const validEndpoint = (e: unknown): e is string => typeof e === "string" && e.startsWith("https://") && e.length < 1000;

/** Is this device getting admin alerts? (?endpoint=…) Admins only. */
export async function GET(request: NextRequest) {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ error: "Not allowed" }, { status: 403, headers: noStore });
  const endpoint = request.nextUrl.searchParams.get("endpoint");
  if (!validEndpoint(endpoint)) return NextResponse.json({ on: false }, { headers: noStore });
  const { data } = await getServerSupabase()
    .from("admin_push_subscriptions")
    .select("id")
    .eq("endpoint", endpoint)
    .eq("user_id", admin.id)
    .maybeSingle();
  return NextResponse.json({ on: Boolean(data) }, { headers: noStore });
}

/** Turn on admin alerts for this device, then send a test alert. Admins only. */
export async function POST(request: NextRequest) {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ error: "Not allowed" }, { status: 403, headers: noStore });
  const body = await request.json().catch(() => null);
  const sub = body?.subscription;
  if (!validEndpoint(sub?.endpoint) || typeof sub?.keys?.p256dh !== "string" || typeof sub?.keys?.auth !== "string") {
    return NextResponse.json({ error: "Invalid subscription" }, { status: 400, headers: noStore });
  }
  const { error } = await getServerSupabase()
    .from("admin_push_subscriptions")
    .upsert({ user_id: admin.id, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth }, { onConflict: "endpoint" });
  if (error) {
    console.error("admin push subscribe:", error.message);
    return NextResponse.json({ error: "Could not save" }, { status: 500, headers: noStore });
  }
  const sent = await sendPushToAdmins({
    title: "🔔 NodeBN Admin alerts are on",
    body: "You'll be notified here when a new store joins NodeBN.",
    url: "/admin",
    tag: "admin-test",
    icon: "/icons/admin-192.png",
  });
  return NextResponse.json({ ok: true, sent }, { headers: noStore });
}

/** Turn off admin alerts for this device (seller alerts are not touched). */
export async function DELETE(request: NextRequest) {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ error: "Not allowed" }, { status: 403, headers: noStore });
  const body = await request.json().catch(() => null);
  if (!validEndpoint(body?.endpoint)) return NextResponse.json({ error: "Missing endpoint" }, { status: 400, headers: noStore });
  await getServerSupabase().from("admin_push_subscriptions").delete().eq("endpoint", body.endpoint).eq("user_id", admin.id);
  return NextResponse.json({ ok: true }, { headers: noStore });
}
