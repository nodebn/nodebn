import { NextResponse } from "next/server";
import { getVapidKeys } from "@/lib/push";

/** Public key browsers need to subscribe to push. Safe to share. */
export async function GET() {
  const keys = await getVapidKeys();
  if (!keys) return NextResponse.json({ error: "Push not configured" }, { status: 503 });
  return NextResponse.json({ publicKey: keys.public_key });
}
