import { createServerSupabaseClient } from "@/lib/supabase/server";

/**
 * NodeBN admins are listed in the ADMIN_EMAILS environment variable
 * (comma-separated, set in Vercel). With it unset, nobody is an admin.
 */
export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const list = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.trim().toLowerCase());
}

/** The signed-in user if they are an admin, otherwise null. */
export async function getAdminUser() {
  const { data } = await createServerSupabaseClient().auth.getUser();
  const user = data.user;
  return user && isAdminEmail(user.email) ? user : null;
}
