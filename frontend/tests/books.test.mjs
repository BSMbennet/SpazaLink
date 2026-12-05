import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRandToCents, formatCents, balancesByAccount, totalOwed, dailyBooks } from '../src/lib/books.ts';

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

test('credit book balance is charges minus payments, per customer', () => {
  const balances = balancesByAccount([
    { account_id: 'a', entry_type: 'charge', amount: '50.00' },
    { account_id: 'a', entry_type: 'charge', amount: 25 },
    { account_id: 'a', entry_type: 'payment', amount: '30.00' },
    { account_id: 'b', entry_type: 'charge', amount: '10.10' },
    { account_id: 'b', entry_type: 'payment', amount: '10.10' },
    { account_id: 'c', entry_type: 'payment', amount: 2 },
    { account_id: 'd', entry_type: 'adjustment', amount: 9.99 },
    { account_id: 'e', entry_type: 'charge', amount: 'oops' },
  ]);
  assert.equal(balances.get('a'), 4500);
  assert.equal(balances.get('b'), 0, 'cents are exact: 10.10 - 10.10');
  assert.equal(balances.get('c'), -200);
  assert.equal(balances.get('d'), 0, 'adjustments are left out of totals');
  assert.equal(balances.has('e'), false);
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
    [{ amount: '15.00', expense_date: '2026-12-02' }, { amount: 3, expense_date: '2026-11-30' }],
  );
  assert.deepEqual(days.map(d => d.key), ['2026-12-02', '2026-12-01', '2026-11-30']);
  assert.deepEqual(days[0], { key: '2026-12-02', sales: 6550, expenses: 1500, profit: 5050 });
  assert.equal(days[2].profit, -300, 'an expense-only day shows a loss');
});

test('a late-night order counts on the South African day, not the UTC day', () => {
  const [day] = dailyBooks([{ status: 'collected', total: 10, created_at: '2026-12-02T23:30:00Z' }], []);
  assert.equal(day.key, '2026-12-03');
});
