import webpush from "web-push";
import { getServerSupabase } from "@/lib/supabase/public";
import { isAdminEmail } from "@/lib/admin-emails";

export type PushPayload = {
  title: string;
  body: string;
  /** Page to open when the notification is tapped. */
  url?: string;
  /** Notifications with the same tag replace each other. */
  tag?: string;
  /** Icon to show; defaults to the NodeBN icon. */
  icon?: string;
};

type VapidKeys = { public_key: string; private_key: string; subject: string };
let cachedKeys: VapidKeys | null = null;

/** The VAPID key pair, stored server-only in the push_config table. */
export async function getVapidKeys(): Promise<VapidKeys | null> {
  if (cachedKeys) return cachedKeys;
  const { data } = await getServerSupabase()
    .from("push_config")
    .select("public_key, private_key, subject")
    .eq("id", 1)
    .maybeSingle();
  cachedKeys = data ?? null;
  return cachedKeys;
}

type SubscriptionRow = { id: string; endpoint: string; p256dh: string; auth: string };

/**
 * Send one notification to a list of devices from `table`.
 * Removes devices that no longer exist. Never throws.
 */
async function sendToSubscriptions(
  table: "push_subscriptions" | "order_push_subscriptions" | "admin_push_subscriptions",
  subs: SubscriptionRow[],
  payload: PushPayload,
): Promise<number> {
  try {
    const keys = await getVapidKeys();
    if (!keys || subs.length === 0) return 0;

    const body = JSON.stringify(payload);
    const results = await Promise.allSettled(
      subs.map((s) =>
        webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          body,
          {
            TTL: 60 * 60 * 24,
            urgency: "high",
            topic: payload.tag?.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) || undefined,
            vapidDetails: { subject: keys.subject, publicKey: keys.public_key, privateKey: keys.private_key },
            timeout: 5000,
          },
        ),
      ),
    );

    const admin = getServerSupabase();
    const expired: string[] = [];
    const delivered: string[] = [];
    results.forEach((r, i) => {
      if (r.status === "fulfilled") delivered.push(subs[i].id);
      else {
        const code = (r.reason as { statusCode?: number })?.statusCode;
        // 404/410: the device unsubscribed or the browser was reset.
        if (code === 404 || code === 410) expired.push(subs[i].id);
        else console.error("Push failed:", code, (r.reason as Error)?.message);
      }
    });

    if (expired.length) await admin.from(table).delete().in("id", expired);
    if (delivered.length && table === "push_subscriptions") {
      await admin
        .from("push_subscriptions")
        .update({ last_success_at: new Date().toISOString() })
        .in("id", delivered);
    }
    return delivered.length;
  } catch (error) {
    console.error("push send error:", error);
    return 0;
  }
}

/**
 * Send a notification to every device a seller turned alerts on for.
 * Never throws: a failed alert must not break checkout.
 * Returns how many devices it reached.
 */
export async function sendPushToUser(userId: string, payload: PushPayload): Promise<number> {
  try {
    const { data: subs } = await getServerSupabase()
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .eq("user_id", userId);
    return sendToSubscriptions("push_subscriptions", subs ?? [], payload);
  } catch (error) {
    console.error("sendPushToUser error:", error);
    return 0;
  }
}

/** Send a notification to the shopper devices following one order. Never throws. */
export async function sendPushToOrder(orderId: string, payload: PushPayload): Promise<number> {
  try {
    const { data: subs } = await getServerSupabase()
      .from("order_push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .eq("order_id", orderId);
    return sendToSubscriptions("order_push_subscriptions", subs ?? [], payload);
  } catch (error) {
    console.error("sendPushToOrder error:", error);
    return 0;
  }
}

/**
 * Send a notification to NodeBN admins' devices. Devices whose account is no
 * longer in ADMIN_EMAILS are skipped (and removed). Never throws.
 */
export async function sendPushToAdmins(payload: PushPayload): Promise<number> {
  try {
    const db = getServerSupabase();
    const { data: subs } = await db
      .from("admin_push_subscriptions")
      .select("id, user_id, endpoint, p256dh, auth");
    if (!subs?.length) return 0;

    const allowed = new Set<string>();
    for (const userId of Array.from(new Set(subs.map((s) => s.user_id as string)))) {
      const { data } = await db.auth.admin.getUserById(userId);
      if (isAdminEmail(data.user?.email)) allowed.add(userId);
    }
    const stale = subs.filter((s) => !allowed.has(s.user_id as string)).map((s) => s.id as string);
    if (stale.length) await db.from("admin_push_subscriptions").delete().in("id", stale);

    return sendToSubscriptions(
      "admin_push_subscriptions",
      subs.filter((s) => allowed.has(s.user_id as string)) as SubscriptionRow[],
      payload,
    );
  } catch (error) {
    console.error("sendPushToAdmins error:", error);
    return 0;
  }
}
