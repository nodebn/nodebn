import { NextResponse } from "next/server";
import { getPublicSupabase } from "@/lib/supabase/public";
import { storeIconUrl } from "@/lib/store-icons";

/**
 * Web app manifest for one store, so "Add to Home Screen" installs that
 * store as its own app: its name, its logo, opening on its page.
 */
export async function GET(_request: Request, { params }: { params: { slug: string } }) {
  const slug = params.slug.trim().toLowerCase();
  const { data: store } = await getPublicSupabase()
    .from("stores")
    .select("name, slug, description, logo_url, theme_color")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (!store) {
    return NextResponse.json({ error: "Store not found" }, { status: 404 });
  }

  const icons = store.logo_url
    ? [
        { src: storeIconUrl(store.slug, 192), sizes: "192x192", type: "image/png", purpose: "any" },
        { src: storeIconUrl(store.slug, 512), sizes: "512x512", type: "image/png", purpose: "any" },
      ]
    : [
        { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
        { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
        { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ];

  const manifest = {
    id: `/${store.slug}`,
    name: store.name,
    short_name: store.name.length > 12 ? store.name.slice(0, 12).trim() : store.name,
    description: store.description || `Shop ${store.name} on WhatsApp`,
    start_url: `/${store.slug}?source=homescreen`,
    scope: `/${store.slug}`,
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: store.theme_color || "#ffffff",
    icons,
  };

  return new NextResponse(JSON.stringify(manifest), {
    headers: {
      "Content-Type": "application/manifest+json",
      "Cache-Control": "public, max-age=300, s-maxage=3600",
    },
  });
}
