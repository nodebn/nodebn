import { Banknote, Landmark, MapPin, Truck, Zap } from "lucide-react";

/** Line icon for a delivery option, from its name (same look on every phone, unlike emoji). */
export function DeliveryIcon({ name, className = "size-3.5" }: { name: string; className?: string }) {
  if (/pick|collect|ambil/i.test(name)) return <MapPin className={className} aria-hidden />;
  if (/online|digital|code|email/i.test(name)) return <Zap className={className} aria-hidden />;
  return <Truck className={className} aria-hidden />;
}

export function BankIcon({ className = "size-3.5" }: { className?: string }) {
  return <Landmark className={className} aria-hidden />;
}

export function CashIcon({ className = "size-3.5" }: { className?: string }) {
  return <Banknote className={className} aria-hidden />;
}
