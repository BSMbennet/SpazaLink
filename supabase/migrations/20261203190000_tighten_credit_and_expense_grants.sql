-- The credit book and expense tables already exist (initial schema) with owner-only row level security.
-- This migration only removes table privileges nobody needs, so the database stays safe even if a
-- policy is ever changed by mistake. It does not change any policy and does not touch any data.
--
-- Not changed here on purpose, because it needs the owner's decision: the existing policies let an
-- administrator read and manage credit accounts and entries. The project rule is that the credit
-- book stays private to the seller.

begin;

revoke all on public.credit_accounts, public.credit_entries, public.expenses from anon, public;
revoke truncate, references, trigger on public.credit_accounts, public.credit_entries, public.expenses from authenticated;

commit;
