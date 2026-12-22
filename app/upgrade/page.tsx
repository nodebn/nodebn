import type { Metadata } from "next";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getServerSupabase } from "@/lib/supabase/public";
import { effectivePlanId } from "@/lib/plans";
import { UpgradeManager } from "@/components/dashboard/upgrade-manager";

export const metadata: Metadata = { title: "Plans" };
export const dynamic = "force-dynamic";

/** Public plans page. Signed-in sellers see their plan and payment reference. */
export default async function UpgradePage() {
  const { data } = await createServerSupabaseClient().auth.getUser();
  const user = data.user;

  let subscription: { plan: string; status: string; is_trial?: boolean } = { plan: "free", status: "active" };
  let storeSlug: string | undefined;
  if (user) {
    const admin = getServerSupabase();
    const [{ data: sub }, { data: store }] = await Promise.all([
      admin.from("subscriptions").select("plan, status, end_date, is_trial").eq("user_id", user.id).maybeSingle(),
      admin.from("stores").select("slug").eq("owner_id", user.id).maybeSingle(),
    ]);
    if (sub) subscription = { plan: effectivePlanId(sub), status: sub.status as string, is_trial: Boolean(sub.is_trial) };
    storeSlug = store?.slug ?? undefined;
  }

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-10 dark:bg-gray-950 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <UpgradeManager subscription={subscription} storeSlug={storeSlug} signedOut={!user} />
        {user ? (
          <p className="mt-6 text-center text-sm">
            <a href="/dashboard" className="text-blue-600 hover:underline">Back to your dashboard</a>
          </p>
        ) : null}
      </div>
    </div>
  );
}
