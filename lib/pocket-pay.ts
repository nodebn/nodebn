import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";

import { getServerSupabase } from "@/lib/supabase/public";

/**
 * Pocket Pay (ThreeG Media) online payments, per store.
 * API 1.0.6: getNewOrderId → hash → create → shopper pays → callback (GET,
 * with the success indicator) → we confirm with /payments/status.
 * Server only: keys never reach the browser.
 */

export { POCKET_PAY_LABEL, POCKET_PAYMENT_ID, POCKET_EXPIRY_MINUTES } from "@/lib/pocket-constants";

const BASE = {
  test: process.env.POCKET_PAY_TEST_URL || "https://pocket-pay-test.threeg.asia",
  live: "https://pocket-pay.threeg.asia",
} as const;

export type PocketMode = "test" | "live";
export type PocketCreds = { apiKey: string; salt: string; mode: PocketMode };

// ---------------------------------------------------------------- key storage

/**
 * Key for encrypting stored credentials: PAYMENT_KEYS_SECRET if set,
 * otherwise derived from the service role key (server-only secret).
 */
function storageKey() {
  const base = process.env.PAYMENT_KEYS_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base) throw new Error("Payment key storage is not configured");
  return createHmac("sha256", base).update("nodebn-payment-gateway-keys-v1").digest();
}

export function encryptSecret(plain: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", storageKey(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return `v1:${iv.toString("base64")}:${c.getAuthTag().toString("base64")}:${enc.toString("base64")}`;
}

export function decryptSecret(stored: string) {
  const [v, iv, tag, data] = stored.split(":");
  if (v !== "v1" || !iv || !tag || !data) throw new Error("Unreadable stored key");
  const d = createDecipheriv("aes-256-gcm", storageKey(), Buffer.from(iv, "base64"));
  d.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([d.update(Buffer.from(data, "base64")), d.final()]).toString("utf8");
}

export const hashIndicator = (v: string) => createHash("sha256").update(v).digest("hex");

export function sameHash(a: string, b: string) {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length === y.length && timingSafeEqual(x, y);
}

/** The store's Pocket connection, if switched on. */
export async function getStorePocket(storeId: string): Promise<PocketCreds | null> {
  const { data } = await getServerSupabase()
    .from("store_payment_gateways")
    .select("enabled, mode, api_key_enc, salt_enc")
    .eq("store_id", storeId)
    .eq("provider", "pocket")
    .maybeSingle();
  if (!data?.enabled) return null;
  try {
    return { apiKey: decryptSecret(data.api_key_enc), salt: decryptSecret(data.salt_enc), mode: data.mode as PocketMode };
  } catch (e) {
    console.error("Pocket keys unreadable for store", storeId, (e as Error).message);
    return null;
  }
}

/** Is online payment switched on for this store? (No keys loaded.) */
export async function storeHasPocket(storeId: string) {
  const { data } = await getServerSupabase()
    .from("store_payment_gateways")
    .select("enabled")
    .eq("store_id", storeId)
    .eq("provider", "pocket")
    .maybeSingle();
  return Boolean(data?.enabled);
}

// ---------------------------------------------------------------- API calls

export class PocketError extends Error {
  constructor(message: string, public code?: number) {
    super(message);
  }
}

async function call<T>(creds: PocketCreds, path: string, body: Record<string, unknown>): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE[creds.mode]}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ api_key: creds.apiKey, salt: creds.salt, ...body }),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
  } catch (e) {
    throw new PocketError(`Couldn't reach Pocket (${(e as Error).message})`);
  }
  const data = (await res.json().catch(() => null)) as (T & { status?: number; message?: string }) | null;
  // Pocket reports its own result codes in the body as well as the HTTP status.
  const code = typeof data?.status === "number" ? data.status : res.status;
  if (!res.ok || !data || (code !== 200 && code !== 300)) {
    throw new PocketError(`Pocket ${path} failed: ${data?.message || res.statusText || code}`, code);
  }
  return data as T;
}

export async function pocketNewOrderId(creds: PocketCreds): Promise<number> {
  const r = await call<{ new_id: number | string }>(creds, "/payments/getNewOrderId", {});
  const id = Number(r.new_id);
  if (!Number.isSafeInteger(id) || id <= 0) throw new PocketError("Pocket returned no order number");
  return id;
}

type PaymentDetails = {
  orderId: number;
  amountCents: number;
  label: string;
  info: string;
  returnUrl: string;
  callbackUrl: string;
};

/** Creates the payment page. Returns its link and the secret success indicator. */
export async function pocketCreatePayment(creds: PocketCreds, p: PaymentDetails) {
  const common = {
    subamount_1: p.amountCents,
    subamount_1_label: p.label.slice(0, 60),
    order_id: p.orderId,
    order_info: p.info.slice(0, 120),
    order_desc: "Order",
    return_url: p.returnUrl,
    callback_url: p.callbackUrl,
    discount: 0,
  };
  const { hashed_data } = await call<{ hashed_data: string }>(creds, "/payments/hash", common);
  if (!hashed_data) throw new PocketError("Pocket returned no hash");
  const created = await call<{ payment_url: string; success_indicator: string; order_ref?: string; qr?: string }>(creds, "/payments/create", {
    ...common,
    hashed_data,
    subamount_2: 0,
    subamount_3: 0,
    subamount_4: 0,
    subamount_5: 0,
    promo: "",
  });
  const okUrl = process.env.POCKET_PAY_TEST_URL ? /^https?:\/\//.test(created.payment_url ?? "") : /^https:\/\//.test(created.payment_url ?? "");
  if (!created.payment_url || !okUrl || !created.success_indicator) {
    throw new PocketError("Pocket returned no payment link");
  }
  return created;
}

export type PocketStatus = { method?: string; status_id?: number; final_amount?: string; order_ref?: string };

export async function pocketStatus(creds: PocketCreds, orderId: number): Promise<PocketStatus> {
  return call<PocketStatus>(creds, "/payments/status", { order_id: orderId });
}

/**
 * Status codes that mean "paid". Pocket's docs don't list them yet, so they
 * can be set with POCKET_PAID_STATUS_IDS (e.g. "1"); a payment is only
 * accepted when this matches, or when the callback carried the correct
 * secret success indicator, and the amount always has to match.
 */
export function paidStatusIds() {
  return (process.env.POCKET_PAID_STATUS_IDS || "")
    .split(",")
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n));
}
