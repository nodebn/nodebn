import { createServerSupabaseClient } from "@/lib/supabase/server";

import { isAdminEmail } from "@/lib/admin-emails";

export { isAdminEmail };

/** The signed-in user if they are an admin, otherwise null. */
export async function getAdminUser() {
  const { data } = await createServerSupabaseClient().auth.getUser();
  const user = data.user;
  return user && isAdminEmail(user.email) ? user : null;
}
