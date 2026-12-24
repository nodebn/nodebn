import type { Metadata } from "next";
import { SITE_URL, linkPreview } from "@/lib/link-preview";
import localFont from "next/font/local";

import { BRAND_DESCRIPTION, BRAND_NAME } from "@/lib/brand";

import "./globals.css";
import { cn } from "@/lib/utils";
import { Providers } from "@/components/providers";
import { DEFAULT_ICONS } from "@/lib/store-icons";
import { Analytics } from "@vercel/analytics/next";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
  preload: true,
  display: "swap",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
  preload: true,
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: BRAND_NAME,
  title: {
    default: BRAND_NAME,
    template: `%s · ${BRAND_NAME}`,
  },
  description: BRAND_DESCRIPTION,
  manifest: '/manifest.json',
  icons: DEFAULT_ICONS,
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: BRAND_NAME,
  },
  ...linkPreview({
    title: "NodeBN · Shop Brunei sellers on WhatsApp",
    description: BRAND_DESCRIPTION,
    path: "/",
    image: {},
  }),
  formatDetection: {
    telephone: false,
  },
  // The apple-mobile-web-app-* tags come from appleWebApp above, so store
  // pages can replace them with the store's own name.
  other: {
    'mobile-web-app-capable': 'yes',
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={cn("font-sans", geistSans.variable)}>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <Providers>
          {children}
        </Providers>
        {/* Page views (no cookies, no personal data). Turn on under Vercel → Analytics. */}
        <Analytics />
      </body>
    </html>
  );
}
