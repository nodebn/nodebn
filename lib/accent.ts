// Store accent colour: always a safe hex, dark enough for white text on it.

/** The column's old default: nobody chose it, so it means "not set". */
export const UNSET_THEME = "#3b82f6";
export const NEUTRAL_ACCENT = "#18181b";

export const ACCENT_PRESETS = [
  { name: "Cherry", hex: "#e11d48" },
  { name: "Orange", hex: "#ea580c" },
  { name: "Gold", hex: "#b45309" },
  { name: "Pandan", hex: "#15803d" },
  { name: "Teal", hex: "#0f766e" },
  { name: "Ocean", hex: "#1d4ed8" },
  { name: "Purple", hex: "#7c3aed" },
  { name: "Pink", hex: "#db2777" },
] as const;

export function normalizeHex(v: string | null | undefined): string | null {
  const s = (v ?? "").trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toLowerCase() : null;
}

const toRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb: number[]) => "#" + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");

function luminance(hex: string) {
  const [r, g, b] = toRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Contrast of white text on this colour (WCAG). */
export function whiteContrast(hex: string) {
  return 1.05 / (luminance(hex) + 0.05);
}

/** Darkens a colour until white text on it is easy to read (4.5:1). */
export function readableAccent(hex: string) {
  let rgb = toRgb(hex);
  for (let i = 0; i < 40 && whiteContrast(toHex(rgb)) < 4.5; i++) rgb = rgb.map((c) => c * 0.93);
  return toHex(rgb);
}

/** Very light tint for backgrounds (badges, chips). */
export function softTint(hex: string, amount = 0.9) {
  return toHex(toRgb(hex).map((c) => c + (255 - c) * amount));
}

/** CSS variables the storefront uses. Only ever built from a validated hex. */
export function accentVars(accent: string | null): Record<string, string> {
  const a = normalizeHex(accent) ?? NEUTRAL_ACCENT;
  return { "--accent": a, "--accent-soft": softTint(a), "--accent-ring": softTint(a, 0.7) };
}

/**
 * Most common vivid colour in an image's pixels (RGB triplets), or null when
 * the image is black, white or grey. Used to pick a colour from the logo.
 */
export function dominantVivid(rgb: Uint8Array | Buffer): string | null {
  const bins = new Map<string, { n: number; r: number; g: number; b: number }>();
  let counted = 0;
  for (let i = 0; i + 2 < rgb.length; i += 3) {
    const r = rgb[i], g = rgb[i + 1], b = rgb[i + 2];
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    counted++;
    if (max < 60 || (max - min) / max < 0.35) continue; // too dark or too grey
    const k = `${r >> 5},${g >> 5},${b >> 5}`;
    const e = bins.get(k) ?? { n: 0, r: 0, g: 0, b: 0 };
    e.n++; e.r += r; e.g += g; e.b += b;
    bins.set(k, e);
  }
  const top = Array.from(bins.values()).sort((x, y) => y.n - x.n)[0];
  // Ignore specks: the colour must cover a fair part of the logo.
  if (!top || top.n < counted * 0.08) return null;
  return toHex([top.r / top.n, top.g / top.n, top.b / top.n]);
}
