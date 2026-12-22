import { revalidatePath } from "next/cache";

/**
 * Rebuild a store's cached pages on their next visit (after a seller edit,
 * a new order or an order change).
 *
 * Tested forms (Next.js 14): revalidatePath('/<slug>') refreshes the store
 * page; the route patterns refresh product and category pages. The earlier
 * revalidatePath('/<slug>', 'layout') matched nothing, because store pages
 * have no layout file. The patterns cover every store's product and category
 * pages, which is fine at NodeBN's size: each just rebuilds on its next visit.
 */
export function refreshStorePages(slug: string) {
  revalidatePath(`/${slug}`);
  revalidatePath("/[slug]/[productSlug]", "page");
  revalidatePath("/[slug]/categories/[category]", "page");
}
