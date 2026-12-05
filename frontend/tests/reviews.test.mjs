import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseRating, summariseRatings, ratingsByShop, ratingLabel } from '../src/lib/reviews.ts';

const sql = readFileSync(new URL('../../supabase/migrations/20261203191000_protect_review_buyer_identity.sql', import.meta.url), 'utf8');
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

test('the migration hides the buyer identity and changes no policy or data', () => {
  const code = sql.replace(/--.*$/gm, '');
  assert.doesNotMatch(code, /create table|create policy|drop policy|insert into|update |delete from/i);
  const selectGrant = code.match(/grant select \(([^)]*)\)/)?.[1] ?? '';
  assert.doesNotMatch(selectGrant, /buyer_id/);
  assert.match(code, /grant insert \(order_id, buyer_id, shop_id, rating, comment\) on public\.reviews to authenticated/);
  assert.doesNotMatch(code, /grant (update|delete)/);
});

test('the review action reads shop and buyer from the order, not from the browser', () => {
  assert.match(action, /eq\('buyer_id', userId\)/);
  assert.doesNotMatch(action, /formData\.get\('shopId'\)/);
  assert.match(action, /order\.shop_id/);
  assert.match(action, /buyer_id: userId/);
});

test('marketplace shows the star rating next to the shop name', () => {
  const page = readFileSync(new URL('../src/app/marketplace/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /ratingLabel\(ratings\.get\(shop\?\.id/);
});
