import { unstable_cache } from "next/cache";
import sharp from "sharp";

import { dominantVivid, normalizeHex, readableAccent, UNSET_THEME } from "@/lib/accent";

const STORAGE = "https://ckxmwscmwojfjimhwvij.supabase.co/storage/";

/** Logo colour, worked out once per logo address and then cached. */
const logoColour = unstable_cache(
  async (logoUrl: string): Promise<string | null> => {
    try {
      // Only our own storage, with a timeout and a size cap.
      if (!logoUrl.startsWith(STORAGE) && !(process.env.NEXT_PUBLIC_SUPABASE_URL && logoUrl.startsWith(process.env.NEXT_PUBLIC_SUPABASE_URL + "/storage/"))) return null;
      const res = await fetch(logoUrl, { signal: AbortSignal.timeout(4000), next: { revalidate: 60 * 60 * 24 * 7 } });
      if (!res.ok) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > 5_000_000) return null;
      const { data } = await sharp(buf).resize(48, 48, { fit: "cover" }).flatten({ background: "#ffffff" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      return dominantVivid(data);
    } catch {
      return null;
    }
  },
  ["store-logo-colour-v1"],
  { revalidate: 60 * 60 * 24 * 7 },
);

/**
 * The store's accent colour: the seller's choice, else the main colour of
 * their logo, else null (the neutral look). Always readable with white text.
 */
export async function getStoreAccent(store: { theme_color?: string | null; logo_url?: string | null }) {
  const chosen = normalizeHex(store.theme_color);
  if (chosen && chosen !== UNSET_THEME) return readableAccent(chosen);
  if (store.logo_url) {
    const auto = await logoColour(store.logo_url);
    if (auto) return readableAccent(auto);
  }
  return null;
}
