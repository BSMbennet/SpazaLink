import 'server-only';
import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import { LOW_STOCK_LIMIT } from '@/lib/seller-stats';

export type AppRole = 'seller' | 'buyer' | 'admin';

export type AppContext = {
  supabase: Awaited<ReturnType<typeof createClient>>;
  userId: string;
  role: AppRole;
  fullName: string | null;
  shop: { id: string; name: string; status: string } | null;
  /** Seller: orders waiting to be accepted. */
  newOrders: number;
  /** Seller: products that are running low. */
  lowStock: number;
  /** Buyer: orders the seller has not finished yet. */
  activeOrders: number;
};

/**
 * Who is signed in, and the few numbers shown on the menu. Null when nobody is signed in.
 * Cached for one request, so the frame and the page ask the database only once.
 */
export const getAppContext = cache(async (): Promise<AppContext | null> => {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (!userId) return null;

  const { data: profile } = await supabase.from('profiles').select('role,full_name').eq('id', userId).maybeSingle();
  // Agents and anyone without a role yet use the buyer screens.
  const role: AppRole = profile?.role === 'seller' || profile?.role === 'admin' ? profile.role : 'buyer';
  const base = { supabase, userId, role, fullName: profile?.full_name ?? null, shop: null, newOrders: 0, lowStock: 0, activeOrders: 0 };

  if (role === 'seller') {
    const { data: shop } = await supabase.from('shops').select('id,name,status').eq('owner_id', userId).maybeSingle();
    const [{ count: newOrders }, { count: lowStock }] = await Promise.all([
      supabase.from('orders').select('id,shops!inner(owner_id)', { count: 'exact', head: true })
        .eq('status', 'placed').eq('shops.owner_id', userId),
      shop
        ? supabase.from('products').select('id', { count: 'exact', head: true })
          .eq('shop_id', shop.id).eq('is_active', true).lte('stock_quantity', LOW_STOCK_LIMIT)
        : Promise.resolve({ count: 0 }),
    ]);
    return { ...base, shop, newOrders: newOrders ?? 0, lowStock: lowStock ?? 0 };
  }

  if (role === 'buyer') {
    const { count } = await supabase.from('orders').select('id', { count: 'exact', head: true })
      .eq('buyer_id', userId).in('status', ['placed', 'accepted', 'ready']);
    return { ...base, activeOrders: count ?? 0 };
  }

  return base;
});

/** The seller view of the same context. Null for everyone who is not an approved seller. */
export async function getSellerContext(): Promise<AppContext | null> {
  const app = await getAppContext();
  return app?.role === 'seller' ? app : null;
}
