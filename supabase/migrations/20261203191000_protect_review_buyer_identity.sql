-- The reviews table and its row level security policies already exist (initial schema):
-- anyone can read reviews, and only the buyer of a collected or delivered order can add one.
-- This migration only limits which columns can be read or written through the public API.
-- It hides the buyer's identity (buyer_id) from everyone, and removes privileges nobody needs.
-- It does not change any policy and does not touch any data.

begin;

revoke all on public.reviews from anon, public, authenticated;
grant select (id, order_id, shop_id, rating, comment, created_at) on public.reviews to anon, authenticated;
grant insert (order_id, buyer_id, shop_id, rating, comment) on public.reviews to authenticated;

commit;
