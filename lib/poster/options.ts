/** Choices for the story poster maker (shared by the page and the server). */

export const POSTER_STYLES = [
  { id: "bold", name: "Bold", hint: "Big photo on your colours" },
  { id: "clean", name: "Clean", hint: "White, simple, premium" },
  { id: "festive", name: "Festive", hint: "Hari Raya or Chinese New Year" },
  { id: "menu", name: "Menu", hint: "Up to 4 products with prices" },
] as const;

export const POSTER_LABELS = [
  { id: "none", text: null },
  { id: "new", text: "NEW!" },
  { id: "preorder", text: "PRE-ORDER NOW" },
  { id: "limited", text: "LIMITED STOCK" },
  { id: "instant", text: "INSTANT DELIVERY" },
  { id: "promo", text: "SPECIAL PRICE" },
  { id: "lunch", text: "ORDER FOR LUNCH" },
] as const;

export const OCCASIONS = [
  { id: "raya", name: "Hari Raya" },
  { id: "cny", name: "Chinese New Year" },
] as const;

/** Free plans: this many downloaded posters per 7 days. */
export const FREE_POSTERS_PER_WEEK = 1;

/** Own label text: short, letters, numbers and simple punctuation only. */
export function cleanLabel(text: string | null | undefined): string | null {
  const t = (text ?? "").replace(/[^A-Za-z0-9\u00C0-\u024F !?&%.,:'+\-/]/g, "").trim().slice(0, 22);
  return t || null;
}
