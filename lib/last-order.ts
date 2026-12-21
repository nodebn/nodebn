// Remembers a shopper's most recent order per store on this device, so the
// store can offer order updates when they come back from WhatsApp.

/** Short order number, as shown to sellers in the dashboard: #A1B2C3D4. */
export function orderNumber(orderId: string) {
  return `#${orderId.slice(-8).toUpperCase()}`;
}

export type LastOrder = { orderId: string; placedAt: number; state: "new" | "following" | "dismissed" };

const key = (storeId: string) => `nodebn:last-order:${storeId}`;
const MAX_AGE_MS = 48 * 60 * 60 * 1000;
export const LAST_ORDER_EVENT = "nodebn:last-order";

export function getLastOrder(storeId: string): LastOrder | null {
  try {
    const raw = localStorage.getItem(key(storeId));
    if (!raw) return null;
    const o = JSON.parse(raw) as LastOrder;
    if (!o.orderId || Date.now() - o.placedAt > MAX_AGE_MS) return null;
    return o;
  } catch {
    return null;
  }
}

export function saveLastOrder(storeId: string, orderId: string) {
  try {
    localStorage.setItem(key(storeId), JSON.stringify({ orderId, placedAt: Date.now(), state: "new" }));
    window.dispatchEvent(new Event(LAST_ORDER_EVENT));
  } catch {
    /* storage unavailable (private mode): no prompt */
  }
}

export function setLastOrderState(storeId: string, state: LastOrder["state"]) {
  const o = getLastOrder(storeId);
  if (!o) return;
  localStorage.setItem(key(storeId), JSON.stringify({ ...o, state }));
  window.dispatchEvent(new Event(LAST_ORDER_EVENT));
}

/** True while the "get notified about your order" prompt should show. */
export function hasOrderPrompt(storeId: string) {
  return getLastOrder(storeId)?.state === "new";
}

// Once a shopper says yes to updates at a store, later orders there are
// followed automatically on this device.
const followKey = (storeId: string) => `nodebn:order-updates:${storeId}`;

export function rememberFollowing(storeId: string) {
  try {
    localStorage.setItem(followKey(storeId), "on");
  } catch {
    /* ignore */
  }
}

export function isFollowingStore(storeId: string) {
  try {
    return localStorage.getItem(followKey(storeId)) === "on";
  } catch {
    return false;
  }
}
