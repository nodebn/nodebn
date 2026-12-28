import { NextRequest, NextResponse } from "next/server";

import { confirmPocketPayment } from "@/lib/online-payments";

export const dynamic = "force-dynamic";

/**
 * Pocket calls this after a payment attempt (GET, with the success
 * indicator). We never trust it alone: confirmPocketPayment checks the
 * indicator against the one saved for this payment and asks Pocket for the
 * status, and the amount has to match.
 */
async function handle(request: NextRequest) {
  const url = new URL(request.url);
  const orderId = url.searchParams.get("order") ?? "";
  const values = Array.from(url.searchParams.entries()).filter(([k]) => k !== "order").map(([, v]) => v);
  if (request.method === "POST") {
    const text = await request.text().catch(() => "");
    try {
      const json = JSON.parse(text);
      if (json && typeof json === "object") values.push(...Object.values(json).filter((v): v is string => typeof v === "string"));
    } catch {
      values.push(...Array.from(new URLSearchParams(text).values()));
    }
  }
  const state = /^[0-9a-f-]{36}$/i.test(orderId) ? await confirmPocketPayment(orderId, values) : null;
  return NextResponse.json({ ok: true, state }, { headers: { "Cache-Control": "no-store" } });
}

export const GET = handle;
export const POST = handle;
