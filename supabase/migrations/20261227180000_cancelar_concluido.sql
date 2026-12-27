-- Cancelar um pedido já concluído, para o reembolso: ele sai das vendas em um passo só. Reabrir o
-- devolve a "Concluído", na data de antes. Substitui a função inteira, já com a trava de `privacidade`.
create or replace function public.set_order_status(order_id uuid, from_status public.order_status, to_status public.order_status)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  found_order public.orders;
  steps public.order_status[];
  is_allowed boolean;
begin
  if not private.is_admin() then
    raise exception 'só para o administrador' using errcode = '42501';
  end if;
  if set_order_status.to_status is null then
    raise exception 'status de destino vazio' using errcode = '22023';
  end if;

  -- A trava faz duas mudanças ao mesmo tempo passarem uma de cada vez.
  select o.* into found_order from public.orders as o where o.id = set_order_status.order_id for update;
  if not found then
    raise exception 'pedido inexistente' using errcode = 'P0002';
  end if;
  if found_order.status is distinct from set_order_status.from_status then
    return jsonb_build_object('result', 'stale', 'status', found_order.status);
  end if;

  steps := array[
    'pending', 'confirmed', 'preparing',
    case found_order.fulfillment when 'pickup' then 'ready' else 'out' end,
    'completed'
  ]::public.order_status[];

  is_allowed := case
    -- Sem dono, não volta à cozinha: só se cancela.
    when found_order.personal_data_erased_at is not null and set_order_status.to_status <> 'cancelled' then false
    -- Reabrir volta à última etapa por que passou.
    when found_order.status = 'cancelled' then set_order_status.to_status = case
      when found_order.completed_at is not null then 'completed'
      when found_order.out_at is not null then 'out'
      when found_order.ready_at is not null then 'ready'
      when found_order.preparing_at is not null then 'preparing'
      when found_order.confirmed_at is not null then 'confirmed'
      else 'pending'
    end::public.order_status
    -- O concluído também se cancela: é o reembolso. O horário da conclusão fica, para desfazer.
    when set_order_status.to_status = 'cancelled' then true
    -- A vizinha, para a frente ou para trás.
    else abs(array_position(steps, set_order_status.to_status) - array_position(steps, found_order.status)) = 1
  end;
  -- Nulo (etapa que não é deste tipo de pedido) também recusa.
  if is_allowed is not true then
    return jsonb_build_object('result', 'not_allowed', 'status', found_order.status);
  end if;

  update public.orders as o set
    status = set_order_status.to_status,
    confirmed_at = private.step_time('confirmed', set_order_status.to_status, o.confirmed_at),
    preparing_at = private.step_time('preparing', set_order_status.to_status, o.preparing_at),
    ready_at = private.step_time('ready', set_order_status.to_status, o.ready_at),
    out_at = private.step_time('out', set_order_status.to_status, o.out_at),
    completed_at = private.step_time('completed', set_order_status.to_status, o.completed_at),
    cancelled_at = private.step_time('cancelled', set_order_status.to_status, o.cancelled_at)
  where o.id = set_order_status.order_id;

  return jsonb_build_object('result', 'ok', 'status', set_order_status.to_status);
end $$;
