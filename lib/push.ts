import webpush from "web-push";
import { getServerSupabase } from "@/lib/supabase/public";

export type PushPayload = {
  title: string;
  body: string;
  /** Page to open when the notification is tapped. */
  url?: string;
  /** Notifications with the same tag replace each other. */
  tag?: string;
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

/**
 * Send a notification to every device a user turned alerts on for.
 * Never throws: a failed alert must not break checkout.
 * Returns how many devices it reached.
 */
export async function sendPushToUser(userId: string, payload: PushPayload): Promise<number> {
  try {
    const keys = await getVapidKeys();
    if (!keys) return 0;

    const admin = getServerSupabase();
    const { data: subs } = await admin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .eq("user_id", userId);
    if (!subs || subs.length === 0) return 0;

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

    if (expired.length) await admin.from("push_subscriptions").delete().in("id", expired);
    if (delivered.length) {
      await admin
        .from("push_subscriptions")
        .update({ last_success_at: new Date().toISOString() })
        .in("id", delivered);
    }
    return delivered.length;
  } catch (error) {
    console.error("sendPushToUser error:", error);
    return 0;
  }
}
