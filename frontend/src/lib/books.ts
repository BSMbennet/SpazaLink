// Credit book and bookkeeping maths. Pure functions, so they can be tested without a database.
// Money is kept in whole cents (integers) to avoid rounding errors.
import { dayKey } from './seller-stats.ts';

export const EXPENSE_CATEGORIES = ['stock', 'transport', 'airtime and data', 'electricity', 'rent', 'other'];

/** "12", "12.5", "12,50" or "R 1 200.00" -> cents. Returns null for anything unclear or not above zero. */
export function parseRandToCents(input: string): number | null {
  const cleaned = input.replace(/[Rr\s]/g, '').replace(',', '.');
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole, frac = ''] = cleaned.split('.');
  const cents = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
  return cents > 0 && cents <= 100_000_000 ? cents : null;
}

export function formatCents(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const rand = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${sign}R${rand}.${String(abs % 100).padStart(2, '0')}`;
}

/** The database stores rand as numeric (for example "12.50"). Work in whole cents from here on. */
export function randToCents(value: number | string): number | null {
  const cents = Math.round(Number(value) * 100);
  return Number.isFinite(cents) ? cents : null;
}

export type CreditEntry = { account_id: string; entry_type: string; amount: number | string };

/**
 * What each customer owes: charges minus payments. An overpayment shows as negative.
 * "adjustment" entries are not created by the app and are left out, so they can never silently change a total.
 */
export function balancesByAccount(entries: CreditEntry[]): Map<string, number> {
  const balances = new Map<string, number>();
  for (const entry of entries) {
    const amount = randToCents(entry.amount);
    if (amount === null) continue;
    const signed = entry.entry_type === 'charge' ? amount : entry.entry_type === 'payment' ? -amount : 0;
    balances.set(entry.account_id, (balances.get(entry.account_id) ?? 0) + signed);
  }
  return balances;
}

export function totalOwed(balances: Map<string, number>): number {
  let total = 0;
  for (const value of balances.values()) if (value > 0) total += value;
  return total;
}

export type BookOrder = { status: string; total: number | string; created_at: string };
export type BookExpense = { amount: number | string; expense_date: string };
export type BookDay = { key: string; sales: number; expenses: number; profit: number };

/** Daily sales (collected or delivered orders only), expenses and profit, newest day first. All in cents. */
export function dailyBooks(orders: BookOrder[], expenses: BookExpense[]): BookDay[] {
  const days = new Map<string, { sales: number; expenses: number }>();
  const slot = (key: string) => {
    const existing = days.get(key);
    if (existing) return existing;
    const created = { sales: 0, expenses: 0 };
    days.set(key, created);
    return created;
  };
  for (const order of orders) {
    if (order.status !== 'collected' && order.status !== 'delivered') continue;
    const total = randToCents(order.total);
    if (total === null) continue;
    slot(dayKey(new Date(order.created_at))).sales += total;
  }
  for (const expense of expenses) {
    const amount = randToCents(expense.amount);
    if (amount === null) continue;
    slot(expense.expense_date).expenses += amount;
  }
  return [...days.entries()]
    .map(([key, v]) => ({ key, sales: v.sales, expenses: v.expenses, profit: v.sales - v.expenses }))
    .sort((a, b) => (a.key < b.key ? 1 : -1));
}
