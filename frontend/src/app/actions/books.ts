'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { parseRandToCents } from '@/lib/books';
import { dayKey } from '@/lib/seller-stats';
import { EXPENSE_CATEGORIES } from '@/lib/books';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Every action finds the signed-in seller's own shop on the server. The browser never sends a shop id.
async function sellerShop() {
  const supabase = await createClient();
  const { data: claimsData, error } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (error || !userId) redirect('/login');
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', userId).maybeSingle();
  if (profile?.role !== 'seller') redirect('/dashboard');
  const { data: shop } = await supabase.from('shops').select('id').eq('owner_id', userId).maybeSingle();
  if (!shop) redirect('/seller/shop?message=Set%20up%20your%20shop%20first.');
  return { supabase, shopId: shop.id as string };
}

const text = (formData: FormData, key: string) => String(formData.get(key) ?? '').trim();
const back = (path: string, message: string): never => redirect(`${path}?message=${encodeURIComponent(message)}`);

export async function addCreditCustomer(formData: FormData): Promise<void> {
  const { supabase, shopId } = await sellerShop();
  const name = text(formData, 'name');
  const phone = text(formData, 'phone').replace(/[^\d+]/g, '');
  if (name.length < 2 || name.length > 80) back('/seller/credit', 'Type the customer name (2 to 80 letters).');
  if (phone.length > 20) back('/seller/credit', 'That phone number is too long. Check it and try again.');
  const { error } = await supabase.from('credit_accounts').insert({ shop_id: shopId, customer_name: name, customer_phone: phone || null });
  if (error) back('/seller/credit', 'We could not save the customer. Check your network and try again.');
  revalidatePath('/seller/credit');
  back('/seller/credit', `${name} was added.`);
}

export async function addCreditEntry(formData: FormData): Promise<void> {
  const { supabase, shopId } = await sellerShop();
  const customerId = text(formData, 'customerId');
  const kind = text(formData, 'kind');
  const cents = parseRandToCents(text(formData, 'amount'));
  const note = text(formData, 'note').slice(0, 200);
  if (!UUID.test(customerId) || (kind !== 'credit' && kind !== 'payment')) back('/seller/credit', 'Something went wrong. Open the page again and retry.');
  if (cents === null) back('/seller/credit', 'Type an amount in rand, for example 25 or 25.50.');
  // The customer must belong to this seller's shop. Row level security checks the same thing again.
  const { data: account } = await supabase.from('credit_accounts').select('id').eq('id', customerId).eq('shop_id', shopId).maybeSingle();
  if (!account) back('/seller/credit', 'We could not find that customer. Open the page again and retry.');
  const { error } = await supabase.from('credit_entries').insert({
    account_id: customerId,
    entry_type: kind === 'credit' ? 'charge' : 'payment',
    amount: (cents ?? 0) / 100,
    description: note || null,
    entry_date: dayKey(new Date()),
  });
  if (error) back('/seller/credit', 'We could not save that. Check your network and try again.');
  revalidatePath('/seller/credit');
  back('/seller/credit', kind === 'credit' ? 'Credit recorded.' : 'Payment recorded.');
}

export async function addExpense(formData: FormData): Promise<void> {
  const { supabase, shopId } = await sellerShop();
  const cents = parseRandToCents(text(formData, 'amount'));
  const note = text(formData, 'note').slice(0, 200);
  const spentOn = text(formData, 'spentOn');
  const category = text(formData, 'category');
  if (cents === null) back('/seller/books', 'Type an amount in rand, for example 25 or 25.50.');
  if (!EXPENSE_CATEGORIES.includes(category)) back('/seller/books', 'Choose what the money was spent on.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(spentOn)) back('/seller/books', 'Choose the date the money was spent.');
  const { error } = await supabase.from('expenses').insert({ shop_id: shopId, amount: (cents ?? 0) / 100, category, description: note || null, expense_date: spentOn });
  if (error) back('/seller/books', 'We could not save the expense. Check your network and try again.');
  revalidatePath('/seller/books');
  back('/seller/books', 'Expense recorded.');
}

export async function deleteExpense(formData: FormData): Promise<void> {
  const { supabase, shopId } = await sellerShop();
  const id = text(formData, 'expenseId');
  if (!UUID.test(id)) back('/seller/books', 'Something went wrong. Open the page again and retry.');
  const { error } = await supabase.from('expenses').delete().eq('id', id).eq('shop_id', shopId);
  if (error) back('/seller/books', 'We could not remove that expense. Try again.');
  revalidatePath('/seller/books');
  back('/seller/books', 'Expense removed.');
}
