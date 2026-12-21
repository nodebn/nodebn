import type { Metadata } from "next";

/** NodeBN's own icons, used on platform pages and stores without a logo. */
export const DEFAULT_ICONS: Metadata["icons"] = {
  icon: [
    { url: "/favicon.ico", sizes: "any" },
    { url: "/favicon.svg", type: "image/svg+xml" },
  ],
};

/**
 * Browser tab and home-screen icons for a store page.
 * Uses the logo the seller uploaded in their dashboard, if any.
 */
export function storeIcons(logoUrl: string | null | undefined): Metadata["icons"] {
  if (!logoUrl) return DEFAULT_ICONS;
  return {
    icon: [{ url: logoUrl }],
    shortcut: [{ url: logoUrl }],
    apple: [{ url: logoUrl }],
  };
}
