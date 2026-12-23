/**
 * Order dates: which dates and times customers can choose for products with
 * fulfilment scheduling. Shared by the seller's settings card, the checkout
 * and the server check, so all three always agree. Times are Brunei (UTC+8).
 */

export type FulfilmentSettings = {
  /** Customers can only choose the seller's dates. Off: any date from today. */
  enabled: boolean;
  /** YYYY-MM-DD, sorted. */
  dates: string[];
  /** HH:MM, sorted. Empty: DEFAULT_SLOTS. */
  slots: string[];
  /** Orders for a date close this many days before it (0 = same day). */
  cutoffDays: number;
  /** …at this time (HH:MM). Null: end of that day. */
  cutoffTime: string | null;
};

export const DEFAULT_SLOTS = ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00", "20:00"];

/** Slots a seller can choose from: 7:00 am to 10:00 pm, every 30 minutes. */
export const SLOT_CHOICES = Array.from({ length: 31 }, (_, i) => {
  const m = 7 * 60 + i * 30;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
});

export const EMPTY_SETTINGS: FulfilmentSettings = { enabled: false, dates: [], slots: [], cutoffDays: 0, cutoffTime: null };

const BRUNEI_OFFSET = 8 * 3600e3;
const DAY = 24 * 3600e3;

/** Today's date in Brunei, YYYY-MM-DD. */
export function bruneiToday(now = Date.now()) {
  return new Date(now + BRUNEI_OFFSET).toISOString().slice(0, 10);
}

/** Add days to a YYYY-MM-DD date. */
export function addDays(date: string, days: number) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

/** The moment orders for `date` close (ms), in Brunei time. */
function closesAt(date: string, s: FulfilmentSettings) {
  const day = addDays(date, -Math.max(0, s.cutoffDays));
  const time = s.cutoffTime ?? "24:00";
  const [h, m] = time.split(":").map(Number);
  return Date.parse(`${day}T00:00:00Z`) - BRUNEI_OFFSET + (h * 60 + m) * 60e3;
}

/** Dates customers can still choose now. Only for sellers using their own dates. */
export function openDates(s: FulfilmentSettings, now = Date.now()) {
  const today = bruneiToday(now);
  return s.dates.filter((d) => d >= today && now < closesAt(d, s));
}

export function timeSlots(s: FulfilmentSettings) {
  return s.slots.length ? s.slots : DEFAULT_SLOTS;
}

/** Why a chosen date/time isn't allowed, or null when it is. */
export function checkChoice(s: FulfilmentSettings, date: string | undefined, time: string | undefined, now = Date.now()): string | null {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return "Please choose a date for your order.";
  if (!time || !timeSlots(s).includes(time)) return "Please choose one of the store's times.";
  if (s.enabled) {
    if (!openDates(s, now).includes(date)) return "That date is no longer open for orders. Please choose another date.";
  } else if (date < bruneiToday(now)) {
    return "Please choose a date from today onwards.";
  }
  return null;
}

/** "Sat 28 Dec" */
export function dateLabel(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

/** "13:30" → "1:30 PM" */
export function slotLabel(slot: string) {
  const [h, m] = slot.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** Turn a database row into settings (tolerates missing columns). */
export function fromRow(row: Record<string, unknown> | null | undefined): FulfilmentSettings {
  if (!row) return EMPTY_SETTINGS;
  const time = typeof row.cutoff_time === "string" ? row.cutoff_time.slice(0, 5) : null;
  return {
    enabled: Boolean(row.calendar_enabled),
    dates: (Array.isArray(row.available_dates) ? (row.available_dates as string[]) : []).map((d) => String(d).slice(0, 10)).sort(),
    slots: (Array.isArray(row.time_slots) ? (row.time_slots as string[]) : []).filter((t) => SLOT_CHOICES.includes(t)).sort(),
    cutoffDays: typeof row.cutoff_days === "number" ? row.cutoff_days : 0,
    cutoffTime: time,
  };
}
