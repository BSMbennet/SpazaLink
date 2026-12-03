import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sql = readFileSync(new URL('../../supabase/migrations/20261203190000_credit_book_and_bookkeeping.sql', import.meta.url), 'utf8');
const actions = readFileSync(new URL('../src/app/actions/books.ts', import.meta.url), 'utf8');

test('credit book and expense tables have row level security and owner-only policies', () => {
  for (const table of ['credit_customers', 'credit_entries', 'expenses']) {
    assert.match(sql, new RegExp(`alter table public\\.${table} enable row level security`));
    assert.match(sql, new RegExp(`revoke all on [^;]*public\\.${table}[^;]*from anon`));
  }
  assert.equal((sql.match(/create policy/g) ?? []).length, 3);
  assert.equal((sql.match(/s\.owner_id = \(select auth\.uid\(\)\)/g) ?? []).length >= 4, true);
  assert.doesNotMatch(sql.replace(/--.*$/gm, ''), /is_admin|admin/i, 'admins must not read credit data');
});

test('a credit entry must belong to a customer of the same shop, and amounts must be positive', () => {
  assert.match(sql, /c\.shop_id = credit_entries\.shop_id/);
  assert.match(sql, /amount_cents bigint not null check \(amount_cents > 0/);
});

test('server actions find the shop from the signed-in user, never from the browser', () => {
  assert.match(actions, /eq\('owner_id', userId\)/);
  assert.doesNotMatch(actions, /formData\.get\('shopId'\)/);
  assert.match(actions, /profile\?\.role !== 'seller'/);
});
