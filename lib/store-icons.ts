import type { Metadata } from "next";

/** NodeBN's own icons, used on platform pages and stores without a logo. */
export const DEFAULT_ICONS: Metadata["icons"] = {
  icon: [
    { url: "/favicon.ico", sizes: "16x16 32x32 48x48" },
    { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
  ],
  apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
};

/** Square PNG version of a store's logo, made by /api/store-icon. */
export function storeIconUrl(slug: string, size: number) {
  return `/api/store-icon/${encodeURIComponent(slug)}?size=${size}`;
}

/**
 * Browser tab and home-screen icons for a store page.
 * Uses the logo the seller uploaded in their dashboard, if any.
 */
export function storeIcons(logoUrl: string | null | undefined, slug?: string): Metadata["icons"] {
  if (!logoUrl) return DEFAULT_ICONS;
  return {
    icon: [{ url: logoUrl }],
    shortcut: [{ url: logoUrl }],
    // iPhones need a square PNG for the home-screen icon.
    apple: [{ url: slug ? storeIconUrl(slug, 180) : logoUrl, sizes: "180x180" }],
  };
}

/**
 * Metadata that makes "Add to Home Screen" install the store itself:
 * its own name, icon and start page.
 */
export function storeAppMetadata(store: {
  slug: string;
  name: string;
  logo_url?: string | null;
}): Pick<Metadata, "icons" | "manifest" | "appleWebApp"> {
  return {
    icons: storeIcons(store.logo_url, store.slug),
    manifest: `/api/manifest/${encodeURIComponent(store.slug)}`,
    appleWebApp: { capable: true, title: store.name, statusBarStyle: "default" },
  };
}
