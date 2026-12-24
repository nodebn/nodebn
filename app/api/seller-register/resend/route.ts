import { randomBytes } from "crypto";
import { NextResponse } from "next/server";

import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getServerSupabase } from "@/lib/supabase/public";
import { sendVerificationEmail } from "@/lib/seller-verification-email";

export const dynamic = "force-dynamic";
const WEEK = 7 * 24 * 60 * 60 * 1000;

/** Sends the logged-in seller a fresh "verify your email" link (at most every 2 minutes). */
export async function POST() {
  const { data: auth } = await createServerSupabaseClient().auth.getUser();
  const user = auth.user;
  if (!user?.email) return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  if (user.user_metadata?.nodebn_email_verified !== false) return NextResponse.json({ ok: true, alreadyVerified: true });

  const admin = getServerSupabase();
  const { data: last } = await admin
    .from("seller_verification_tokens")
    .select("expires_at")
    .eq("user_id", user.id)
    .order("expires_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (last?.expires_at && new Date(last.expires_at).getTime() - WEEK > Date.now() - 2 * 60 * 1000) {
    return NextResponse.json({ error: "We just sent one. Please check your inbox and spam folder." }, { status: 429 });
  }

  await admin.from("seller_verification_tokens").delete().eq("user_id", user.id);
  const token = randomBytes(16).toString("base64url");
  const { error } = await admin.from("seller_verification_tokens").insert({ email: user.email, token, expires_at: new Date(Date.now() + WEEK).toISOString(), user_id: user.id });
  if (error) return NextResponse.json({ error: "Could not send the email. Please try again." }, { status: 500 });
  try {
    await sendVerificationEmail(user.email, token, String(user.user_metadata?.store_name ?? "your store"));
  } catch {
    return NextResponse.json({ error: "Could not send the email. Please try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
