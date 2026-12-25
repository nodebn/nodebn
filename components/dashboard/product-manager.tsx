"use client";

import { useEffect, useMemo, useRef, useState, memo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Pencil, Plus, Trash2, ImagePlus, Loader2, Search } from "lucide-react";
import Image from 'next/image';

import imageCompression from 'browser-image-compression';

import { BRAND_NAME } from "@/lib/brand";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { formatMoney, parseDollarsToCents } from "@/lib/format";
import {
  PRODUCT_IMAGES_BUCKET,
  storagePathFromPublicUrl,
} from "@/lib/storage";
import { slugify } from "@/lib/slugify";
import type { DashboardProduct, ProductImageRow, ProductVariant, DashboardCategory } from "@/components/dashboard/types";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { planLimits as limitsFor } from "@/lib/plans";

type Props = {
  storeId: string;
  storeSlug: string;
  plan: string;
  initialProducts: DashboardProduct[];
  categories: DashboardCategory[];
  onCategoriesChange: () => void;
  subscription?: { plan: string; status: string };
  productsCount: number;
};

function normalizeImages(raw: unknown): ProductImageRow[] {
  if (!raw || !Array.isArray(raw)) return [];
  return raw
    .map((row) => {
      if (!row || typeof row !== "object") return null;
      const r = row as Record<string, unknown>;
      if (typeof r.id !== "string" || typeof r.url !== "string") return null;
      return {
        id: r.id,
        url: r.url,
        sort_order: typeof r.sort_order === "number" ? r.sort_order : 0,
        variant_id: typeof r.variant_id === "string" ? r.variant_id : null,
      };
    })
    .filter(Boolean) as ProductImageRow[];
}

function normalizeVariants(raw: unknown): ProductVariant[] {
  if (!raw || !Array.isArray(raw)) return [];
  return raw
    .map((row) => {
      if (!row || typeof row !== "object") return null;
      const r = row as Record<string, unknown>;
      if (typeof r.id !== "string" || typeof r.product_id !== "string" || typeof r.name !== "string") return null;
      return {
        id: r.id,
        product_id: r.product_id,
        name: r.name,
        price_cents: r.price_cents as number,
        stock_quantity: (r.stock_quantity as number | null) ?? null,
        is_active: Boolean(r.is_active),
      };
    })
    .filter(Boolean) as ProductVariant[];
}

function normalizeProduct(row: Record<string, unknown>): DashboardProduct {
  return {
    id: row.id as string,
    store_id: row.store_id as string,
    name: row.name as string,
    slug: row.slug as string,
    description: (row.description as string | null) ?? null,
    price_cents: row.price_cents as number,
    currency: (row.currency as string) || "BND",
    stock_quantity: (row.stock_quantity as number | null) ?? null,
    is_active: Boolean(row.is_active),
    category_id: row.category_id as string | null,
    sort_order: (row.sort_order as number) || 0,
    created_at: row.created_at as string,
    badge_text: (row.badge_text as string) || null,
    badge_style: (row.badge_style as string) || "neutral",
    enable_fulfilment_scheduling: Boolean(row.enable_fulfilment_scheduling),
    product_images: normalizeImages(row.product_images),
    product_variants: normalizeVariants(row.product_variants),
  };
}

/** Plain-language message for a failed save (database errors aren't Error objects). */
function saveErrorMessage(err: unknown): string {
  const e = (err ?? {}) as { message?: string; code?: string };
  const msg = typeof e.message === "string" ? e.message : "";
  if (e.code === "23505" || /duplicate key/i.test(msg)) {
    return "Another product already uses this name/link. Change the name a little (for example, add the size).";
  }
  if (/row-level security|permission denied/i.test(msg)) return "You're signed out or don't have access. Please sign in again.";
  if (/fetch|network|Load failed/i.test(msg)) return "Couldn't connect. Check your internet and try again.";
  if (/payload too large|exceeded the maximum|too large/i.test(msg)) return "That photo is too large. Try a smaller photo.";
  return msg || "Something went wrong. Please try again.";
}

export async function uploadNewImages(
  supabase: ReturnType<typeof createBrowserSupabaseClient>,
  storeId: string,
  storeSlug: string,
  productId: string,
  files: File[],
  startOrder: number,
) {
  const uploadedImages: { url: string; sort_order: number }[] = [];

  for (let i = 0; i < files.length; i++) {
    const file = files[i];

    // Compress the image
    const options = {
      maxSizeMB: 1,
      maxWidthOrHeight: 1024,
      useWebWorker: true,
    };
    const compressedFile = await imageCompression(file, options);

    // Generate unique filename
    const fileExt = compressedFile.name.split('.').pop();
    const fileName = `product-${productId}-${Date.now()}-${i}.${fileExt}`;
    const filePath = `${storeId}/products/${fileName}`;

    // Upload to Supabase Storage
    const { error } = await supabase.storage
      .from(PRODUCT_IMAGES_BUCKET)
      .upload(filePath, compressedFile, {
        cacheControl: '3600',
        upsert: false
      });

    if (error) throw new Error(error.message);

    // Get public URL
    const { data: urlData } = supabase.storage
      .from(PRODUCT_IMAGES_BUCKET)
      .getPublicUrl(filePath);

    if (!urlData.publicUrl) throw new Error('Failed to get public URL');

    const { error: rowErr } = await supabase.from("product_images").insert({
      product_id: productId,
      url: urlData.publicUrl,
      sort_order: startOrder + i,
    });
    if (rowErr) throw rowErr;

    uploadedImages.push({
      url: urlData.publicUrl,
      sort_order: startOrder + i,
    });
  }

  return uploadedImages;
}

const ProductManager = memo(function ProductManager({ storeId, storeSlug, plan, initialProducts, categories, subscription, productsCount }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [products, setProducts] = useState<DashboardProduct[]>(initialProducts);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [stockQuantity, setStockQuantity] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [sortOrder, setSortOrder] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [badgeText, setBadgeText] = useState("");
  const [badgeStyle, setBadgeStyle] = useState("neutral");
  const [enableFulfilmentScheduling, setEnableFulfilmentScheduling] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [variantName, setVariantName] = useState("");
  const [variantPrice, setVariantPrice] = useState("");
  const [variantStock, setVariantStock] = useState("");
  const [editingVariantId, setEditingVariantId] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setProducts(initialProducts);
  }, [initialProducts]);

  // Limits come from lib/plans.ts, the same source as the upgrade page.
  const getProductLimit = () => limitsFor(subscription?.plan).products;

  const productLimit = getProductLimit();
  const canAddProduct = subscription ? productsCount < productLimit : true;

  const editing = useMemo(
    () => (editingId ? products.find((p) => p.id === editingId) : null),
    [editingId, products],
  );

  // The dashboard's floating "+" button.
  const [catFilter, setCatFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const openCreateRef = useRef<() => void>(() => {});
  useEffect(() => {
    const onAdd = () => openCreateRef.current();
    window.addEventListener("nodebn:add-product", onAdd);
    return () => window.removeEventListener("nodebn:add-product", onAdd);
  }, []);

  function openCreate() {
    setEditingId(null);
    setName("");
    setSlug("");
    setDescription("");
    setPrice("");
    setStockQuantity("");
    setCategoryId("none");
    setSortOrder("");
    setIsActive(true);
    setBadgeText("");
    setBadgeStyle("neutral");
    setEnableFulfilmentScheduling(false);
    setFiles([]);
    setVariants([]);
    setVariantName("");
    setVariantPrice("");
    setVariantStock("");
    setEditingVariantId(null);
    setError(null);
    setDialogOpen(true);
  }

  function openEdit(p: DashboardProduct) {
    console.log('openEdit for product:', p.id, 'variants:', p.product_variants);
    setEditingId(p.id);
    setName(p.name);
    setSlug(p.slug);
    setDescription(p.description ?? "");
    setPrice(p.price_cents ? (p.price_cents / 100).toFixed(2) : "");
    setStockQuantity(p.stock_quantity?.toString() || "");
    setCategoryId(p.category_id ?? "none");
    setSortOrder(p.sort_order != null ? String(p.sort_order) : "0");
    setIsActive(p.is_active);
    setBadgeText(p.badge_text ?? "");
    setBadgeStyle(p.badge_style ?? "neutral");
    setEnableFulfilmentScheduling(p.enable_fulfilment_scheduling ?? false);
    setFiles([]);
    setVariants(p.product_variants);
    setVariantName("");
    setVariantPrice("");
    setVariantStock("");
    setEditingVariantId(null);
    setError(null);
    setDialogOpen(true);
  }

  function onNameInput(value: string) {
    setName(value);
    setSlug(slugify(value));
  }

  async function handleDeleteProduct(id: string) {
    if (!confirm("Delete this product and its images?")) return;
    const supabase = createBrowserSupabaseClient();
    const product = products.find((p) => p.id === id);
    const paths =
      product?.product_images
        .map((img) => storagePathFromPublicUrl(img.url))
        .filter(Boolean) as string[];

    if (paths.length) {
      await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove(paths);
    }

    const { error: delErr } = await supabase
      .from("products")
      .delete()
      .eq("id", id)
      .eq("store_id", storeId);

    if (delErr) {
      alert(delErr.message);
      return;
    }
    setProducts((prev) => prev.filter((p) => p.id !== id));
    router.push("?tab=products");
    router.refresh();
    // Revalidate storefront
    fetch(`/api/revalidate?slug=${storeSlug}`, { method: 'POST' })
      .catch(console.error);
  }

  async function removeImage(imageId: string, imageUrl: string) {
    if (!editingId) return;
    const supabase = createBrowserSupabaseClient();
    const path = storagePathFromPublicUrl(imageUrl);
    if (path) {
      await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove([path]);
    }
    const { error: delErr } = await supabase
      .from("product_images")
      .delete()
      .eq("id", imageId);
    if (delErr) {
      alert(delErr.message);
      return;
    }
    setProducts((prev) =>
      prev.map((p) =>
        p.id === editingId
          ? {
              ...p,
              product_images: p.product_images.filter((i) => i.id !== imageId),
            }
          : p,
      ),
    );
  }

  function addVariant() {
    console.log('addVariant called with:', variantName, variantPrice, variantStock);
    if (!variantName.trim() || !variantPrice.trim()) {
      console.log('Variant name or price empty');
      return;
    }
    const priceCents = parseDollarsToCents(variantPrice);
    if (!Number.isFinite(priceCents) || priceCents < 0) {
      console.log('Invalid price:', variantPrice);
      setError("Enter a valid variant price.");
      return;
    }

    let stockQuantity: number | null = null;
    if (variantStock.trim()) {
      const stock = parseInt(variantStock);
      if (!Number.isFinite(stock) || stock < 0) {
        setError("Enter a valid stock quantity.");
        return;
      }
      stockQuantity = stock;
    }

    console.log('Parsed price:', priceCents, 'stock:', stockQuantity);
    if (editingVariantId) {
      setVariants((prev) =>
        prev.map((v) =>
          v.id === editingVariantId
            ? { ...v, name: variantName.trim(), price_cents: priceCents, stock_quantity: stockQuantity }
            : v
        )
      );
      setEditingVariantId(null);
    } else {
      const newVariant: ProductVariant = {
        id: `temp-${Date.now()}`,
        product_id: editingId || "temp",
        name: variantName.trim(),
        price_cents: priceCents,
        stock_quantity: stockQuantity,
        is_active: true,
      };
      setVariants((prev) => [...prev, newVariant]);
      console.log('Variant added to state:', newVariant);
    }
    setVariantName("");
    setVariantPrice("");
    setVariantStock("");
  }

  function editVariant(variant: ProductVariant) {
    setEditingVariantId(variant.id);
    setVariantName(variant.name);
    setVariantPrice((variant.price_cents / 100).toFixed(2));
    setVariantStock(variant.stock_quantity?.toString() || "");
  }

  function deleteVariant(id: string) {
    setVariants((prev) => prev.filter((v) => v.id !== id));
    if (editingVariantId === id) {
      setEditingVariantId(null);
      setVariantName("");
      setVariantPrice("");
      setVariantStock("");
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    console.log('handleSave called, editingId:', editingId, 'variants:', variants);
    console.time('total-save');
    setError(null);
    const normalizedSlug = slugify(slug);
    // "No category" can arrive as "none" or as an empty value (stores with no categories yet).
    const chosenCategory = categoryId && categoryId !== "none" ? categoryId : null;
    if (!normalizedSlug) {
      setError("Product slug is required.");
      return;
    }
    let priceCents: number | null = null;
    if (variants.length === 0) {
      // Require price for products without variants
      const pc = parseDollarsToCents(price);
      if (!Number.isFinite(pc) || pc < 0) {
        setError("Enter a valid price.");
        return;
      }
      priceCents = pc;
    } else {
      // Optional base price for products with variants
      if (price.trim()) {
        const pc = parseDollarsToCents(price);
        if (!Number.isFinite(pc) || pc < 0) {
          setError("Enter a valid base price.");
          return;
        }
        priceCents = pc;
      }
      // If empty, priceCents remains null
    }

    setLoading(true);
    const supabase = createBrowserSupabaseClient();
    console.time('auth-check');
    const { data: user } = await supabase.auth.getUser();
    console.timeEnd('auth-check');
    console.log('Current user:', user);

    try {
      console.log('Attempting save...');
      if (!editingId) {
        console.time('limit-check');
        // Check product limit based on plan
        const planLimit = limitsFor(plan).products;
        const limit = planLimit === Infinity ? -1 : planLimit; // -1 = unlimited
        if (limit !== -1) {
          const { count } = await supabase
            .from('products')
            .select('*', { count: 'exact', head: true })
            .eq('store_id', storeId);
          if (count && count >= limit) {
            setError(`Product limit reached for ${plan} plan. Upgrade to add more products.`);
            setLoading(false);
            return;
          }
        }
        console.timeEnd('limit-check');
        // Get max sort_order for the category (excluding 0 which is auto)
        const { data: maxOrder } = await supabase
          .from("products")
          .select("sort_order")
          .eq("store_id", storeId)
          .filter("category_id", chosenCategory ? "eq" : "is", chosenCategory)
          .neq("sort_order", 0)
          .order("sort_order", { ascending: false })
          .limit(1)
          .maybeSingle();

        const nextOrder = maxOrder ? maxOrder.sort_order + 1 : 1;

        // Parse stock quantity
        let productStockQuantity: number | null = null;
        if (stockQuantity.trim() && !variants.length) {
          const stock = parseInt(stockQuantity);
          if (!Number.isFinite(stock) || stock < 0) {
            setError("Enter a valid stock quantity.");
            return;
          }
          productStockQuantity = stock;
        }

        console.time('insert-product');
        // Product links must be unique in a store: add -2, -3… if the name repeats.
        let inserted: { id: string } | null = null;
        for (let n = 1; n <= 20 && !inserted; n++) {
          const { data, error: insErr } = await supabase
            .from("products")
            .insert({
              store_id: storeId,
              name: name.trim(),
              slug: n === 1 ? normalizedSlug : `${normalizedSlug}-${n}`,
              description: description.trim() || null,
              price_cents: priceCents ?? 0,
              currency: "BND",
              badge_text: badgeText.trim() || null,
              badge_style: badgeStyle,
              enable_fulfilment_scheduling: enableFulfilmentScheduling,
              stock_quantity: productStockQuantity,
              category_id: chosenCategory,
              sort_order: nextOrder,
              is_active: isActive,
            })
            .select("id")
            .single();
          if (insErr && insErr.code !== "23505") throw insErr;
          if (data) inserted = { id: data.id as string };
        }
        console.timeEnd('insert-product');
        if (!inserted) throw new Error("Couldn't save this product. Try a slightly different name.");

        // The product exists from here on. If a photo or option fails, switch the
        // form to editing it, so trying again doesn't create a second copy.
        try {

        if (files.length) {
          console.time('upload-images');
          await uploadNewImages(
            supabase,
            storeId,
            storeSlug,
            inserted.id as string,
            files,
            0,
          );
          console.timeEnd('upload-images');
        }

        // Insert variants
        if (variants.length) {
          console.time('insert-variants');
          const variantInserts = variants.map((v) => ({
            product_id: inserted.id,
            name: v.name,
            price_cents: v.price_cents,
            stock_quantity: v.stock_quantity,
            is_active: v.is_active,
          }));
          console.log('Inserting variants for new product:', variantInserts);
          const { error: varInsErr } = await supabase
            .from("product_variants")
            .insert(variantInserts);
          if (varInsErr) {
            console.log('Variant insert error:', varInsErr);
            throw varInsErr;
          }
          console.log('Variants inserted successfully');
          console.timeEnd('insert-variants');
        }

        console.time('fetch-full-product');
        const { data: full, error: fetchErr } = await supabase
          .from("products")
          .select("*, badge_text, badge_style, enable_fulfilment_scheduling, product_images ( id, url, sort_order ), product_variants ( id, product_id, name, price_cents, is_active )")
          .eq("id", inserted.id)
          .single();

        if (fetchErr) throw fetchErr;
        const row = normalizeProduct(full as Record<string, unknown>);
        setProducts((prev) => [row, ...prev]);
        console.timeEnd('fetch-full-product');
        } catch (afterErr) {
          const { data: partial } = await supabase
            .from("products")
            .select("*, badge_text, badge_style, enable_fulfilment_scheduling, product_images ( id, url, sort_order ), product_variants ( id, product_id, name, price_cents, is_active )")
            .eq("id", inserted.id)
            .maybeSingle();
          if (partial) {
            const row = normalizeProduct(partial as Record<string, unknown>);
            setProducts((prev) => [row, ...prev.filter((p) => p.id !== row.id)]);
          }
          setEditingId(inserted.id);
          setError(`The product was saved, but not everything: ${saveErrorMessage(afterErr)} Press Save to try again.`);
          return;
        }
      } else {
        const sortOrderValue = parseInt(sortOrder) || 0;
        if (sortOrderValue !== 0) {
          console.time('shift-sort-orders');
          // Shift existing sort_orders >= sortOrderValue up by 1 in the target category
          const { data: toShift } = await supabase
            .from("products")
            .select("id, sort_order")
            .eq("store_id", storeId)
            .filter("category_id", chosenCategory ? "eq" : "is", chosenCategory)
            .gte("sort_order", sortOrderValue)
            .neq("id", editingId);
          if (toShift) {
            console.log(`Shifting ${toShift.length} products' sort orders`);
            await Promise.all(
              toShift.map(product =>
                supabase
                  .from("products")
                  .update({ sort_order: product.sort_order + 1 })
                  .eq("id", product.id)
              )
            );
          }
          console.timeEnd('shift-sort-orders');
        }
        // Parse stock quantity for products without variants
        let productStockQuantity: number | null = null;
        if (stockQuantity.trim() && !variants.length) {
          const stock = parseInt(stockQuantity);
          if (!Number.isFinite(stock) || stock < 0) {
            setError("Enter a valid stock quantity.");
            return;
          }
          productStockQuantity = stock;
        }

        console.time('update-product');
        const { error: upErr } = await supabase
          .from("products")
          .update({
            name: name.trim(),
            slug: normalizedSlug,
            description: description.trim() || null,
            price_cents: priceCents ?? 0,
            stock_quantity: productStockQuantity,
            badge_text: badgeText.trim() || null,
            badge_style: badgeStyle,
            enable_fulfilment_scheduling: enableFulfilmentScheduling,
            category_id: chosenCategory,
            sort_order: sortOrderValue,
            is_active: isActive,
            updated_at: new Date().toISOString(),
          })
          .eq("id", editingId)
          .eq("store_id", storeId);
        console.timeEnd('update-product');

        if (upErr) throw upErr;

        // Delete existing variants and insert new ones
        console.time('update-variants');
        console.log('Deleting existing variants for product:', editingId);
        await supabase.from("product_variants").delete().eq("product_id", editingId);
        if (variants.length) {
          const variantInserts = variants.map((v) => ({
            product_id: editingId,
            name: v.name,
            price_cents: v.price_cents,
            stock_quantity: v.stock_quantity,
            is_active: v.is_active,
          }));
          console.log('Inserting variants for update:', variantInserts);
          const { error: varInsErr } = await supabase
            .from("product_variants")
            .insert(variantInserts);
          if (varInsErr) {
            console.log('Variant insert error:', varInsErr);
            throw varInsErr;
          }
          console.log('Variants inserted successfully');
        }
        console.timeEnd('update-variants');

        if (editing && files.length) {
          const maxOrder = editing.product_images.length > 0 ? Math.max(...editing.product_images.map(img => img.sort_order)) + 1 : 0;
          await uploadNewImages(
            supabase,
            storeId,
            storeSlug,
            editingId,
            files,
            maxOrder,
          );
        }

        const { data: full, error: fetchErr } = await supabase
          .from("products")
          .select("*, badge_text, badge_style, enable_fulfilment_scheduling, product_images ( id, url, sort_order ), product_variants ( id, product_id, name, price_cents, is_active )")
          .eq("id", editingId)
          .single();

        if (fetchErr) throw fetchErr;
        const row = normalizeProduct(full as Record<string, unknown>);
        setProducts((prev) => prev.map((p) => (p.id === row.id ? row : p)));
      }

      setDialogOpen(false);
      console.time('revalidate');
      router.push("?tab=products");
      router.refresh();
      // Revalidate storefront cache
      fetch(`/api/revalidate?slug=${storeSlug}`, { method: 'POST' })
        .then((response) => response.json())
        .then((data) => {
          console.timeEnd('revalidate');
          console.log('Revalidation response:', data);
          // Show success message with refresh instruction
          alert(`Product updated successfully! Please refresh your storefront page (${storeSlug}) to see the changes.`);
        })
        .catch((error) => {
          console.timeEnd('revalidate');
          console.error('Revalidation failed:', error);
          alert('Product updated, but storefront cache may need manual refresh.');
        });
      console.timeEnd('total-save');
    } catch (err: unknown) {
      console.log('Save error:', err);
      setError(saveErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  // Full stores go to the plan page instead of an add form that can't save.
  openCreateRef.current = canAddProduct ? openCreate : () => window.dispatchEvent(new CustomEvent("navigate-to-upgrade"));

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4 space-y-0">
        <div>
          <CardTitle>Products</CardTitle>
          <CardDescription>
            Create and manage products with variants and images for your {BRAND_NAME} store.
          </CardDescription>
          {subscription && (
            <p className="text-sm text-muted-foreground">
              {productsCount}/{productLimit === Infinity ? '∞' : productLimit} products used
            </p>
          )}
          {subscription && productsCount >= productLimit ? (
            <div className="flex items-center gap-3 p-3 bg-gradient-to-r from-red-50 to-pink-50 border border-red-200 rounded-lg dark:from-red-950 dark:to-pink-950 dark:border-red-800">
              <div className="text-red-600 dark:text-red-400">
                <span className="text-lg">🔒</span>
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium text-red-800 dark:text-red-200">
                  Product limit reached
                </p>
                <p className="text-xs text-red-600 dark:text-red-400">
                  Upgrade to add more products
                </p>
              </div>
              <Button className="bg-gradient-to-r from-red-500 to-pink-500 hover:from-red-600 hover:to-pink-600 text-white border-0 h-8 px-4 animate-pulse" size="sm" onClick={() => window.dispatchEvent(new CustomEvent('navigate-to-upgrade'))}>
                <span>🔓</span>
                Unlock Now
              </Button>
            </div>
          ) : subscription && productsCount >= productLimit * 0.8 && (
            <div className="flex items-center gap-3 p-3 bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-lg dark:from-amber-950 dark:to-orange-950 dark:border-amber-800">
              <div className="text-amber-600 dark:text-amber-400">
                <span className="text-lg">⚠️</span>
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
                  Approaching product limit
                </p>
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  Unlock unlimited products with a plan upgrade
                </p>
              </div>
              <Button className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white border-0 h-8 px-4" size="sm" asChild>
                <a href="/dashboard?tab=upgrade">
                  <span>🚀</span>
                  Upgrade Now
                </a>
              </Button>
            </div>
          )}
        </div>
        <Button type="button" size="sm" className="gap-1" disabled={!canAddProduct} onClick={openCreate}>
          <Plus className="size-4" aria-hidden />
          Add product
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {products.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No products yet. Add your first item to show it on your storefront.
          </p>
        ) : (
          <>
          <div className="space-y-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products" className="h-10 rounded-full pl-9" aria-label="Search products" />
            </div>
            {categories.length > 0 && (
              <div className="-mx-6 flex gap-2 overflow-x-auto px-6 pb-1" role="tablist" aria-label="Product categories">
                {[{ id: "all", name: `All ${products.length}` }, ...categories.map((c) => ({ id: c.id, name: c.name }))].map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    role="tab"
                    aria-selected={catFilter === c.id}
                    onClick={() => setCatFilter(c.id)}
                    className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-semibold ${
                      catFilter === c.id ? "border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900" : "border-black/10 text-muted-foreground dark:border-white/10"
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            )}
          </div>
          <ul className="space-y-2.5">
            {products
              .filter((p) => (catFilter === "all" || p.category_id === catFilter) && (!search.trim() || p.name.toLowerCase().includes(search.trim().toLowerCase())))
              .map((p) => {
              const thumb = [...p.product_images].sort(
                (a, b) => a.sort_order - b.sort_order,
              )[0];
              return (
                <li
                  key={p.id}
                  className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-3 shadow-sm sm:flex-nowrap"
                >
                   <div className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-muted">
                     {thumb ? (
                       <Image
                         src={thumb.url}
                         alt=""
                         fill
                         className="object-cover"
                       />
                     ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-tight">{p.name}</p>
                    <p className="text-sm text-muted-foreground tabular-nums">
                      {p.product_variants.length > 0
                        ? (() => {
                            const activeVariants = p.product_variants.filter(v => v.is_active);
                            if (activeVariants.length > 0) {
                              const prices = activeVariants.map(v => v.price_cents);
                              const minPrice = Math.min(...prices);
                              const from = Math.max(...prices) !== minPrice ? "From " : "";
                              return `${from}${formatMoney(minPrice, p.currency)} · ${activeVariants.length} option${activeVariants.length === 1 ? "" : "s"}`;
                            }
                            return formatMoney(p.price_cents, p.currency);
                          })()
                        : formatMoney(p.price_cents, p.currency)}
                      {!p.is_active ? (
                        <span className="ml-2 text-amber-600 dark:text-amber-400">
                          Hidden
                        </span>
                      ) : null}
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-1"
                      onClick={() => openEdit(p)}
                    >
                      <Pencil className="size-3.5" aria-hidden />
                      <span className="sr-only sm:not-sr-only">Edit</span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      onClick={() => void handleDeleteProduct(p.id)}
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                      <span className="sr-only sm:not-sr-only">Delete</span>
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
          </>
        )}
      </CardContent>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg bg-background">
          <form onSubmit={(e) => void handleSave(e)}>
            <DialogHeader>
              <DialogTitle>
                {editingId ? "Edit product" : "New product"}
              </DialogTitle>
              <DialogDescription>
                Set details and optionally upload images (JPEG, PNG, WebP).
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-2">
              {error ? (
                <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {error}
                </p>
              ) : null}
              <div className="space-y-2">
                <Label htmlFor="product-name">Name</Label>
                <Input
                  id="product-name"
                  required
                  value={name}
                  onChange={(e) => onNameInput(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Slug</Label>
                <div className="rounded-md border bg-muted px-3 py-2 text-sm font-mono">
                  {slug}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="product-desc">Description</Label>
                <Textarea
                  id="product-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="min-h-[72px]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="tag-text">Tag Text</Label>
                  <Input
                    id="tag-text"
                    value={badgeText}
                    onChange={(e) => setBadgeText(e.target.value)}
                    placeholder="e.g., NEW, LOW STOCK"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="tag-style">Tag Style</Label>
                  <Select value={badgeStyle} onValueChange={setBadgeStyle}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="neutral">Neutral (Dark)</SelectItem>
                      <SelectItem value="warning">Warning (Red)</SelectItem>
                      <SelectItem value="positive">Positive (Green)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="fulfilment-scheduling"
                  checked={enableFulfilmentScheduling}
                  onCheckedChange={(checked) => setEnableFulfilmentScheduling(checked === true)}
                />
                <Label htmlFor="fulfilment-scheduling">Customers choose a date &amp; time for this product</Label>
              </div>
              {enableFulfilmentScheduling && (
                <p className="-mt-2 text-xs text-muted-foreground">
                  Choose which dates are open in Store settings → Order dates.
                </p>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="product-price">Price (BND)</Label>
                  <Input
                    id="product-price"
                    required={variants.length === 0}
                    inputMode="decimal"
                    placeholder="12.99 BND"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    This is the base price. Add variants below to offer multiple prices.
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="product-stock">Stock (optional)</Label>
                  <Input
                    id="product-stock"
                    type="number"
                    min="0"
                    placeholder="10"
                    value={stockQuantity}
                    onChange={(e) => setStockQuantity(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Leave empty for unlimited stock. Only applies to products without variants.
                  </p>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="product-sort-order">Sort Order</Label>
                <Input
                  id="product-sort-order"
                  type="number"
                  min="0"
                  placeholder="0"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  0 = auto-order (by creation date, last). 1 = first, 2 = second, etc.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="product-category">Category</Label>
                <Select value={categoryId} onValueChange={setCategoryId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No category</SelectItem>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Variants</Label>
                {variants.length > 0 ? (
                  <ul className="space-y-2">
                    {variants.map((v) => {

                      return (
                      <li key={v.id} className="flex items-center gap-2 rounded border p-2">
                        <span className="flex-1">
                          {v.name} - {formatMoney(v.price_cents, "BND")}
                          {v.stock_quantity !== null && v.stock_quantity !== undefined && (
                            <span className="ml-2 text-sm text-muted-foreground">
                              ({v.stock_quantity} left)
                            </span>
                          )}
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => editVariant(v)}
                        >
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          onClick={() => deleteVariant(v.id)}
                        >
                          Delete
                        </Button>
                      </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">No variants added. All customers will pay the base price.</p>
                )}
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <Label htmlFor="variant-name">Variant name</Label>
                    <Input
                      id="variant-name"
                      placeholder="e.g. Large"
                      value={variantName}
                      onChange={(e) => setVariantName(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="variant-price">Price (BND)</Label>
                    <Input
                      id="variant-price"
                      placeholder="12.99"
                      inputMode="decimal"
                      value={variantPrice}
                      onChange={(e) => setVariantPrice(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="variant-stock">Stock (optional)</Label>
                    <Input
                      id="variant-stock"
                      placeholder="10"
                      type="number"
                      min="0"
                      value={variantStock}
                      onChange={(e) => setVariantStock(e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Leave empty for unlimited stock
                    </p>
                  </div>
                </div>
                <Button type="button" onClick={addVariant} className="w-full">
                  {editingVariantId ? "Update" : "Add"}
                </Button>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="product-active"
                  checked={isActive}
                  onCheckedChange={(v) => setIsActive(v === true)}
                />
                <Label htmlFor="product-active" className="font-normal">
                  Visible on storefront
                </Label>
              </div>

              {editingId && editing?.product_images.length ? (
                <div className="space-y-2">
                  <Label>Current images</Label>
                  <ul className="flex flex-wrap gap-2">
                    {[...editing.product_images]
                      .sort((a, b) => a.sort_order - b.sort_order)
                      .map((img, index, array) => (
                         <li
                           key={img.id}
                           className="relative size-16 overflow-hidden rounded-md border"
                         >
                           <Image
                             src={img.url}
                             alt=""
                             fill
                             className="object-cover"
                          />
                          <div className="absolute bottom-0 left-0 right-0 flex justify-between p-1">
                            {index > 0 && (
                              <Button
                                type="button"
                                size="icon"
                                variant="secondary"
                                className="h-4 w-4"
                                onClick={async () => {
                                  const prevImg = array[index - 1];
                                  const temp = img.sort_order;
                                  const supabase = createBrowserSupabaseClient();
                                  try {
                                    await supabase
                                      .from("product_images")
                                      .update({ sort_order: prevImg.sort_order })
                                      .eq("id", img.id);
                                    await supabase
                                      .from("product_images")
                                      .update({ sort_order: temp })
                                      .eq("id", prevImg.id);
                                    setProducts((prev) => prev.map((p) =>
                                      p.id === editingId
                                        ? {
                                            ...p,
                                            product_images: p.product_images.map((i) =>
                                              i.id === img.id
                                                ? { ...i, sort_order: prevImg.sort_order }
                                                : i.id === prevImg.id
                                                ? { ...i, sort_order: temp }
                                                : i
                                            ),
                                          }
                                        : p
                                    ));
                                  } catch (err) {
                                    console.log('Reorder error:', err);
                                    alert('Reorder failed: ' + (err instanceof Error ? err.message : 'Unknown'));
                                  }
                                }}
                              >
                                ↑
                              </Button>
                            )}
                            <Button
                              type="button"
                              size="icon"
                              variant="destructive"
                              className="h-4 w-4 ml-auto"
                              aria-label="Remove image"
                              onClick={() => void removeImage(img.id, img.url)}
                            >
                              <Trash2 className="size-3" />
                            </Button>
                          </div>
                        </li>
                      ))}
                  </ul>
                </div>
              ) : null}

              <div className="space-y-2">
                <Label htmlFor="product-images">
                  {editingId ? "Add shared images" : "Images"}
                </Label>
                <p className="text-xs text-muted-foreground">
                  These images are shown for all variants or when no variants are selected.
                </p>
                <div className="flex items-center gap-2">
                  <Input
                    id="product-images"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    multiple
                    className="cursor-pointer"
                    onChange={(e) =>
                      setFiles(Array.from(e.target.files ?? []))
                    }
                  />
                  <ImagePlus className="size-5 shrink-0 text-muted-foreground" />
                </div>

              </div>
            </div>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving…
                  </>
                ) : editingId ? "Save" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
});

export default ProductManager;
