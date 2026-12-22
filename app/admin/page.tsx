import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAdminUser } from "@/lib/admin";
import { getServerSupabase } from "@/lib/supabase/public";
import { AdminSellers, type SellerRow } from "@/components/admin/admin-sellers";

export const metadata: Metadata = { title: "Admin · Sellers", robots: { index: false } };
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const revalidate = 0;

/** NodeBN admin: see every seller and activate plans. Admins only (ADMIN_EMAILS). */
export default async function AdminPage() {
  const admin = await getAdminUser();
  if (!admin) notFound();

  const { data, error } = await getServerSupabase().rpc("admin_seller_list");
  if (error) {
    return <p className="p-6 text-red-600">Could not load sellers: {error.message}</p>;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <AdminSellers sellers={(data ?? []) as SellerRow[]} />
    </div>
  );
}
