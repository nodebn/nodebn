import type { Metadata } from "next";

import { HomePage } from "@/components/home/home-page";

export const metadata: Metadata = {
  title: "NodeBN · Your online shop, ready in 5 minutes",
  description:
    "Create your online shop for Brunei in 5 minutes. Customers order in one tap, orders land in your WhatsApp, and payments go to your BIBD, Baiduri, TAIB or Standard Chartered account. Free to start.",
  openGraph: {
    title: "NodeBN · Your online shop, ready in 5 minutes",
    description: "Orders on WhatsApp, payments to your bank. Made for Brunei sellers. Free to start.",
  },
};

export default function Home() {
  return <HomePage />;
}
