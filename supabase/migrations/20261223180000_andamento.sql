-- Andamento do pedido: mudança de status e de pagamento, a leitura do cliente e os sinais em
-- tempo real. As tabelas continuam sem escrita pela API.

-- A ordem do enum é a das etapas, com `cancelled` por último: uma regra só vale para os seis
-- horários. Acima do destino, apaga; no destino, grava (ou mantém o original); abaixo, mantém.
create function private.step_time(step public.order_status, target public.order_status, stamped timestamptz)
returns timestamptz
language sql stable set search_path = ''
as $$
  select case when step > target then null when step = target then coalesce(stamped, now()) else stamped end;
$$;

create function public.set_order_status(order_id uuid, from_status public.order_status, to_status public.order_status)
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
    -- Reabrir volta à última etapa por que passou.
    when found_order.status = 'cancelled' then set_order_status.to_status = case
      when found_order.out_at is not null then 'out'
      when found_order.ready_at is not null then 'ready'
      when found_order.preparing_at is not null then 'preparing'
      when found_order.confirmed_at is not null then 'confirmed'
      else 'pending'
    end::public.order_status
    when set_order_status.to_status = 'cancelled' then found_order.status <> 'completed'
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
comment on function public.set_order_status(uuid, public.order_status, public.order_status) is
  'Muda o status de um pedido, só para o administrador. Recusa se o status já não é o que a tela mostrava.';

create function public.set_payment_status(order_id uuid, to_status public.payment_status) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  current_status public.payment_status;
begin
  if not private.is_admin() then
    raise exception 'só para o administrador' using errcode = '42501';
  end if;
  if set_payment_status.to_status is null then
    raise exception 'status de destino vazio' using errcode = '22023';
  end if;

  select o.payment_status into current_status
  from public.orders as o where o.id = set_payment_status.order_id for update;
  if not found then
    raise exception 'pedido inexistente' using errcode = 'P0002';
  end if;

  -- Repetir não grava nada, e por isso não gera sinal.
  if current_status <> set_payment_status.to_status then
    update public.orders as o set payment_status = set_payment_status.to_status
    where o.id = set_payment_status.order_id;
  end if;

  return jsonb_build_object('result', 'ok', 'status', set_payment_status.to_status);
end $$;
comment on function public.set_payment_status(uuid, public.payment_status) is
  'Marca o pagamento de um pedido, só para o administrador. Não depende do status do pedido.';

-- Sem telefone, nome, endereço nem id: links são repassados.
create function public.get_public_order(token uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'number', o.number,
    'status', o.status,
    'fulfillment', o.fulfillment,
    'created_at', o.created_at,
    'scheduled_for', o.scheduled_for,
    'confirmed_at', o.confirmed_at,
    'preparing_at', o.preparing_at,
    'ready_at', o.ready_at,
    'out_at', o.out_at,
    'completed_at', o.completed_at,
    'cancelled_at', o.cancelled_at,
    'eta_minutes', case o.fulfillment
      when 'delivery' then (select z.eta_minutes from public.delivery_zones as z where z.id = o.delivery_zone_id)
      else (select s.pickup_minutes from public.restaurant_settings as s)
    end,
    'neighborhood', o.address_neighborhood,
    'items', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'name', i.name,
        'quantity', i.quantity,
        'unit_price_cents', i.unit_price_cents,
        'unit_discount_cents', i.unit_discount_cents,
        'note', i.note,
        'options', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'group_name', p.group_name,
            'name', p.name,
            'price_cents', p.price_cents,
            'quantity', p.quantity
          ) order by p.created_at), '[]')
          from public.order_item_options as p where p.order_item_id = i.id
        )
      ) order by i.created_at), '[]')
      from public.order_items as i where i.order_id = o.id
    ),
    'subtotal_cents', o.subtotal_cents,
    'discount_cents', o.discount_cents,
    'delivery_fee_cents', o.delivery_fee_cents,
    'total_cents', o.total_cents,
    'payment_method', o.payment_method,
    'payment_status', o.payment_status,
    'change_for_cents', o.change_for_cents,
    'pix', case when o.payment_method = 'pix' and o.payment_status = 'pending' and o.status <> 'cancelled' then (
      select jsonb_build_object('key', s.pix_key, 'name', s.pix_name, 'city', s.pix_city)
      from public.restaurant_settings as s
      where num_nonnulls(s.pix_key, s.pix_name, s.pix_city) = 3
    ) end
  )
  from public.orders as o
  where o.public_token = get_public_order.token;
$$;
comment on function public.get_public_order(uuid) is
  'O que a página do cliente mostra, pelo código secreto do link; nulo quando o pedido não existe.';

grant execute on function
  public.set_order_status(uuid, public.order_status, public.order_status),
  public.set_payment_status(uuid, public.payment_status)
  to authenticated;
grant execute on function public.get_public_order(uuid) to service_role;

-- Sinais sem dado nenhum: quem recebe busca de novo no servidor. Toda escrita em `orders` já
-- roda como `postgres`, então a função não precisa ser `security definer`.
create function private.signal_order_change() returns trigger
language plpgsql set search_path = ''
as $$
begin
  -- Sem o Realtime, o pedido é gravado do mesmo jeito.
  begin
    perform realtime.send('{}'::jsonb, 'changed', 'painel', true);
    perform realtime.send('{}'::jsonb, 'changed', 'pedido:' || new.public_token, false);
  exception when others then
    raise warning 'o sinal de mudança do pedido não saiu';
  end;
  return null;
end $$;

create trigger orders_signal_change
  after insert or update of status, payment_status on public.orders
  for each row execute function private.signal_order_change();

-- Só escuta: sem política de insert, ninguém envia ao canal privado, nem o administrador.
create policy painel_admin_listens on realtime.messages
  for select to authenticated
  using (
    extension = 'broadcast'
    and (select realtime.topic()) = 'painel'
    and (select private.is_admin())
  );
