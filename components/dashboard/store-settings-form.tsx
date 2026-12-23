"use client";

import { useEffect, useState, memo } from "react";
import { STORE_CATEGORIES } from "@/lib/store-categories";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { ExternalLink, Upload } from "lucide-react";
import imageCompression from 'browser-image-compression';

import { ACCENT_PRESETS, normalizeHex, UNSET_THEME } from "@/lib/accent";
import { THEME_CHANGED_EVENT } from "@/components/dashboard/colour-card";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { slugify } from "@/lib/slugify";
import type { DashboardStore } from "@/components/dashboard/types";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = {
  store: DashboardStore;
  ownerId: string;
};

export async function uploadLogo(file: File, storeId: string, kind: "logo" | "cover" = "logo"): Promise<string> {
  const supabase = createBrowserSupabaseClient();

  // Compress the image
  const options = {
    maxSizeMB: 1,
    maxWidthOrHeight: kind === "cover" ? 1600 : 1024,
    useWebWorker: true,
  };
  const compressedFile = await imageCompression(file, options);

  // Generate unique filename
  const fileExt = compressedFile.name.split('.').pop();
  const fileName = `${kind}-${Date.now()}.${fileExt}`;
  const filePath = `${storeId}/${kind}/${fileName}`;

  // Upload to Supabase Storage
  const { error } = await supabase.storage
    .from('product-images')
    .upload(filePath, compressedFile, {
      cacheControl: '3600',
      upsert: false
    });

  if (error) throw new Error(error.message);

  // Get public URL
  const { data: urlData } = supabase.storage
    .from('product-images')
    .getPublicUrl(filePath);

  if (!urlData.publicUrl) throw new Error('Failed to get public URL');

  return urlData.publicUrl;
}

const StoreSettingsForm = memo(function StoreSettingsForm({ store, ownerId }: Props) {
  const router = useRouter();
  const [name, setName] = useState(store.name);
  const [slug, setSlug] = useState(store.slug);
  const [whatsapp, setWhatsapp] = useState(store.whatsapp_number ?? "");
  const [category, setCategory] = useState(store.category ?? "");
  const [showInDiscover, setShowInDiscover] = useState(store.show_in_discover ?? true);

  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(store.cover_url ?? null);
  const [removeCover, setRemoveCover] = useState(false);
  const initialColour = normalizeHex(store.theme_color);
  // "auto" = from the logo (also what the old default colour means).
  const [colour, setColour] = useState<string>(initialColour && initialColour !== UNSET_THEME ? initialColour : "auto");
  // A colour picked on the dashboard card shows here too.
  useEffect(() => {
    const on = (e: Event) => {
      const c = normalizeHex((e as CustomEvent<string>).detail);
      if (c) setColour(c);
    };
    window.addEventListener(THEME_CHANGED_EVENT, on);
    return () => window.removeEventListener(THEME_CHANGED_EVENT, on);
  }, []);
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    const digits = whatsapp.replace(/\D/g, "");
    if (!whatsapp.trim().startsWith('+673') || digits.length !== 10) {
      setError("Enter a valid Brunei WhatsApp number starting with +673 (e.g., +6738881234).");
      return;
    }

    setLoading(true);
    const supabase = createBrowserSupabaseClient();
    const formattedWhatsapp = whatsapp.trim();

    let logoUrl = store.logo_url;
    if (logoFile) {
      try {
        logoUrl = await uploadLogo(logoFile, store.id);
      } catch (uploadErr) {
        setError(uploadErr instanceof Error ? uploadErr.message : "Logo upload failed");
        setLoading(false);
        return;
      }
    }

    let coverUrl: string | null = removeCover ? null : store.cover_url ?? null;
    if (coverFile) {
      try {
        coverUrl = await uploadLogo(coverFile, store.id, "cover");
      } catch (uploadErr) {
        setError(uploadErr instanceof Error ? uploadErr.message : "Cover photo upload failed");
        setLoading(false);
        return;
      }
    }

    const { error: updateError } = await supabase
      .from("stores")
      .update({
        name: name.trim(),
        slug: slug.trim(),
        whatsapp_number: formattedWhatsapp,
        logo_url: logoUrl,
        category: category || null,
        show_in_discover: showInDiscover,
        theme_color: colour === "auto" ? UNSET_THEME : normalizeHex(colour) ?? UNSET_THEME,
        cover_url: coverUrl,
        updated_at: new Date().toISOString(),
      })
      .eq("id", store.id)
      .eq("owner_id", ownerId);

    setLoading(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setSaved(true);
    // Show the new name, logo and WhatsApp number on the storefront right away.
    await fetch(`/api/revalidate?slug=${encodeURIComponent(slug.trim())}`, { method: "POST" }).catch(() => {});
    router.push("?tab=settings");
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Store settings</CardTitle>
        <CardDescription>
          Update how customers see your store and where WhatsApp orders are
          sent.
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4">
          {error ? (
            <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          ) : null}
          {saved ? (
            <p className="text-sm text-muted-foreground" role="status">
              Saved.
            </p>
          ) : null}
          <div className="rounded-lg border bg-muted/30 px-3 py-2 text-sm">
            <span className="text-muted-foreground">Public URL slug: </span>
            <span className="font-mono">{slug}</span>
            <Button variant="link" className="ml-2 h-auto p-0 text-sm" asChild>
              <Link href={`/${slug}`} target="_blank" rel="noreferrer">
                View storefront
                <ExternalLink className="ml-1 inline size-3" aria-hidden />
              </Link>
            </Button>
          </div>
          <div className="space-y-2">
            <Label htmlFor="store-name">Store name</Label>
            <Input
              id="store-name"
              required
              value={name}
              onChange={(e) => {
              setName(e.target.value);
              setSlug(slugify(e.target.value));
            }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="store-whatsapp">WhatsApp number</Label>
            <Input
              id="store-whatsapp"
              required
              type="tel"
              inputMode="tel"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="+6731234567"
            />
            <p className="text-xs text-muted-foreground">
              Must start with +673 for Brunei numbers (e.g., +6738881234). Used for WhatsApp order links.
            </p>
          </div>


            <div className="space-y-2">
              <Label htmlFor="store-logo">Store logo</Label>
            {store.logo_url ? (
              <div className="flex items-center gap-2">
                <Image src={store.logo_url} alt="Store logo" width={48} height={48} className="w-12 h-12 object-cover rounded" />
                <span className="text-sm text-muted-foreground">Current logo</span>
              </div>
            ) : null}
            <div className="flex items-center gap-2">
              <Input
                id="store-logo"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="cursor-pointer"
                onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)}
              />
              <Upload className="size-5 shrink-0 text-muted-foreground" />
            </div>
            <p className="text-xs text-muted-foreground">
              Optional. Upload a logo to display on your storefront.
            </p>
          </div>

          <div className="space-y-2">
            <Label>Store colour</Label>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Store colour">
              <button
                type="button"
                role="radio"
                aria-checked={colour === "auto"}
                onClick={() => setColour("auto")}
                className={`flex h-10 items-center gap-1.5 rounded-full border px-3 text-sm ${colour === "auto" ? "border-foreground ring-2 ring-foreground/20" : "border-input"}`}
              >
                <span className="size-4 rounded-full bg-[conic-gradient(#e11d48,#ea580c,#15803d,#1d4ed8,#7c3aed,#e11d48)]" aria-hidden />
                Auto
              </button>
              {ACCENT_PRESETS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  role="radio"
                  aria-checked={colour === c.hex}
                  aria-label={c.name}
                  title={c.name}
                  onClick={() => setColour(c.hex)}
                  className={`size-10 rounded-full border-2 ${colour === c.hex ? "border-foreground ring-2 ring-foreground/20" : "border-white shadow"}`}
                  style={{ background: c.hex }}
                />
              ))}
              <label
                className={`relative flex h-10 cursor-pointer items-center gap-1.5 overflow-hidden rounded-full border px-3 text-sm ${colour !== "auto" && !ACCENT_PRESETS.some((c) => c.hex === colour) ? "border-foreground ring-2 ring-foreground/20" : "border-input"}`}
              >
                <span className="size-4 rounded-full border" style={{ background: colour === "auto" ? "#ffffff" : colour }} aria-hidden />
                Custom
                <input
                  type="color"
                  aria-label="Custom colour"
                  className="absolute inset-0 cursor-pointer opacity-0"
                  value={colour === "auto" ? "#e11d48" : colour}
                  onChange={(e) => setColour(e.target.value.toLowerCase())}
                />
              </label>
            </div>
            <p className="text-xs text-muted-foreground">
              Used for your store&apos;s buttons, cart and highlights. Auto takes the main colour of your logo (or a neutral black). Very light colours are darkened so text stays readable.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="store-cover">Cover photo</Label>
            {coverPreview && !removeCover ? (
              <div className="relative h-24 w-full overflow-hidden rounded-xl bg-muted sm:h-32">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={coverPreview} alt="Cover photo" className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => {
                    setRemoveCover(true);
                    setCoverFile(null);
                    setCoverPreview(null);
                  }}
                  className="absolute right-2 top-2 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold shadow"
                >
                  Remove
                </button>
              </div>
            ) : null}
            <div className="flex items-center gap-2">
              <Input
                id="store-cover"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="cursor-pointer"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  setCoverFile(f);
                  if (f) {
                    setRemoveCover(false);
                    setCoverPreview(URL.createObjectURL(f));
                  }
                }}
              />
              <Upload className="size-5 shrink-0 text-muted-foreground" />
            </div>
            <p className="text-xs text-muted-foreground">
              Optional. A wide photo shown at the top of your store (like Instagram). Without one, your first product photo is used.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="store-category">What do you sell?</Label>
            <select
              id="store-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Choose a category</option>
              {STORE_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground">Helps shoppers find you on the Discover page.</p>
          </div>

          <label className="flex items-start gap-3 rounded-md border p-3 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4"
              checked={showInDiscover}
              onChange={(e) => setShowInDiscover(e.target.checked)}
            />
            <span>
              <span className="font-medium">Show my store on NodeBN Discover</span>
              <span className="block text-xs text-muted-foreground">
                A public page listing NodeBN stores, so new customers can find you. Turn off to be reachable only by your own link.
              </span>
            </span>
          </label>
        </CardContent>
        <CardFooter>
          <Button type="submit" disabled={loading}>
            {loading ? "Saving…" : "Save changes"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
});

export default StoreSettingsForm;
