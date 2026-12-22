import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getServerSupabase } from "@/lib/supabase/public";
import { getStorePlan } from "@/lib/store-plan";
import { hasOrderAlerts } from "@/lib/plans";

async function currentUserId() {
  const { data } = await createServerSupabaseClient().auth.getUser();
  return data.user?.id ?? null;
}

/** Turn on alerts for this device, for the logged-in seller. */
export async function POST(request: NextRequest) {
  const userId = await currentUserId();
  if (!userId) return NextResponse.json({ error: "Not logged in" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const endpoint = body?.subscription?.endpoint;
  const p256dh = body?.subscription?.keys?.p256dh;
  const auth = body?.subscription?.keys?.auth;
  if (typeof endpoint !== "string" || !endpoint.startsWith("https://") || typeof p256dh !== "string" || typeof auth !== "string") {
    return NextResponse.json({ error: "Invalid subscription" }, { status: 400 });
  }

  // New-order alerts are a Pro and Business feature.
  const plan = await getStorePlan(userId);
  if (!hasOrderAlerts(plan.plan, plan.freeAlerts)) {
    return NextResponse.json({ error: "Order alerts are included in Pro and Business. Upgrade to turn them on." }, { status: 402 });
  }

  // If this device was registered to another account before, it moves to this one.
  const { error } = await getServerSupabase()
    .from("push_subscriptions")
    .upsert(
      { user_id: userId, endpoint, p256dh, auth, user_agent: request.headers.get("user-agent")?.slice(0, 300) ?? null },
      { onConflict: "endpoint" },
    );
  if (error) {
    console.error("push subscribe error:", error);
    return NextResponse.json({ error: "Could not save" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

/** Turn off alerts for this device. */
export async function DELETE(request: NextRequest) {
  const userId = await currentUserId();
  if (!userId) return NextResponse.json({ error: "Not logged in" }, { status: 401 });

  const body = await request.json().catch(() => null);
  if (typeof body?.endpoint !== "string") return NextResponse.json({ error: "Missing endpoint" }, { status: 400 });

  await getServerSupabase()
    .from("push_subscriptions")
    .delete()
    .eq("endpoint", body.endpoint)
    .eq("user_id", userId);
  return NextResponse.json({ ok: true });
}
