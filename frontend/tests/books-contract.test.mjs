import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sql = readFileSync(new URL('../../supabase/migrations/20261203190000_tighten_credit_and_expense_grants.sql', import.meta.url), 'utf8');
const actions = readFileSync(new URL('../src/app/actions/books.ts', import.meta.url), 'utf8');
const pages = ['credit', 'books'].map(name => readFileSync(new URL(`../src/app/seller/${name}/page.tsx`, import.meta.url), 'utf8')).join('\n');

test('the migration only removes privileges: no new tables, no policy changes, no data changes', () => {
  const code = sql.replace(/--.*$/gm, '');
  assert.doesNotMatch(code, /create table|create policy|drop policy|alter policy|insert into|update |delete from/i);
  assert.match(code, /revoke all on public\.credit_accounts, public\.credit_entries, public\.expenses from anon, public/);
});

test('the app uses the existing credit_accounts, credit_entries and expenses columns', () => {
  const all = actions + pages;
  for (const name of ['credit_accounts', 'credit_entries', 'customer_name', 'account_id', 'entry_type', 'expense_date']) assert.match(all, new RegExp(name));
  assert.doesNotMatch(all, /credit_customers|amount_cents|spent_on/);
});

test('server actions find the shop from the signed-in user, never from the browser', () => {
  assert.match(actions, /eq\('owner_id', userId\)/);
  assert.doesNotMatch(actions, /formData\.get\('shopId'\)/);
  assert.match(actions, /profile\?\.role !== 'seller'/);
  assert.match(actions, /from\('credit_accounts'\)\.select\('id'\)\.eq\('id', customerId\)\.eq\('shop_id', shopId\)/);
});
