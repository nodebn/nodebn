/** Cookie set when a seller taps "Do this later" in the setup guide. */
export const SETUP_LATER_COOKIE = "nodebn_setup_later";
/** How long "later" lasts before the guide opens again by itself. */
export const SETUP_LATER_DAYS = 3;

export type SetupState = {
  hasWhatsapp: boolean;
  hasPayment: boolean;
  /** At least one active delivery/pickup option: checkout can't finish without one. */
  hasService: boolean;
  hasProduct: boolean;
};

/** A store needs the guide until it can take an order: WhatsApp, a way to pay, a way to get the order, and a product. */
export function needsSetup(s: SetupState) {
  return !s.hasWhatsapp || !s.hasPayment || !s.hasService || !s.hasProduct;
}
