import { sendPushToAdmins } from "@/lib/push";

/**
 * Tell NodeBN admins a new store was created. Only the store name is shown
 * on the lock screen; details are on /admin. Never throws.
 */
export async function notifyAdminsNewStore(store: { name: string; slug: string }) {
  try {
    await sendPushToAdmins({
      title: `🆕 New store: ${store.name}`.slice(0, 80),
      body: "Tap to see it in NodeBN Admin.",
      url: "/admin",
      tag: `new-store-${store.slug}`.slice(0, 32),
      icon: "/icons/admin-192.png",
    });
  } catch (error) {
    console.error("notifyAdminsNewStore error:", error);
  }
}
