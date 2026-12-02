// Numbers for the seller dashboard. Pure functions, so they can be tested without a database.
// All days are South African days, not the server's day.

export const LOW_STOCK_LIMIT = 5;
const TIME_ZONE = 'Africa/Johannesburg';
const FINISHED = new Set(['collected', 'delivered']);
const NOT_COUNTED = new Set(['cancelled', 'refunded']);

export type StatOrder = {
  status: string;
  total: number | string;
  platform_fee: number | string | null;
  created_at: string;
};

export type DaySales = { key: string; label: string; sales: number };

export type SellerStats = {
  todaySales: number;
  todayOrders: number;
  weekSales: number;
  weekEarnings: number;
  perDay: DaySales[];
};

const keyFormat = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });
const labelFormat = new Intl.DateTimeFormat('en-ZA', { timeZone: TIME_ZONE, weekday: 'short' });

export function dayKey(date: Date): string {
  return keyFormat.format(date);
}

const cents = (value: number) => Math.round(value * 100) / 100;

export function summariseOrders(orders: StatOrder[], now: Date = new Date(), days = 7): SellerStats {
  // Walk back from today in 24-hour steps; South Africa has no daylight saving, so this is safe.
  const perDay: DaySales[] = [];
  for (let back = days - 1; back >= 0; back -= 1) {
    const date = new Date(now.getTime() - back * 86_400_000);
    perDay.push({ key: dayKey(date), label: labelFormat.format(date), sales: 0 });
  }
  const byKey = new Map(perDay.map(day => [day.key, day]));
  const today = dayKey(now);

  let todaySales = 0;
  let todayOrders = 0;
  let weekSales = 0;
  let weekEarnings = 0;

  for (const order of orders) {
    const created = new Date(order.created_at);
    if (Number.isNaN(created.getTime())) continue;
    const key = dayKey(created);
    const day = byKey.get(key);
    if (!day) continue;
    const total = Number(order.total) || 0;
    const fee = Number(order.platform_fee ?? 0) || 0;
    if (key === today && !NOT_COUNTED.has(order.status)) todayOrders += 1;
    if (!FINISHED.has(order.status)) continue;
    day.sales = cents(day.sales + total);
    weekSales += total;
    weekEarnings += total - fee;
    if (key === today) todaySales += total;
  }

  return {
    todaySales: cents(todaySales),
    todayOrders,
    weekSales: cents(weekSales),
    weekEarnings: cents(weekEarnings),
    perDay,
  };
}

/** The first day of the window, so the database is asked only for the days that are shown. */
export function windowStart(now: Date = new Date(), days = 7): string {
  return new Date(now.getTime() - days * 86_400_000).toISOString();
}
