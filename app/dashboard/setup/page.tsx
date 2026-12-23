import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { SetupGuide } from "@/components/dashboard/setup-guide";

export const metadata: Metadata = { title: "Set up your store" };
export const dynamic = "force-dynamic";

/** Step-by-step setup for stores that can't take orders yet. */
export default async function SetupPage() {
  const supabase = createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/dashboard/setup");

  const { data: store } = await supabase
    .from("stores")
    .select("id, name, slug, whatsapp_number, logo_url")
    .eq("owner_id", user.id)
    .maybeSingle();
  if (!store) redirect("/dashboard");

  const [{ count: payments }, { count: products }, { count: services }] = await Promise.all([
    supabase.from("payments").select("id", { count: "exact", head: true }).eq("store_id", store.id).eq("is_active", true),
    supabase.from("products").select("id", { count: "exact", head: true }).eq("store_id", store.id),
    supabase.from("services").select("id", { count: "exact", head: true }).eq("store_id", store.id).eq("is_active", true),
  ]);

  return (
    <SetupGuide
      store={{
        id: store.id,
        name: store.name,
        slug: store.slug,
        whatsapp: store.whatsapp_number ?? "",
        logoUrl: store.logo_url ?? null,
      }}
      hasPayment={(payments ?? 0) > 0}
      hasService={(services ?? 0) > 0}
      productsCount={products ?? 0}
    />
  );
}
