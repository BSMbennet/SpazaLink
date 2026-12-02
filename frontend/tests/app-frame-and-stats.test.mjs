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

test('every signed-in person gets an app frame by role, and visitors get the site header', () => {
  const read = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
  const context = read('lib/app-context.ts');
  assert.match(context, /profile\?\.role === 'seller' \|\| profile\?\.role === 'admin'/);
  assert.match(context, /return app\?\.role === 'seller' \? app : null/);
  assert.match(read('app/layout.tsx'), /<AppShell>\{children\}<\/AppShell>/);
  const shell = read('components/app/app-shell.tsx');
  assert.match(shell, /if \(!app\) return <><SiteHeader \/>\{children\}<\/>/);
  assert.match(shell, /CartBell/);
  const nav = read('components/app/app-nav.tsx');
  assert.match(nav, /href: '\/cart', label: 'Cart'/);
  assert.match(nav, /href: '\/seller\/orders', label: 'Orders'/);
  assert.match(read('app/dashboard/page.tsx'), /app\.role === 'seller' \? <SellerDashboard \/> : <BuyerDashboard \/>/);
});

test('the warm theme applies to every page, not only the seller frame', () => {
  const read = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
  const layout = read('app/layout.tsx');
  assert.ok(layout.indexOf("./globals.css") < layout.indexOf("./theme.css"), 'theme loads after globals so it wins');
  const css = read('app/theme.css');
  const globals = read('app/globals.css');
  assert.match(globals, /--bg: #f4efe7/);
  assert.doesNotMatch(globals + css, /0b1424|grid-line|body::before|seller-app/);
});

test('wrong addresses show a helpful page with ways forward', () => {
  const read = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
  const general = read('app/not-found.tsx');
  assert.match(general, /href="\/"/);
  assert.match(general, /href="\/marketplace"/);
  assert.match(read('app/orders/[id]/not-found.tsx'), /href="\/orders"/);
});
