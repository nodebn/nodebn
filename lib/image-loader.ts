// Images are resized by our own route (/api/img) instead of Vercel's image
// optimiser, whose free monthly quota runs out ("402 Payment required").
// The results are cached on Vercel's network for a year, so each size of a
// photo is made only once.
export default function imageLoader({ src, width, quality }: { src: string; width: number; quality?: number }) {
  if (src.startsWith("/")) return src; // our own static files
  return `/api/img?url=${encodeURIComponent(src)}&w=${width}&q=${quality || 75}`;
}
