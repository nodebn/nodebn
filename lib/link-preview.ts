import type { Metadata } from "next";

/** Site address used for absolute links in previews. */
export const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://nodebn.vercel.app").replace(/\/$/, "");

/**
 * Open Graph and Twitter tags, so links shared on WhatsApp, Instagram,
 * Facebook or X show a picture, title and description.
 * `version` changes the image address when the store or product changes, so
 * apps that cache previews fetch the new picture.
 */
export function linkPreview(opts: {
  title: string;
  description: string;
  path: string;
  image: { store?: string; product?: string };
  version?: string | null;
}): Pick<Metadata, "openGraph" | "twitter"> {
  const params = new URLSearchParams();
  if (opts.image.store) params.set("store", opts.image.store);
  if (opts.image.product) params.set("product", opts.image.product);
  const v = opts.version ? Date.parse(opts.version) : NaN;
  if (Number.isFinite(v)) params.set("v", String(Math.floor(v / 1000)));
  const image = `${SITE_URL}/api/og${params.size ? `?${params}` : ""}`;

  return {
    openGraph: {
      type: "website",
      url: `${SITE_URL}${opts.path}`,
      title: opts.title,
      description: opts.description,
      images: [{ url: image, width: 1200, height: 630, alt: opts.title, type: "image/jpeg" }],
    },
    twitter: {
      card: "summary_large_image",
      title: opts.title,
      description: opts.description,
      images: [image],
    },
  };
}
