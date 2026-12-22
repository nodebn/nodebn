import { NextRequest, NextResponse } from "next/server";
import { getAdminUser } from "@/lib/admin";
import { getServerSupabase } from "@/lib/supabase/public";
import { sendPushToUser } from "@/lib/push";
import { formatPlanDate, getPlan } from "@/lib/plans";
import { refreshStorePages } from "@/lib/refresh-store";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

/** Activate, renew or remove a seller's plan. Admins only (ADMIN_EMAILS). */
export async function POST(request: NextRequest) {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ error: "Not allowed" }, { status: 403 });

  const body = await request.json().catch(() => null);
  const userId = typeof body?.userId === "string" ? body.userId : null;
  const plan = body?.plan;
  const months = Number(body?.months ?? 0);
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId ?? "");
  if (!userId || !isUuid || !["free", "pro", "business"].includes(plan)) {
    return NextResponse.json({ error: "Choose a seller and a plan." }, { status: 400 });
  }
  if (plan !== "free" && ![1, 3, 6, 12].includes(months)) {
    return NextResponse.json({ error: "Choose 1, 3, 6 or 12 months." }, { status: 400 });
  }

  const db = getServerSupabase();
  const { data: userData, error: userError } = await db.auth.admin.getUserById(userId);
  const email = userData?.user?.email;
  if (userError || !email) return NextResponse.json({ error: "Seller not found." }, { status: 404 });

  const { error } = await db.rpc("activate_plan", { p_email: email, p_plan: plan, p_months: plan === "free" ? 0 : months });
  if (error) {
    console.error("admin activate_plan error:", error);
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  // Only report success once the database really shows the new plan.
  const { data: row, error: readError } = await db
    .from("subscriptions")
    .select("plan, status, end_date, is_trial")
    .eq("user_id", userId)
    .maybeSingle();
  if (readError || !row || row.plan !== plan || row.status !== "active") {
    console.error("admin plan not saved:", { userId, plan, row, readError });
    return NextResponse.json(
      { error: `The plan didn't save (database shows ${row ? `${row.plan}, ${row.status}` : "no plan"}). Please try again.` },
      { status: 500 },
    );
  }

  // Branding and limits change with the plan: refresh the store's pages.
  const { data: store } = await db.from("stores").select("slug").eq("owner_id", userId).maybeSingle();
  if (store?.slug) refreshStorePages(store.slug);

  // Tell the seller (dashboard bell and phone).
  if (plan !== "free") {
    const name = getPlan(plan).name;
    const until = row?.end_date ? ` until ${formatPlanDate(row.end_date)}` : "";
    const title = `Your ${name} plan is active${until}`;
    const message = "Thank you! Your payment is confirmed and your new features are on.";
    const { error: notifyError } = await db.from("notifications").insert({ user_id: userId, type: "plan_activated", title, message, data: { url: "/dashboard?tab=upgrade" } });
    if (notifyError) console.error("plan notification insert:", notifyError.message);
    await sendPushToUser(userId, { title: `🎉 ${title}`, body: message, url: "/dashboard", tag: "plan-activated" });
  }

  console.log(`admin ${admin.id} set plan ${plan} (${months} months) for ${userId}`);
  return NextResponse.json({ ok: true, plan: row.plan, status: row.status, end_date: row.end_date ?? null, is_trial: Boolean(row.is_trial) });
}
