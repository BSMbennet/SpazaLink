'use server';

import { createClient } from '@/lib/supabase/server';

/** Number of orders waiting for the signed-in seller to accept or reject. Null when nothing can be read. */
export async function countWaitingOrders(): Promise<number | null> {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (!userId) return null;
  // Row level security and the owner filter both limit this to the seller's own shop.
  const { count, error } = await supabase.from('orders')
    .select('id, shops!inner(owner_id)', { count: 'exact', head: true })
    .eq('status', 'placed').eq('shops.owner_id', userId);
  return error ? null : count ?? 0;
}
