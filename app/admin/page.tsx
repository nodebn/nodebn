import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAdminUser } from "@/lib/admin";
import { getServerSupabase } from "@/lib/supabase/public";
import { AdminSellers, type SellerRow } from "@/components/admin/admin-sellers";
import { AdminBar } from "@/components/admin/admin-bar";
import { AdminPreviews } from "@/components/admin/admin-previews";
import { AdminPayments } from "@/components/admin/admin-payments";

// Installable as its own "NodeBN Admin" app. The manifest holds no data:
// sellers are only loaded below, after the admin check, on every request.
export const metadata: Metadata = {
  title: "Admin · Sellers",
  robots: { index: false, follow: false },
  manifest: "/admin.webmanifest",
  icons: {
    icon: [{ url: "/icons/admin-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/admin-apple-touch-icon.png", sizes: "180x180" }],
  },
  appleWebApp: { capable: true, title: "NodeBN Admin", statusBarStyle: "black" },
};

export const viewport = { themeColor: "#141414" };
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const revalidate = 0;

/** NodeBN admin: see every seller and activate plans. Admins only (ADMIN_EMAILS). */
export default async function AdminPage() {
  const admin = await getAdminUser();
  if (!admin) notFound();

  const db = getServerSupabase();
  const [{ data, error }, { data: storeRows }] = await Promise.all([
    db.rpc("admin_seller_list"),
    db.from("stores").select("owner_id, category, show_in_discover, is_verified"),
  ]);
  if (error) {
    return <p className="p-6 text-red-600">Could not load sellers: {error.message}</p>;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <AdminBar />
      <AdminSellers
        sellers={((data ?? []) as SellerRow[]).map((s) => {
          const st = (storeRows ?? []).find((r) => r.owner_id === s.user_id);
          return { ...s, category: (st?.category as string | null) ?? null, show_in_discover: st ? st.show_in_discover !== false : true, is_verified: st?.is_verified === true };
        })}
      />
      <AdminPreviews />
      <AdminPayments />
    </div>
  );
}
