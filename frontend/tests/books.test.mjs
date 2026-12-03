import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRandToCents, formatCents, balancesByCustomer, totalOwed, dailyBooks } from '../src/lib/books.ts';

test('parses rand amounts into cents and rejects unclear input', () => {
  assert.equal(parseRandToCents('12'), 1200);
  assert.equal(parseRandToCents('12.5'), 1250);
  assert.equal(parseRandToCents('R 1 200,05'), 120005);
  for (const bad of ['', '0', '-5', 'abc', '1.234', '12..5', '1e3', '999999999']) assert.equal(parseRandToCents(bad), null, bad);
});

test('formats cents as rand', () => {
  assert.equal(formatCents(0), 'R0.00');
  assert.equal(formatCents(123456), 'R1 234.56');
  assert.equal(formatCents(-500), '-R5.00');
});

test('credit book balance is credit minus payments, per customer', () => {
  const balances = balancesByCustomer([
    { customer_id: 'a', kind: 'credit', amount_cents: 5000 },
    { customer_id: 'a', kind: 'credit', amount_cents: '2500' },
    { customer_id: 'a', kind: 'payment', amount_cents: 3000 },
    { customer_id: 'b', kind: 'credit', amount_cents: 1000 },
    { customer_id: 'b', kind: 'payment', amount_cents: 1000 },
    { customer_id: 'c', kind: 'payment', amount_cents: 200 },
    { customer_id: 'd', kind: 'weird', amount_cents: 999 },
  ]);
  assert.equal(balances.get('a'), 4500);
  assert.equal(balances.get('b'), 0);
  assert.equal(balances.get('c'), -200);
  assert.equal(balances.get('d'), 0);
  assert.equal(totalOwed(balances), 4500, 'overpayments do not reduce what others owe');
});

test('daily books count only collected or delivered orders and subtract expenses', () => {
  const days = dailyBooks(
    [
      { status: 'collected', total: '45.50', created_at: '2026-12-02T10:00:00Z' },
      { status: 'delivered', total: 20, created_at: '2026-12-02T12:00:00Z' },
      { status: 'placed', total: 99, created_at: '2026-12-02T12:00:00Z' },
      { status: 'cancelled', total: 99, created_at: '2026-12-02T12:00:00Z' },
      { status: 'refunded', total: 99, created_at: '2026-12-02T12:00:00Z' },
      { status: 'collected', total: 10, created_at: '2026-12-01T10:00:00Z' },
    ],
    [{ amount_cents: 1500, spent_on: '2026-12-02' }, { amount_cents: 300, spent_on: '2026-11-30' }],
  );
  assert.deepEqual(days.map(d => d.key), ['2026-12-02', '2026-12-01', '2026-11-30']);
  assert.deepEqual(days[0], { key: '2026-12-02', sales: 6550, expenses: 1500, profit: 5050 });
  assert.equal(days[2].profit, -300, 'an expense-only day shows a loss');
});

test('a late-night order counts on the South African day, not the UTC day', () => {
  const [day] = dailyBooks([{ status: 'collected', total: 10, created_at: '2026-12-02T23:30:00Z' }], []);
  assert.equal(day.key, '2026-12-03');
});
