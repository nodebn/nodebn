/* eslint-disable @next/next/no-img-element -- these <img> tags are drawn by the poster image engine, not shown in a browser */
import { ImageResponse } from "next/og";
import sharp from "sharp";
import QRCode from "qrcode";
import { interBold, interRegular } from "@/lib/og/fonts";

/**
 * Story posters (1080×1920) for WhatsApp Status and Instagram Stories.
 * Four styles: bold, clean, festive (Hari Raya or Chinese New Year), menu.
 * Colours come from the product photo; text colours are picked for contrast.
 */

export const POSTER_W = 1080;
export const POSTER_H = 1920;

export type PosterStyle = "bold" | "clean" | "festive" | "menu";
export type Occasion = "raya" | "cny";

export type PosterItem = { name: string; subtitle: string | null; price: string | null; photo: string | null };

export type PosterInput = {
  style: PosterStyle;
  occasion: Occasion;
  label: string | null;
  store: { name: string; link: string; url: string; logo: string | null };
  items: PosterItem[]; // one for bold/clean/festive, up to 4 for menu
  branding: boolean; // "Made with NodeBN" on Free plans
};

const fonts = [
  { name: "Inter", data: interRegular, weight: 400 as const, style: "normal" as const },
  { name: "Inter", data: interBold, weight: 800 as const, style: "normal" as const },
];

// ---------- pictures and colours ----------

const STORAGE = `${process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""}/storage/v1/object/public/`;

/** Download a picture from this project's storage only. */
export async function fetchPicture(url: string | null | undefined): Promise<Buffer | null> {
  if (!url || !process.env.NEXT_PUBLIC_SUPABASE_URL || !url.startsWith(STORAGE)) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length > 10 * 1024 * 1024 ? null : buf;
  } catch {
    return null;
  }
}

export async function toDataUri(buf: Buffer, w: number, h: number, fit: "cover" | "contain" = "cover", blur = 0) {
  let img = sharp(buf).rotate().resize(w, h, { fit, background: { r: 0, g: 0, b: 0, alpha: 1 } });
  if (blur) img = img.blur(blur);
  const out = await img.jpeg({ quality: 86 }).toBuffer();
  return `data:image/jpeg;base64,${out.toString("base64")}`;
}

type RGB = [number, number, number];
const hex = ([r, g, b]: RGB) => `#${[r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;

function hsl([r, g, b]: RGB) {
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B);
  const l = (max + min) / 2;
  const s = max === min ? 0 : l > 0.5 ? (max - min) / (2 - max - min) : (max - min) / (max + min);
  return { s, l };
}

/** The photo's main lively colour (ignores near-white, near-black and grey). */
export async function mainColour(buf: Buffer | null, fallback: RGB = [22, 163, 74]): Promise<RGB> {
  if (!buf) return fallback;
  try {
    const { data } = await sharp(buf).resize(48, 48, { fit: "cover" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const buckets = new Map<string, { n: number; sum: RGB }>();
    for (let i = 0; i < data.length; i += 3) {
      const c: RGB = [data[i], data[i + 1], data[i + 2]];
      const key = c.map((v) => v >> 5).join(",");
      const b = buckets.get(key) ?? { n: 0, sum: [0, 0, 0] };
      b.n++;
      b.sum = [b.sum[0] + c[0], b.sum[1] + c[1], b.sum[2] + c[2]];
      buckets.set(key, b);
    }
    let best: { score: number; c: RGB } | null = null;
    buckets.forEach((b) => {
      const c: RGB = [b.sum[0] / b.n, b.sum[1] / b.n, b.sum[2] / b.n];
      const { s, l } = hsl(c);
      const score = b.n * (s + 0.05) * (l > 0.15 && l < 0.8 ? 1 : 0.15);
      if (!best || score > best.score) best = { score, c };
    });
    const found = best as { score: number; c: RGB } | null;
    return found && hsl(found.c).s > 0.18 ? found.c : fallback;
  } catch {
    return fallback;
  }
}

const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const luminance = ([r, g, b]: RGB) => {
  const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const textOn = (bg: RGB) => (luminance(bg) > 0.45 ? "#111111" : "#ffffff");

// ---------- small drawings (instead of emoji) ----------

const svg = (body: string, size = 44) =>
  `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24">${body}</svg>`).toString("base64")}`;
const ICONS: Record<string, (c: string) => string> = {
  bolt: (c) => svg(`<path fill="${c}" d="M13 2 4 14h6l-1 8 9-12h-6z"/>`),
  moon: (c) => svg(`<path fill="${c}" d="M15 3a9 9 0 1 0 6 15A8 8 0 0 1 15 3z"/>`),
  flame: (c) => svg(`<path fill="${c}" d="M12 2s5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 1-3s0 3 2 3c0-4 2-6 2-10z"/>`),
  star: (c) => svg(`<path fill="${c}" d="m12 2 3 7 7 .6-5.3 4.6L18.4 21 12 17.3 5.6 21l1.7-6.8L2 9.6 9 9z"/>`),
};

function Sticker({ text, bg, fg, icon, rotate = -4 }: { text: string; bg: string; fg: string; icon?: string; rotate?: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, background: bg, color: fg, borderRadius: 999, padding: "16px 36px", fontSize: 42, fontWeight: 800, transform: `rotate(${rotate}deg)`, boxShadow: "0 10px 30px rgba(0,0,0,0.25)" }}>
      {icon ? <img src={ICONS[icon](fg)} width={42} height={42} alt="" /> : null}
      <span>{text}</span>
    </div>
  );
}

async function qrUri(url: string) {
  const s = await QRCode.toString(url, { type: "svg", margin: 1, color: { dark: "#111111", light: "#ffffff" } });
  return `data:image/svg+xml;base64,${Buffer.from(s).toString("base64")}`;
}

function Logo({ src, name, size, ring = "#ffffff" }: { src: string | null; name: string; size: number; ring?: string }) {
  return src ? (
    <img src={src} width={size} height={size} style={{ borderRadius: size / 2, objectFit: "cover", border: `4px solid ${ring}`, background: "#fff" }} alt="" />
  ) : (
    <div style={{ width: size, height: size, borderRadius: size / 2, background: "#16a34a", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.45, fontWeight: 800 }}>
      {(name.trim()[0] ?? "N").toUpperCase()}
    </div>
  );
}

function Footer({ input, qr, bg, fg, border }: { input: PosterInput; qr: string; bg: string; fg: string; border?: string }) {
  return (
    <div style={{ position: "absolute", left: 60, right: 60, bottom: 300, display: "flex", alignItems: "center", gap: 26, background: bg, color: fg, borderRadius: 36, padding: "24px 28px", border: border ?? "none", boxShadow: "0 16px 40px rgba(0,0,0,0.12)" }}>
      <Logo src={input.store.logo} name={input.store.name} size={108} />
      <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
        <span style={{ fontSize: 44, fontWeight: 800, lineHeight: 1.1 }}>{clip(input.store.name, 24)}</span>
        <span style={{ fontSize: 28, fontWeight: 800, opacity: 0.85, marginTop: 6 }}>{input.store.link}</span>
        <span style={{ fontSize: 26, opacity: 0.7, marginTop: 4 }}>Order on WhatsApp · scan or tap the link</span>
      </div>
      <img src={qr} width={150} height={150} style={{ borderRadius: 16, background: "#fff", padding: 8 }} alt="" />
    </div>
  );
}

function Made({ show, color }: { show: boolean; color: string }) {
  return show ? (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 250, display: "flex", justifyContent: "center", fontSize: 24, color, opacity: 0.65 }}>Made with NodeBN</div>
  ) : null;
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const titleSize = (s: string, big: number) => (s.length > 26 ? big * 0.62 : s.length > 18 ? big * 0.78 : big);

// ---------- the four styles ----------

export async function renderPoster(input: PosterInput, photos: (Buffer | null)[], logo: Buffer | null) {
  const store = { ...input.store, logo: logo ? await toDataUri(logo, 200, 200, "contain") : null };
  const data = { ...input, store };
  const qr = await qrUri(input.store.url);
  const main = await mainColour(photos[0] ?? logo);
  const item = input.items[0];
  let el: JSX.Element;

  if (input.style === "bold") {
    const photo = photos[0] ? await toDataUri(photos[0], 540, 720) : null;
    const backdrop = photos[0] ? await toDataUri(photos[0], 540, 960, "cover", 30) : null;
    const top = mix(main, [255, 255, 255], 0.15), bottom = mix(main, [0, 0, 0], 0.65);
    el = (
      <div style={{ width: POSTER_W, height: POSTER_H, display: "flex", position: "relative", backgroundImage: `linear-gradient(160deg, ${hex(top)} 0%, ${hex(mix(main, [0, 0, 0], 0.3))} 55%, ${hex(bottom)} 100%)`, color: "#fff", fontFamily: "Inter" }}>
        {backdrop ? <img src={backdrop} width={POSTER_W} height={POSTER_H} style={{ position: "absolute", top: 0, left: 0, opacity: 0.4 }} alt="" /> : null}
        {input.label ? <div style={{ position: "absolute", top: 250, left: 70, display: "flex" }}><Sticker text={input.label} bg="#FFD23F" fg={hex(bottom)} icon="bolt" /></div> : null}
        {photo ? <img src={photo} width={480} height={640} style={{ position: "absolute", top: 370, left: 300, borderRadius: 44, border: "8px solid rgba(255,255,255,0.92)", boxShadow: "0 40px 80px rgba(0,0,0,0.45)", transform: "rotate(2deg)" }} alt="" /> : null}
        <div style={{ position: "absolute", top: 1060, left: 70, right: 70, display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
          <span style={{ fontSize: titleSize(item.name, 112), fontWeight: 800, lineHeight: 1, letterSpacing: -2 }}>{clip(item.name, 40)}</span>
          {item.price ? (
            <div style={{ display: "flex", marginTop: 26, background: "#FFD23F", color: hex(bottom), borderRadius: 28, padding: "14px 34px", fontSize: 72, fontWeight: 800 }}>{item.price}</div>
          ) : null}
          {item.subtitle ? <span style={{ marginTop: 18, fontSize: 34, opacity: 0.9 }}>{clip(item.subtitle, 50)}</span> : null}
        </div>
        <Footer input={data} qr={qr} bg="rgba(255,255,255,0.16)" fg="#fff" border="2px solid rgba(255,255,255,0.28)" />
        <Made show={input.branding} color="#fff" />
      </div>
    );
  } else if (input.style === "clean") {
    const photo = photos[0] ? await toDataUri(photos[0], 920, 560, "contain") : null;
    const accent = luminance(main) > 0.6 ? mix(main, [0, 0, 0], 0.4) : main;
    el = (
      <div style={{ width: POSTER_W, height: POSTER_H, display: "flex", position: "relative", background: "#f6f7f4", color: "#111", fontFamily: "Inter" }}>
        <div style={{ position: "absolute", top: -260, right: -220, width: 760, height: 760, borderRadius: 380, background: hex(mix(accent, [246, 247, 244], 0.85)) }} />
        <div style={{ position: "absolute", bottom: -300, left: -260, width: 700, height: 700, borderRadius: 350, background: hex(mix(accent, [246, 247, 244], 0.9)) }} />
        {input.label ? <span style={{ position: "absolute", top: 250, left: 80, fontSize: 34, fontWeight: 800, letterSpacing: 6, color: hex(mix(accent, [0, 0, 0], 0.25)) }}>{input.label.toUpperCase()}</span> : null}
        {photo ? <img src={photo} width={920} height={560} style={{ position: "absolute", top: 330, left: 80, borderRadius: 48, background: "#000", boxShadow: "0 30px 70px rgba(0,0,0,0.18)" }} alt="" /> : null}
        <div style={{ position: "absolute", top: 960, left: 80, right: 80, display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
          <span style={{ fontSize: titleSize(item.name, 120), fontWeight: 800, lineHeight: 1, letterSpacing: -3 }}>{clip(item.name, 40)}</span>
          {item.subtitle ? <span style={{ marginTop: 14, fontSize: 40, color: "#555" }}>{clip(item.subtitle, 44)}</span> : null}
          {item.price ? (
            <div style={{ display: "flex", marginTop: 40, background: hex(accent), color: textOn(accent), borderRadius: 999, padding: "18px 44px", fontSize: 58, fontWeight: 800 }}>{item.price}</div>
          ) : null}
        </div>
        <Footer input={data} qr={qr} bg="#ffffff" fg="#111" />
        <Made show={input.branding} color="#555" />
      </div>
    );
  } else if (input.style === "festive") {
    const theme = input.occasion === "cny"
      ? { bg: "radial-gradient(circle at 50% 30%, #c8102e 0%, #9a0b22 55%, #5e0613 100%)", gold: "#f4c542", soft: "#ffe8a8", text: "#fff6dc", greeting: "GONG XI FA CAI", icon: "star", ink: "#7a0a1c" }
      : { bg: "radial-gradient(circle at 50% 30%, #14703f 0%, #0b4a2a 55%, #06301b 100%)", gold: "#e9b949", soft: "#f3dfa6", text: "#fff8e6", greeting: "SELAMAT HARI RAYA", icon: "moon", ink: "#0b4a2a" };
    const photo = photos[0] ? await toDataUri(photos[0], 820, 560) : null;
    const pattern = Array.from({ length: 60 }, (_, i) => (
      <div key={i} style={{ position: "absolute", left: (i % 6) * 200 + (Math.floor(i / 6) % 2) * 100 - 40, top: Math.floor(i / 6) * 200 - 40, width: 70, height: 70, transform: "rotate(45deg)", border: `3px solid ${theme.gold}33`, borderRadius: 8 }} />
    ));
    const badge = luminance(main) > 0.55 ? mix(main, [0, 0, 0], 0.35) : main;
    el = (
      <div style={{ width: POSTER_W, height: POSTER_H, display: "flex", position: "relative", backgroundImage: theme.bg, color: theme.text, fontFamily: "Inter" }}>
        {pattern}
        <div style={{ position: "absolute", top: 240, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center" }}>
          <span style={{ fontSize: 36, fontWeight: 800, letterSpacing: 10, color: theme.gold }}>{theme.greeting}</span>
          {input.label ? <div style={{ display: "flex", marginTop: 18 }}><Sticker text={input.label} bg={theme.gold} fg={theme.ink} icon={theme.icon} rotate={-3} /></div> : null}
        </div>
        {photo ? (
          <div style={{ position: "absolute", top: 440, left: 130, width: 820, height: 560, display: "flex", borderRadius: "410px 410px 48px 48px", overflow: "hidden", border: `10px solid ${theme.gold}`, boxShadow: "0 40px 90px rgba(0,0,0,0.5)" }}>
            <img src={photo} width={820} height={560} alt="" />
          </div>
        ) : null}
        <div style={{ position: "absolute", top: 1040, left: 80, right: 80, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
          <span style={{ fontSize: titleSize(item.name, 76), fontWeight: 800, lineHeight: 1.05 }}>{clip(item.name, 48)}</span>
          {item.subtitle ? <span style={{ marginTop: 12, fontSize: 36, color: theme.soft }}>{clip(item.subtitle, 44)}</span> : null}
          {item.price ? (
            <div style={{ display: "flex", marginTop: 22, background: hex(badge), color: textOn(badge), borderRadius: 999, padding: "14px 44px", fontSize: 62, fontWeight: 800, boxShadow: "0 10px 30px rgba(0,0,0,0.3)" }}>{item.price}</div>
          ) : null}
        </div>
        <Footer input={data} qr={qr} bg={theme.text} fg={theme.ink} border={`4px solid ${theme.gold}`} />
        <Made show={input.branding} color={theme.soft} />
      </div>
    );
  } else {
    // menu
    const top = mix(main, [255, 255, 255], 0.1), bottom = mix(main, [0, 0, 0], 0.6);
    const rows = await Promise.all(input.items.slice(0, 4).map(async (it, i) => ({ it, photo: photos[i] ? await toDataUri(photos[i] as Buffer, 210, 210) : null })));
    const ink = hex(mix(main, [0, 0, 0], 0.7));
    el = (
      <div style={{ width: POSTER_W, height: POSTER_H, display: "flex", position: "relative", backgroundImage: `linear-gradient(170deg, ${hex(top)} 0%, ${hex(mix(main, [0, 0, 0], 0.3))} 45%, ${hex(bottom)} 100%)`, color: "#fff", fontFamily: "Inter" }}>
        <div style={{ position: "absolute", top: 230, left: 70, right: 70, display: "flex", alignItems: "center", gap: 26 }}>
          <Logo src={store.logo} name={store.name} size={120} />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 84, fontWeight: 800, lineHeight: 1 }}>{input.label ? clip(input.label, 18) : "Today's menu"}</span>
            <span style={{ fontSize: 34, opacity: 0.9, marginTop: 6 }}>{clip(input.store.name, 30)}</span>
          </div>
        </div>
        <div style={{ position: "absolute", top: 440, left: 60, right: 60, display: "flex", flexDirection: "column", gap: rows.length > 3 ? 22 : 30 }}>
          {rows.map(({ it, photo }, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 28, background: "#fff", borderRadius: 34, padding: 18, boxShadow: "0 14px 30px rgba(0,0,0,0.25)" }}>
              {photo ? <img src={photo} width={rows.length > 3 ? 170 : 200} height={rows.length > 3 ? 170 : 200} style={{ borderRadius: 24 }} alt="" /> : <div style={{ width: 170, height: 170, borderRadius: 24, background: hex(mix(main, [255, 255, 255], 0.8)) }} />}
              <div style={{ display: "flex", flexDirection: "column", flex: 1, color: ink, minWidth: 0 }}>
                <span style={{ fontSize: it.name.length > 18 ? 40 : 50, fontWeight: 800, lineHeight: 1.05 }}>{clip(it.name, 34)}</span>
                {it.subtitle ? <span style={{ fontSize: 28, opacity: 0.75, marginTop: 8 }}>{clip(it.subtitle, 32)}</span> : null}
              </div>
              {it.price ? <div style={{ display: "flex", background: "#ffcf33", color: ink, borderRadius: 22, padding: "12px 20px", fontSize: it.price.length > 12 ? 34 : 44, fontWeight: 800 }}>{it.price}</div> : null}
            </div>
          ))}
        </div>
        <Footer input={data} qr={qr} bg="#ffffff" fg={ink} />
        <Made show={input.branding} color="#fff" />
      </div>
    );
  }

  const png = Buffer.from(await new ImageResponse(el, { width: POSTER_W, height: POSTER_H, fonts }).arrayBuffer());
  return png;
}
