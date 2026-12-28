import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { getServerSupabase } from "@/lib/supabase/public";
import { sendPushToUser } from "@/lib/push";
import { formatPlanDate, getPlan } from "@/lib/plans";
import { refreshStorePages } from "@/lib/refresh-store";
import { deletePreviewFiles } from "@/lib/previews";
import { sweepPocketPayments } from "@/lib/online-payments";

/**
 * Daily plan check (Vercel Cron, see vercel.json):
 * - reminds sellers 7 days and 1 day before their paid plan ends
 * - ends paid plans whose end date has passed (the store moves to Free) and
 *   tells the seller
 *
 * Every step is recorded (reminder_*_sent_at, ended_notice_sent_at), so
 * running it again sends nothing twice. If CRON_SECRET is set in Vercel,
 * only Vercel's scheduler can run it.
 */
export const dynamic = "force-dynamic";

const DAY = 24 * 60 * 60 * 1000;
const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://nodebn.vercel.app";

type Sub = {
  id: string;
  user_id: string;
  plan: string;
  status: string;
  end_date: string | null;
  reminder_7d_sent_at: string | null;
  reminder_1d_sent_at: string | null;
  ended_notice_sent_at: string | null;
  is_trial: boolean | null;
};

type Kind = "7d" | "1d" | "ended";

function message(kind: Kind, planName: string, endDate: string, trial: boolean, verified = false) {
  const date = formatPlanDate(endDate);
  const what = trial ? `${planName} trial` : `${planName} plan`;
  const act = trial ? "Upgrade" : "Renew";
  if (kind === "7d") {
    const days = Math.max(2, Math.ceil((new Date(endDate).getTime() - Date.now()) / DAY));
    return {
      title: `Your ${what} ends in ${days} days`,
      body: `It ends on ${date}. ${act} to keep ${verified ? "your ✓ Verified tick, " : ""}order alerts on your phone, your sales summary and no NodeBN branding.`,
    };
  }
  if (kind === "1d") {
    return {
      title: `Your ${what} ends tomorrow`,
      body: `It ends on ${date}. ${act} today to keep ${verified ? "your ✓ Verified tick and " : "your "}${planName} features.`,
    };
  }
  return {
    title: `Your ${what} has ended`,
    body: `Your store is on the Free plan now and still takes orders.${verified ? " Your ✓ Verified tick is hidden on Free." : ""} ${act} any time to get your ${planName} features back.`,
  };
}

async function tellSeller(userId: string, kind: Kind, planName: string, endDate: string, trial = false) {
  const admin = getServerSupabase();
  const { data: store } = await admin.from("stores").select("is_verified").eq("owner_id", userId).maybeSingle();
  const { title, body } = message(kind, planName, endDate, trial, store?.is_verified === true);
  const url = "/dashboard?tab=upgrade";

  // Dashboard bell, phone notification and email. Each is best effort.
  await admin.from("notifications").insert({
    user_id: userId,
    type: kind === "ended" ? "plan_ended" : "plan_reminder",
    title,
    message: body,
    data: { url },
  }).then(({ error }) => { if (error) console.error("plan notification insert:", error.message); });

  await sendPushToUser(userId, { title: `⏰ ${title}`, body, url, tag: `plan-${kind}` });

  if (resend) {
    try {
      const { data } = await admin.auth.admin.getUserById(userId);
      const email = data.user?.email;
      if (email) {
        await resend.emails.send({
          from: "NodeBN <noreply@nodebn.com>",
          to: email,
          subject: title,
          html: `<p>${body}</p><p><a href="${APP_URL}${url}">Open your NodeBN dashboard</a></p>
                 <p style="color:#666;font-size:13px">To pay, open the Upgrade tab: it shows the amount, your payment reference and a button to send the receipt on WhatsApp.</p>`,
        });
      }
    } catch (e) {
      console.error("plan email failed:", e);
    }
  }
}

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = getServerSupabase();
  const now = Date.now();
  const nowIso = new Date(now).toISOString();

  const { data: subs, error } = await admin
    .from("subscriptions")
    .select("id, user_id, plan, status, end_date, reminder_7d_sent_at, reminder_1d_sent_at, ended_notice_sent_at, is_trial")
    .eq("status", "active")
    .neq("plan", "free")
    .not("end_date", "is", null)
    .lte("end_date", new Date(now + 7 * DAY).toISOString());
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const done = { reminded7d: 0, reminded1d: 0, ended: 0 };

  for (const s of (subs ?? []) as Sub[]) {
    // Double-check what the query asked for: an active paid plan ending within 7 days.
    if (s.status !== "active" || getPlan(s.plan).id === "free" || !s.end_date) continue;
    const msLeft = new Date(s.end_date).getTime() - now;
    if (msLeft > 7 * DAY) continue;
    const endDate = s.end_date;
    const planName = getPlan(s.plan).name;

    if (msLeft <= 0) {
      // End the plan, then tell the seller once.
      const { data: ended } = await admin
        .from("subscriptions")
        .update({ status: "expired", updated_at: nowIso })
        .eq("id", s.id)
        .eq("status", "active")
        .select("id");
      if (ended?.length && !s.ended_notice_sent_at) {
        await tellSeller(s.user_id, "ended", planName, endDate, Boolean(s.is_trial));
        await admin.from("subscriptions").update({ ended_notice_sent_at: nowIso }).eq("id", s.id);
        done.ended++;
      }
      // Branding comes back on the store: refresh its cached pages.
      const { data: store } = await admin.from("stores").select("slug").eq("owner_id", s.user_id).maybeSingle();
      if (store?.slug) refreshStorePages(store.slug);
    } else if (msLeft <= DAY && !s.reminder_1d_sent_at) {
      await tellSeller(s.user_id, "1d", planName, endDate, Boolean(s.is_trial));
      // A 1-day reminder also covers the 7-day one if it was missed.
      await admin.from("subscriptions").update({ reminder_1d_sent_at: nowIso, reminder_7d_sent_at: s.reminder_7d_sent_at ?? nowIso }).eq("id", s.id);
      done.reminded1d++;
    } else if (msLeft > DAY && !s.reminder_7d_sent_at) {
      await tellSeller(s.user_id, "7d", planName, endDate, Boolean(s.is_trial));
      await admin.from("subscriptions").update({ reminder_7d_sent_at: nowIso }).eq("id", s.id);
      done.reminded7d++;
    }
  }

  const missingService = await remindMissingServices();
  const previewsRemoved = await removeExpiredPreviews();
  const onlinePaymentsClosed = await sweepPocketPayments().catch(() => 0);

  return NextResponse.json({ ok: true, checked: subs?.length ?? 0, ...done, missingService, previewsRemoved, onlinePaymentsClosed });
}

/**
 * Stores with no active delivery/pickup option can't take orders (checkout
 * needs one). Tell each such seller once: dashboard bell and phone.
 */
async function remindMissingServices() {
  const admin = getServerSupabase();
  const { data: stores } = await admin.from("stores").select("id, owner_id, name, slug").eq("is_active", true);
  if (!stores?.length) return 0;
  const [{ data: services }, { data: told }] = await Promise.all([
    admin.from("services").select("store_id").eq("is_active", true),
    admin.from("notifications").select("user_id").eq("type", "missing_service"),
  ]);
  const hasService = new Set((services ?? []).map((r) => r.store_id as string));
  const alreadyTold = new Set((told ?? []).map((r) => r.user_id as string));
  let sent = 0;
  for (const st of stores) {
    if (!st.owner_id || hasService.has(st.id) || alreadyTold.has(st.owner_id)) continue;
    const title = "Customers can't order from your store yet";
    const body = "Add how customers get their order (pickup, delivery or online delivery): dashboard → More → Delivery options.";
    const { error } = await admin.from("notifications").insert({
      user_id: st.owner_id,
      type: "missing_service",
      title,
      message: body,
      data: { url: "/dashboard?tab=services" },
    });
    if (error) {
      console.error("missing service notification:", error.message);
      continue;
    }
    await sendPushToUser(st.owner_id, { title: `🚚 ${title}`, body, url: "/dashboard?tab=services", tag: "missing-service" });
    alreadyTold.add(st.owner_id);
    sent++;
  }
  return sent;
}

/** Deletes preview stores that ended without being accepted, with their photos. */
async function removeExpiredPreviews() {
  const db = getServerSupabase();
  const { data } = await db
    .from("store_previews")
    .select("id")
    .is("accepted_at", null)
    .lt("expires_at", new Date().toISOString())
    .limit(100);
  let removed = 0;
  for (const p of data ?? []) {
    try {
      await deletePreviewFiles(p.id as string);
      await db.from("store_previews").delete().eq("id", p.id);
      removed++;
    } catch (e) {
      console.error("remove preview:", e);
    }
  }
  return removed;
}
