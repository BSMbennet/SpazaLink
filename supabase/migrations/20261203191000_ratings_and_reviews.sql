-- Ratings and reviews. Only the buyer of a collected or delivered order can review it, once.
-- Reviews are public to read, but the buyer's identity is not exposed (column grants omit buyer_id).

begin;

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  shop_id uuid not null references public.shops(id) on delete cascade,
  buyer_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text check (comment is null or char_length(comment) <= 500),
  created_at timestamptz not null default now()
);

create index reviews_shop_idx on public.reviews (shop_id, created_at desc);
create index reviews_buyer_idx on public.reviews (buyer_id);

alter table public.reviews enable row level security;

revoke all on public.reviews from anon, public, authenticated;
grant select (id, order_id, shop_id, rating, comment, created_at) on public.reviews to anon, authenticated;
grant insert (order_id, shop_id, rating, comment) on public.reviews to authenticated;

-- Anyone can read reviews of shops that are live.
create policy reviews_read_active_shops on public.reviews for select to anon, authenticated
  using (exists (select 1 from public.shops s where s.id = shop_id and s.status = 'active'));

-- A buyer can review only their own finished order, for the shop that order was placed with.
create policy reviews_insert_own_finished_order on public.reviews for insert to authenticated
  with check (
    buyer_id = (select auth.uid())
    and exists (
      select 1 from public.orders o
      where o.id = order_id
        and o.buyer_id = (select auth.uid())
        and o.shop_id = reviews.shop_id
        and o.status in ('collected', 'delivered')
    )
  );

commit;
