import { NextRequest, NextResponse } from "next/server";

import { startPocketPayment } from "@/lib/online-payments";

export const dynamic = "force-dynamic";

/** Opens (or reopens) the Pocket payment page for an online-payment order: { orderId } → { url }. */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const orderId = typeof body?.orderId === "string" ? body.orderId : "";
  const result = await startPocketPayment(orderId, new URL(request.url).origin);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status, headers: { "Cache-Control": "no-store" } });
  return NextResponse.json({ url: result.url }, { headers: { "Cache-Control": "no-store" } });
}
