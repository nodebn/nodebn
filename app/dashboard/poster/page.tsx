import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getServerSupabase } from "@/lib/supabase/public";
import { getStorePlan } from "@/lib/store-plan";
import { showsBranding } from "@/lib/plans";
import { SITE_URL } from "@/lib/link-preview";
import { FREE_POSTERS_PER_WEEK } from "@/lib/poster/options";
import { PosterMaker } from "@/components/poster/poster-maker";

export const metadata: Metadata = { title: "Story posters" };
export const dynamic = "force-dynamic";

/** Make WhatsApp Status / Instagram Story posters of your products. */
export default async function PosterPage({ searchParams }: { searchParams?: { product?: string } }) {
  const supabase = createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/dashboard/poster");

  const { data: store } = await supabase.from("stores").select("id, name, slug").eq("owner_id", user.id).maybeSingle();
  if (!store) redirect("/dashboard");

  const { data: rows } = await supabase
    .from("products")
    .select("name, slug, product_images(url, sort_order)")
    .eq("store_id", store.id)
    .eq("is_active", true)
    .order("sort_order");
  const products = (rows ?? []).map((p) => ({
    name: p.name as string,
    slug: p.slug as string,
    image: [...((p.product_images as { url: string; sort_order: number }[] | null) ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0]?.url ?? null,
  }));

  const free = showsBranding((await getStorePlan(user.id)).plan);
  let freeLeft: number | null = null;
  if (free) {
    const { count } = await getServerSupabase()
      .from("poster_usage")
      .select("id", { count: "exact", head: true })
      .eq("store_id", store.id)
      .gte("created_at", new Date(Date.now() - 7 * 24 * 3600e3).toISOString());
    freeLeft = Math.max(0, FREE_POSTERS_PER_WEEK - (count ?? 0));
  }

  return (
    <PosterMaker
      store={{ name: store.name, slug: store.slug, url: `${SITE_URL}/${store.slug}` }}
      products={products}
      initialProduct={searchParams?.product ?? null}
      freeLeft={freeLeft}
    />
  );
}
