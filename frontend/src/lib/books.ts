// Credit book and bookkeeping maths. Pure functions, so they can be tested without a database.
// Money is kept in whole cents (integers) to avoid rounding errors.
import { dayKey } from './seller-stats.ts';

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

export type CreditEntry = { customer_id: string; kind: string; amount_cents: number | string };

/** Amount each customer owes: credit given minus payments received. Never below zero is NOT forced; an overpayment shows as negative. */
export function balancesByCustomer(entries: CreditEntry[]): Map<string, number> {
  const balances = new Map<string, number>();
  for (const entry of entries) {
    const amount = Number(entry.amount_cents);
    if (!Number.isFinite(amount)) continue;
    const signed = entry.kind === 'credit' ? amount : entry.kind === 'payment' ? -amount : 0;
    balances.set(entry.customer_id, (balances.get(entry.customer_id) ?? 0) + signed);
  }
  return balances;
}

export function totalOwed(balances: Map<string, number>): number {
  let total = 0;
  for (const value of balances.values()) if (value > 0) total += value;
  return total;
}

export type BookOrder = { status: string; total: number | string; created_at: string };
export type BookExpense = { amount_cents: number | string; spent_on: string };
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
    const total = Math.round(Number(order.total) * 100);
    if (!Number.isFinite(total)) continue;
    slot(dayKey(new Date(order.created_at))).sales += total;
  }
  for (const expense of expenses) {
    const amount = Number(expense.amount_cents);
    if (!Number.isFinite(amount)) continue;
    slot(expense.spent_on).expenses += amount;
  }
  return [...days.entries()]
    .map(([key, v]) => ({ key, sales: v.sales, expenses: v.expenses, profit: v.sales - v.expenses }))
    .sort((a, b) => (a.key < b.key ? 1 : -1));
}
