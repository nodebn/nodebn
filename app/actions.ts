// Shared checkout types. Orders are created by app/api/checkout/route.ts.

export interface CustomerDetails {
  name: string;
  address: string;
  notes: string;
  whatsapp: string;
  fulfilmentDate?: string;
  fulfilmentTime?: string;
}
