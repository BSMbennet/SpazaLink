-- Credit book (mali / ukhelo) and simple bookkeeping.
-- Private to the shop owner: no buyer, agent or other seller can read these rows.
-- Admins are deliberately NOT given access (POPIA: credit data stays with the seller).

begin;

create table public.credit_customers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 80),
  phone text check (phone is null or char_length(phone) <= 20),
  created_at timestamptz not null default now()
);

create table public.credit_entries (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  customer_id uuid not null references public.credit_customers(id) on delete cascade,
  kind text not null check (kind in ('credit', 'payment')),
  amount_cents bigint not null check (amount_cents > 0 and amount_cents <= 100000000),
  note text check (note is null or char_length(note) <= 200),
  created_at timestamptz not null default now()
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  amount_cents bigint not null check (amount_cents > 0 and amount_cents <= 100000000),
  note text check (note is null or char_length(note) <= 200),
  spent_on date not null default current_date,
  created_at timestamptz not null default now()
);

create index credit_customers_shop_idx on public.credit_customers (shop_id);
create index credit_entries_shop_idx on public.credit_entries (shop_id);
create index credit_entries_customer_idx on public.credit_entries (customer_id, created_at desc);
create index expenses_shop_day_idx on public.expenses (shop_id, spent_on desc);

alter table public.credit_customers enable row level security;
alter table public.credit_entries enable row level security;
alter table public.expenses enable row level security;

revoke all on public.credit_customers, public.credit_entries, public.expenses from anon, public;
grant select, insert, update, delete on public.credit_customers to authenticated;
grant select, insert, delete on public.credit_entries to authenticated;
grant select, insert, delete on public.expenses to authenticated;

create policy credit_customers_owner on public.credit_customers for all to authenticated
  using (exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = (select auth.uid())));

-- An entry must belong to a customer of the same shop.
create policy credit_entries_owner on public.credit_entries for all to authenticated
  using (exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = (select auth.uid())))
  with check (
    exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = (select auth.uid()))
    and exists (select 1 from public.credit_customers c where c.id = customer_id and c.shop_id = credit_entries.shop_id)
  );

create policy expenses_owner on public.expenses for all to authenticated
  using (exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = (select auth.uid())));

commit;
