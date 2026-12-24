import { getServerSupabase } from "@/lib/supabase/public";
import { notifyAdminsNewStore } from "@/lib/admin-alerts";
import { slugFromName } from "@/lib/slug-from-name";


/**
 * Creates a seller's store (once) with a link that isn't taken yet
 * ("kuih-mama", then "kuih-mama-2", …), and a Free subscription if the
 * sign-up trigger didn't already make one. Returns the store's slug.
 */
export async function createStoreForOwner(
  ownerId: string,
  storeName: string,
  whatsappNumber?: string | null,
  admin = getServerSupabase(),
): Promise<string | null> {
  const { data: existing } = await admin.from("stores").select("slug").eq("owner_id", ownerId).maybeSingle();
  if (existing?.slug) return existing.slug as string;

  const base = slugFromName(storeName);
  for (let i = 1; i <= 20; i++) {
    const slug = i === 1 ? base : `${base}-${i}`;
    const { data: taken } = await admin.from("stores").select("id").eq("slug", slug).maybeSingle();
    if (taken) continue;
    const { error } = await admin.from("stores").insert({
      owner_id: ownerId,
      name: storeName.trim().slice(0, 60),
      slug,
      whatsapp_number: whatsappNumber || null,
      plan: "free",
      is_active: true,
    });
    if (error) {
      // Someone took the same link a moment ago: try the next one.
      if (/duplicate|unique/i.test(error.message)) continue;
      console.error("create store:", error.message);
      return null;
    }
    const { data: sub } = await admin.from("subscriptions").select("id").eq("user_id", ownerId).limit(1).maybeSingle();
    if (!sub) {
      const { error: subError } = await admin.from("subscriptions").insert({ user_id: ownerId, plan: "free", status: "active" });
      if (subError) console.error("create subscription:", subError.message);
    }
    await notifyAdminsNewStore({ name: storeName.trim(), slug });
    return slug;
  }
  return null;
}
