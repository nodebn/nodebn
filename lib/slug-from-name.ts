/** "Kuih Mama!" → "kuih-mama" (the store's link). Safe for the browser too. */
export function slugFromName(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "store";
}
