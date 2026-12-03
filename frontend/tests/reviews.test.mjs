import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseRating, summariseRatings, ratingsByShop, ratingLabel } from '../src/lib/reviews.ts';

const sql = readFileSync(new URL('../../supabase/migrations/20261203191000_ratings_and_reviews.sql', import.meta.url), 'utf8');
const action = readFileSync(new URL('../src/app/actions/reviews.ts', import.meta.url), 'utf8');

test('only whole ratings from 1 to 5 are accepted', () => {
  assert.equal(parseRating('5'), 5);
  for (const bad of ['', '0', '6', '3.5', 'x', '-1', '10']) assert.equal(parseRating(bad), null, bad);
});

test('average is rounded to one decimal and empty shops show no rating', () => {
  assert.deepEqual(summariseRatings([5, 4, 4]), { count: 3, average: 4.3 });
  assert.deepEqual(summariseRatings([]), { count: 0, average: null });
  assert.deepEqual(summariseRatings([0, 9, 'x', 3]), { count: 1, average: 3 }, 'invalid values are ignored');
  assert.equal(ratingLabel(summariseRatings([])), null);
  assert.equal(ratingLabel(summariseRatings([5])), '★ 5.0 (1 review)');
});

test('ratings are grouped per shop', () => {
  const map = ratingsByShop([{ shop_id: 'a', rating: 5 }, { shop_id: 'a', rating: 3 }, { shop_id: 'b', rating: 1 }]);
  assert.deepEqual(map.get('a'), { count: 2, average: 4 });
  assert.deepEqual(map.get('b'), { count: 1, average: 1 });
});

test('database lets only the buyer of a finished order review it, once, without exposing the buyer', () => {
  assert.match(sql, /order_id uuid not null unique/);
  assert.match(sql, /enable row level security/);
  assert.match(sql, /o\.buyer_id = \(select auth\.uid\(\)\)/);
  assert.match(sql, /o\.status in \('collected', 'delivered'\)/);
  assert.match(sql, /o\.shop_id = reviews\.shop_id/);
  const selectGrant = sql.match(/grant select \(([^)]*)\)/)?.[1] ?? '';
  assert.doesNotMatch(selectGrant, /buyer_id/);
  assert.doesNotMatch(sql, /grant (update|delete)/);
});

test('the review action reads shop and buyer from the order, not from the browser', () => {
  assert.match(action, /eq\('buyer_id', userId\)/);
  assert.doesNotMatch(action, /formData\.get\('shopId'\)/);
  assert.match(action, /order\.shop_id/);
});
