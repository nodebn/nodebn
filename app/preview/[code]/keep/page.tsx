import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { SellerRegistrationForm } from "@/app/seller-register/registration-form";
import { getPreviewByCode, previewState } from "@/lib/previews";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Keep your store", robots: { index: false, follow: false } };

/** Sign up to take over a preview store. */
export default async function KeepPreviewPage({ params }: { params: { code: string } }) {
  const found = await getPreviewByCode(params.code);
  if (!found) notFound();
  if (previewState(found.preview) !== "open") redirect(`/preview/${params.code}`);
  return <SellerRegistrationForm preview={{ code: found.preview.code, name: found.preview.name, products: found.products.length }} />;
}
