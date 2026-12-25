/** Links NodeBN uses for its own pages, so no store can take them. */
const RESERVED = new Set([
  "admin", "api", "auth", "dashboard", "debug", "discover", "legal", "login", "preview", "seller-register",
  "upgrade", "verify-seller", "forgot-password", "reset-password", "complete-invitation", "fonts", "icons",
  "images", "home", "store", "stores", "help", "support", "terms", "privacy", "nodebn",
]);

/** "Kuih Mama!" → "kuih-mama" (the store's link). Safe for the browser too. */
export function slugFromName(name: string) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "store";
  return RESERVED.has(slug) ? `${slug}-shop` : slug;
}
