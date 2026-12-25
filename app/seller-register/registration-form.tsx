"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2 } from "lucide-react";

import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { slugFromName } from "@/lib/slug-from-name";

/**
 * Seller sign-up in one step: email, password and store name. The account
 * and store are created together and the seller goes straight to the setup
 * guide; the email is verified afterwards from the link we send.
 */
export function SellerRegistrationForm({ preview }: { preview?: { code: string; name: string; products: number } } = {}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [storeName, setStoreName] = useState(preview?.name ?? "");
  const [whatsapp, setWhatsapp] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ text: string; signIn?: boolean } | null>(null);

  const slug = storeName.trim() ? slugFromName(storeName) : "yourshop";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.includes("@")) return setError({ text: "Please enter a valid email address." });
    if (password.length < 8) return setError({ text: "Password must be at least 8 characters long." });
    if (storeName.trim().length < 2) return setError({ text: "Please enter your store name." });
    const waDigits = whatsapp.replace(/\D/g, "");
    if (waDigits.length !== 7) return setError({ text: "Enter your 7-digit WhatsApp number, e.g. 8123456." });

    setLoading(true);
    try {
      const res = await fetch("/api/seller-register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password, storeName: storeName.trim(), whatsappNumber: "+673" + whatsapp.replace(/\D/g, ""), previewCode: preview?.code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError({ text: data.error || "Could not create your store. Please try again.", signIn: data.code === "email_taken" });
        setLoading(false);
        return;
      }
      // Signed in straight away, then on to the setup guide.
      const { error: signInError } = await createBrowserSupabaseClient().auth.signInWithPassword({ email: email.trim(), password });
      if (signInError) {
        router.replace("/login?message=" + encodeURIComponent("Your store is ready. Please sign in."));
        return;
      }
      router.replace("/dashboard");
    } catch {
      setError({ text: "Could not create your store. Please check your connection and try again." });
      setLoading(false);
    }
  }

  const field = "h-12 w-full rounded-xl border border-white/15 bg-white/[0.06] px-4 text-base text-white outline-none transition placeholder:text-white/35 focus:border-[#25D366] focus:bg-white/[0.08]";

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#07080d] text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(520px_380px_at_80%_0%,rgba(37,211,102,.22),transparent_62%),radial-gradient(420px_300px_at_0%_100%,rgba(56,189,248,.10),transparent_60%)]" />
      <div className="relative mx-auto flex min-h-screen w-full max-w-md flex-col px-5 pb-10 pt-6">
        <Link href="/?home=1" className="inline-flex w-fit" aria-label="NodeBN home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/home/logo-white.png" alt="NodeBN" width={432} height={115} className="h-6 w-auto" />
        </Link>

        <div className="mt-10">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1.5 text-xs font-bold">🇧🇳 Free to start · 14-day Pro trial</span>
          {preview ? (
            <>
              <h1 className="mt-4 text-[34px] font-black leading-[1.05] tracking-tight">
                Keep your store
                <br />
                <span className="bg-gradient-to-r from-[#bbf7d0] to-[#25D366] bg-clip-text text-transparent">{preview.name}</span>
              </h1>
              <p className="mt-3 text-[15px] leading-relaxed text-white/70">
                Your {preview.products} product{preview.products === 1 ? "" : "s"} are ready. Add your WhatsApp and email, then a short guide helps you add your bank and delivery.
              </p>
            </>
          ) : (
            <>
              <h1 className="mt-4 text-[34px] font-black leading-[1.05] tracking-tight">
                Create your store
                <br />
                <span className="bg-gradient-to-r from-[#bbf7d0] to-[#25D366] bg-clip-text text-transparent">in under a minute.</span>
              </h1>
              <p className="mt-3 text-[15px] leading-relaxed text-white/70">Then a short guide helps you add your bank, delivery and first product.</p>
            </>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
          <div>
            <label htmlFor="store-name" className="mb-1.5 block text-sm font-semibold text-white/85">Store name</label>
            <input id="store-name" className={field} placeholder="e.g. Kuih Mama" value={storeName} onChange={(e) => setStoreName(e.target.value)} autoComplete="organization" maxLength={60} required />
            <p className="mt-1.5 text-xs text-white/50">
              Your link: <span className="font-semibold text-[#86efac]">nodebn.vercel.app/{slug}</span>
            </p>
          </div>
          <div>
            <label htmlFor="whatsapp" className="mb-1.5 block text-sm font-semibold text-white/85">WhatsApp number</label>
            <div className="flex h-12 overflow-hidden rounded-xl border border-white/15 bg-white/[0.06] transition focus-within:border-[#25D366] focus-within:bg-white/[0.08]">
              <span className="flex items-center gap-1.5 border-r border-white/15 px-3 text-base text-white/70" aria-hidden>🇧🇳 +673</span>
              <input
                id="whatsapp"
                type="tel"
                inputMode="numeric"
                className="h-full min-w-0 flex-1 bg-transparent px-3 text-base text-white outline-none placeholder:text-white/35"
                placeholder="8123456"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value.replace(/[^\d ]/g, "").slice(0, 8))}
                autoComplete="tel-national"
                required
              />
            </div>
            <p className="mt-1.5 text-xs text-white/50">Customers&apos; orders are sent to this number.</p>
          </div>
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-white/85">Email</label>
            <input id="email" type="email" inputMode="email" className={field} placeholder="you@email.com" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" autoCapitalize="none" required />
          </div>
          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm font-semibold text-white/85">Password</label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                className={`${field} pr-12`}
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-1.5 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-lg text-white/60"
              >
                {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
              </button>
            </div>
          </div>

          {error ? (
            <div role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
              {error.text}{" "}
              {error.signIn ? (
                <Link href="/login" className="font-bold text-white underline">
                  Sign in
                </Link>
              ) : null}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#25D366] text-base font-extrabold text-[#04140a] shadow-[0_12px_32px_rgba(37,211,102,.32)] transition active:scale-[0.98] disabled:opacity-70"
          >
            {loading ? (
              <>
                <Loader2 className="size-5 animate-spin" /> Creating your store…
              </>
            ) : (
              preview ? "Keep my store →" : "Create my store →"
            )}
          </button>
          <p className="text-center text-xs leading-relaxed text-white/45">
            By creating a store you agree to our{" "}
            <Link href="/legal/terms-of-service" className="underline">Terms</Link> and{" "}
            <Link href="/legal/privacy-policy" className="underline">Privacy Policy</Link>.
          </p>
        </form>

        <p className="mt-8 text-center text-sm text-white/65">
          Already selling on NodeBN?{" "}
          <Link href="/login" className="font-bold text-white underline-offset-2 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
