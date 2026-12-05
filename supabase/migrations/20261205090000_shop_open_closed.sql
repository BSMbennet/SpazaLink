-- Lets a seller mark the shop open or closed. A closed shop cannot receive new orders.
-- The rule is enforced inside the database order function, so no client can skip it.

begin;

alter table public.shops add column if not exists is_open boolean not null default true;

-- Sellers may change only this one new column directly. Name, fee, status etc. keep their own rules.
grant update (is_open) on public.shops to authenticated;

-- Add the closed-shop check to the existing order function by patching its current text, so the
-- rest of the function (stock locking, fees, notifications) stays exactly as it is now.
do $patch$
declare
  v_def text;
  v_anchor constant text := E'  if p_fulfillment = ''collection''::public.fulfillment_type and not v_shop.offers_collection then';
  v_check constant text := E'  if not v_shop.is_open then\n    raise exception using errcode = ''P0001'', message = ''SHOP_CLOSED'';\n  end if;\n\n';
begin
  select pg_get_functiondef(p.oid) into v_def
  from pg_proc p
  where p.proname = 'create_cash_order' and p.pronamespace = 'private'::regnamespace;

  if v_def is null then
    raise exception 'private.create_cash_order was not found';
  end if;
  if v_def like '%SHOP_CLOSED%' then
    return; -- already patched
  end if;
  if position(v_anchor in v_def) = 0 then
    raise exception 'order function text changed; the closed-shop check was not added';
  end if;

  v_def := replace(v_def, v_anchor, v_check || v_anchor);
  execute v_def;
end
$patch$;

commit;
