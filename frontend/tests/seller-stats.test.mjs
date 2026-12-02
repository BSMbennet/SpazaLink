import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { summariseOrders, dayKey } from '../src/lib/seller-stats.ts';

const now = new Date('2026-12-02T13:50:00Z'); // 15:50 in South Africa
const order = (status, total, fee, created_at) => ({ status, total, platform_fee: fee, created_at });

test('only collected or delivered orders count as sales and earnings', () => {
  const stats = summariseOrders([
    order('collected', '100.00', '0', '2026-12-02T08:00:00Z'),
    order('delivered', 50, 5, '2026-12-02T09:00:00Z'),
    order('placed', 999, 0, '2026-12-02T10:00:00Z'),
    order('cancelled', 999, 0, '2026-12-02T10:00:00Z'),
    order('refunded', 999, 0, '2026-12-02T10:00:00Z'),
  ], now);
  assert.equal(stats.todaySales, 150);
  assert.equal(stats.weekSales, 150);
  assert.equal(stats.weekEarnings, 145);
  assert.equal(stats.todayOrders, 3); // collected, delivered and placed; not cancelled or refunded
});

test('days follow South African time, not UTC', () => {
  // 22:30 UTC on 1 Dec is 00:30 on 2 Dec in South Africa, so it belongs to today.
  assert.equal(dayKey(new Date('2026-12-01T22:30:00Z')), '2026-12-02');
  const stats = summariseOrders([order('collected', 20, 0, '2026-12-01T22:30:00Z')], now);
  assert.equal(stats.todaySales, 20);
  assert.equal(stats.perDay.at(-1).sales, 20);
});

test('the chart has seven days ending today and ignores older orders', () => {
  const stats = summariseOrders([
    order('collected', 40, 0, '2026-11-26T10:00:00Z'),
    order('collected', 500, 0, '2026-11-20T10:00:00Z'),
  ], now);
  assert.equal(stats.perDay.length, 7);
  assert.equal(stats.perDay.at(-1).key, '2026-12-02');
  assert.equal(stats.perDay[0].key, '2026-11-26');
  assert.equal(stats.weekSales, 40);
});

test('no orders gives zeros and bad dates are skipped', () => {
  const stats = summariseOrders([order('collected', 10, 0, 'not a date')], now);
  assert.deepEqual([stats.todaySales, stats.weekSales, stats.weekEarnings, stats.todayOrders], [0, 0, 0, 0]);
});

test('the seller frame is limited to approved sellers and used for the dashboard', () => {
  const read = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
  assert.match(read('lib/seller-context.ts'), /role !== 'seller'\) return null/);
  assert.match(read('components/seller/seller-shell.tsx'), /if \(!seller\) return <>\{children\}<\/>/);
  assert.match(read('app/dashboard/page.tsx'), /isSeller\) return <SellerShell><SellerDashboard/);
  assert.match(read('app/seller/layout.tsx'), /SellerShell/);
});

test('the warm theme applies to every page, not only the seller frame', () => {
  const read = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
  const layout = read('app/layout.tsx');
  assert.ok(layout.indexOf("./globals.css") < layout.indexOf("./theme.css"), 'theme loads after globals so it wins');
  const css = read('app/theme.css');
  assert.match(css, /^:root, \.seller-app \{/m);
  assert.match(css, /^body::before \{ display: none; \}/m);
  assert.doesNotMatch(css, /body:has\(\.seller-app\)::before/);
});

test('wrong addresses show a helpful page with ways forward', () => {
  const read = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
  const general = read('app/not-found.tsx');
  assert.match(general, /href="\/"/);
  assert.match(general, /href="\/marketplace"/);
  assert.match(read('app/orders/[id]/not-found.tsx'), /href="\/orders"/);
});
