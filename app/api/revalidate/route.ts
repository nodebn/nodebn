import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getServerSupabase } from '@/lib/supabase/public';

/**
 * Refresh a store's cached pages (store, categories, products) right away.
 * Called by the seller dashboard after an edit. Only the store's owner may
 * trigger it, so outsiders can't force pages to rebuild.
 */
export async function POST(request: NextRequest) {
  const slug = new URL(request.url).searchParams.get('slug')?.trim().toLowerCase();
  if (!slug) return NextResponse.json({ error: 'Missing slug' }, { status: 400 });

  const { data: auth } = await createServerSupabaseClient().auth.getUser();
  if (!auth.user) return NextResponse.json({ error: 'Not logged in' }, { status: 401 });

  const { data: store } = await getServerSupabase()
    .from('stores')
    .select('slug, owner_id')
    .eq('slug', slug)
    .maybeSingle();
  if (!store || store.owner_id !== auth.user.id) {
    return NextResponse.json({ error: 'Store not found' }, { status: 404 });
  }

  // 'layout' refreshes /<slug> and every page under it.
  revalidatePath(`/${store.slug}`, 'layout');
  return NextResponse.json({ revalidated: true, slug: store.slug });
}
