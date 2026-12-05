'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { parseRating } from '@/lib/reviews';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function submitReview(formData: FormData): Promise<void> {
  const supabase = await createClient();
  const { data: claimsData, error: authError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (authError || !userId) redirect('/login');

  const orderId = String(formData.get('orderId') ?? '');
  const rating = parseRating(String(formData.get('rating') ?? ''));
  const comment = String(formData.get('comment') ?? '').trim().slice(0, 500);
  const to = (message: string): never => redirect(`/orders/${orderId}?message=${encodeURIComponent(message)}`);
  if (!UUID.test(orderId)) redirect('/orders');
  if (rating === null) to('Choose 1 to 5 stars, then send your review.');

  // The shop and buyer are read from the order on the server. The database also checks that this is the
  // buyer's own collected or delivered order, so a forged form cannot review someone else's order.
  const { data: order } = await supabase.from('orders').select('id,shop_id,status,buyer_id').eq('id', orderId).eq('buyer_id', userId).maybeSingle();
  if (!order) redirect('/orders');
  if (order.status !== 'collected' && order.status !== 'delivered') to('You can review an order after you have collected it.');

  const { error } = await supabase.from('reviews').insert({ order_id: order.id, buyer_id: userId, shop_id: order.shop_id, rating, comment: comment || null });
  if (error) to(error.code === '23505' ? 'You already reviewed this order. Thank you!' : 'We could not save your review. Check your network and try again.');
  revalidatePath(`/orders/${orderId}`);
  revalidatePath('/marketplace');
  to('Thank you for your review!');
}
