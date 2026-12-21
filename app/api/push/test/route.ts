import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { sendPushToUser } from "@/lib/push";

/** Send a test alert to the logged-in seller's devices. */
export async function POST() {
  const { data } = await createServerSupabaseClient().auth.getUser();
  if (!data.user) return NextResponse.json({ error: "Not logged in" }, { status: 401 });

  const sent = await sendPushToUser(data.user.id, {
    title: "🔔 Order alerts are on",
    body: "You'll get a notification like this when a customer places an order.",
    url: "/dashboard?tab=orders",
    tag: "test",
  });
  return NextResponse.json({ sent });
}
