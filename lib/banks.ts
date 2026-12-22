// Payment methods sellers can offer, and their logos. Shared by the Payments
// tab and the setup guide.

export const CASH_ON_DELIVERY = "Cash Upon Delivery";

export const BANK_LOGOS: Record<string, string> = {
  'Baiduri Bank': '/images/banks/baiduri.svg',
  'Bank Islam Brunei Darussalam': '/images/banks/bibd.jpg',
  'Standard Chartered Brunei': '/images/banks/scb.png',
  'TAIB': '/images/banks/taib.png',
  'BIBD VCARD': '/images/banks/bibd-vcard.jpg',
  'Cash Upon Delivery': '/images/banks/cod.png',
};

export const BRUNEI_BANKS = [
  'Baiduri Bank',
  'Bank Islam Brunei Darussalam',
  'Standard Chartered Brunei',
  'TAIB',
  'BIBD VCARD',
  'Cash Upon Delivery',
];

/** Name shown for the account field (BIBD VCard uses a phone number). */
export function accountLabel(bank: string) {
  return bank === "BIBD VCARD" ? "Phone number" : "Account number";
}
