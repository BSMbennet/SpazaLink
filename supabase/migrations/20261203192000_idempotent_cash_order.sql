-- Safe retries for orders. The phone sends the same request id every time it retries one order,
-- so a dropped connection can never place the order twice or take the stock twice.

begin;

alter table public.orders add column if not exists client_request_id uuid;

create unique index if not exists orders_buyer_request_uidx
  on public.orders (buyer_id, client_request_id)
  where client_request_id is not null;

create or replace function private.create_cash_order_once(
  p_request_id uuid,
  p_shop_id uuid,
  p_fulfillment public.fulfillment_type,
  p_delivery_address text,
  p_buyer_note text,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_existing public.orders%rowtype;
  v_result jsonb;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'AUTHENTICATION_REQUIRED';
  end if;
  if p_request_id is null then
    raise exception using errcode = '22023', message = 'REQUEST_ID_REQUIRED';
  end if;

  -- Two retries of the same order arriving together are handled one after the other.
  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text || ':' || p_request_id::text, 0));

  select * into v_existing from public.orders
  where buyer_id = v_user_id and client_request_id = p_request_id;
  if found then
    return jsonb_build_object('order_id', v_existing.id, 'order_number', v_existing.order_number,
                              'total', v_existing.total, 'repeated', true);
  end if;

  v_result := private.create_cash_order(p_shop_id, p_fulfillment, p_delivery_address, p_buyer_note, p_items);

  update public.orders set client_request_id = p_request_id
  where id = (v_result->>'order_id')::uuid and buyer_id = v_user_id;

  return v_result;
end;
$$;

revoke all on function private.create_cash_order_once(uuid, uuid, public.fulfillment_type, text, text, jsonb) from public, anon;
grant execute on function private.create_cash_order_once(uuid, uuid, public.fulfillment_type, text, text, jsonb) to authenticated;

create or replace function public.create_cash_order_once(
  p_request_id uuid, p_shop_id uuid, p_fulfillment public.fulfillment_type,
  p_delivery_address text, p_buyer_note text, p_items jsonb
)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.create_cash_order_once(p_request_id, p_shop_id, p_fulfillment, p_delivery_address, p_buyer_note, p_items); $$;

revoke all on function public.create_cash_order_once(uuid, uuid, public.fulfillment_type, text, text, jsonb) from public, anon;
grant execute on function public.create_cash_order_once(uuid, uuid, public.fulfillment_type, text, text, jsonb) to authenticated;

commit;
