import 'server-only';
import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import { LOW_STOCK_LIMIT } from '@/lib/seller-stats';

export type SellerContext = {
  supabase: Awaited<ReturnType<typeof createClient>>;
  userId: string;
  fullName: string | null;
  shop: { id: string; name: string; status: string } | null;
  newOrders: number;
  lowStock: number;
};

/** Who is signed in as an approved seller, and the two numbers shown on the bottom bar. Null for everyone else. */
export const getSellerContext = cache(async (): Promise<SellerContext | null> => {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (!userId) return null;

  const { data: profile } = await supabase.from('profiles').select('role,full_name').eq('id', userId).maybeSingle();
  if (profile?.role !== 'seller') return null;

  const { data: shop } = await supabase.from('shops').select('id,name,status').eq('owner_id', userId).maybeSingle();
  const [{ count: newOrders }, { count: lowStock }] = await Promise.all([
    supabase.from('orders').select('id,shops!inner(owner_id)', { count: 'exact', head: true })
      .eq('status', 'placed').eq('shops.owner_id', userId),
    shop
      ? supabase.from('products').select('id', { count: 'exact', head: true })
        .eq('shop_id', shop.id).eq('is_active', true).lte('stock_quantity', LOW_STOCK_LIMIT)
      : Promise.resolve({ count: 0 }),
  ]);

  return { supabase, userId, fullName: profile.full_name ?? null, shop, newOrders: newOrders ?? 0, lowStock: lowStock ?? 0 };
});
