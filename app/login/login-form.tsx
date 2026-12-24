"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Loader2 } from "lucide-react";

import { safeNext } from "@/lib/safe-next";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

const NOTICES = [
  "Your store is ready. Please sign in.",
  "Account created successfully! Please sign in.",
  "Password reset successful! Please sign in with your new password.",
];

/** Plain-language version of the sign-in errors sellers actually see. */
function friendlyError(message: string) {
  if (/invalid login credentials/i.test(message)) return "Wrong email or password. Please try again.";
  if (/email not confirmed/i.test(message)) return "Please verify your email first. Check your inbox for the link we sent.";
  if (/rate limit|too many/i.test(message)) return "Too many tries. Please wait a minute and try again.";
  if (/fetch|network/i.test(message)) return "Could not connect. Please check your internet and try again.";
  return message;
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Only NodeBN pages: "/admin" yes, "https://other.site" or "//other.site" no.
  const next = safeNext(searchParams.get("next"));
  // Only NodeBN's own messages, so a link can't put made-up text on this page.
  const notice = NOTICES.find((m) => m === searchParams.get("message")) ?? null;
  const authError = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(authError ? "Sign-in link didn't work. Please sign in again." : null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.includes("@")) return setError("Please enter your email address.");
    if (!password) return setError("Please enter your password.");
    setLoading(true);
    try {
      const { error: signInError } = await createBrowserSupabaseClient().auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError) {
        setError(friendlyError(signInError.message));
        setLoading(false);
        return;
      }
      router.replace(next);
      router.refresh();
    } catch {
      setError("Could not connect. Please check your internet and try again.");
      setLoading(false);
    }
  }

  const field =
    "h-12 w-full rounded-xl border border-white/15 bg-white/[0.06] px-4 text-base text-white outline-none transition placeholder:text-white/35 focus:border-[#25D366] focus:bg-white/[0.08]";
  const toAdmin = next.startsWith("/admin");

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#07080d] text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(520px_380px_at_80%_0%,rgba(37,211,102,.22),transparent_62%),radial-gradient(420px_300px_at_0%_100%,rgba(56,189,248,.10),transparent_60%)]" />
      <div className="relative mx-auto flex min-h-screen w-full max-w-md flex-col px-5 pb-10 pt-6">
        <Link href="/?home=1" className="inline-flex w-fit" aria-label="NodeBN home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/home/logo-white.png" alt="NodeBN" width={432} height={115} className="h-6 w-auto" />
        </Link>

        <div className="mt-12">
          <h1 className="text-[34px] font-black leading-[1.05] tracking-tight">
            Welcome back
            <span className="text-[#25D366]">.</span>
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-white/70">
            {toAdmin ? "Sign in to the NodeBN admin." : "Sign in to see your orders and manage your store."}
          </p>
        </div>

        {notice ? (
          <div role="status" className="mt-6 rounded-xl border border-[#25D366]/30 bg-[#25D366]/10 px-4 py-3 text-sm text-[#bbf7d0]">
            {notice}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-white/85">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              className={field}
              placeholder="you@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              autoCapitalize="none"
              required
            />
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="password" className="text-sm font-semibold text-white/85">Password</label>
              <Link href="/forgot-password" className="text-sm font-semibold text-[#86efac] hover:underline">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                className={`${field} pr-12`}
                placeholder="Your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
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
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#25D366] text-base font-extrabold text-[#04140a] shadow-[0_12px_32px_rgba(37,211,102,.32)] transition active:scale-[0.98] disabled:opacity-70"
          >
            {loading ? (
              <>
                <Loader2 className="size-5 animate-spin" /> Signing in…
              </>
            ) : (
              "Sign in"
            )}
          </button>
        </form>

        <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-center">
          <p className="text-sm text-white/70">New to NodeBN?</p>
          <Link href="/seller-register" className="mt-1 inline-block text-[15px] font-extrabold text-[#25D366] hover:underline">
            Create your store free →
          </Link>
        </div>

        <p className="mt-auto pt-10 text-center text-xs text-white/40">
          <Link href="/legal/terms-of-service" className="hover:underline">Terms</Link> ·{" "}
          <Link href="/legal/privacy-policy" className="hover:underline">Privacy</Link> ·{" "}
          <Link href="/?home=1" className="hover:underline">Home</Link>
        </p>
      </div>
    </div>
  );
}
