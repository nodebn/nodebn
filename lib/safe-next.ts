/**
 * Where to send someone after logging in: only a page on this site.
 * "/admin" and "/dashboard?tab=orders" pass; "https://x.com", "//x.com",
 * "/\\x.com" and "@x.com" fall back to the dashboard.
 */
export function safeNext(value: string | null | undefined, fallback = "/dashboard"): string {
  if (!value || !/^\/(?![\/\\])/.test(value) || /[\s\x00-\x1f]/.test(value)) return fallback;
  return value;
}
