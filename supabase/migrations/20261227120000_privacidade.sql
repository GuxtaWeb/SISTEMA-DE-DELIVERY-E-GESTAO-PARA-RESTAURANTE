-- Privacidade: apagar os dados pessoais de um cliente que pedir. Os pedidos ficam, com valores,
-- itens e datas, porque sumir com eles mudaria meses já fechados do financeiro.

-- Com a data preenchida, o pedido não diz mais de quem era. Sem ela, nome, telefone e endereço
-- continuam obrigatórios como antes. A região fica: é do restaurante, e explica a taxa.
alter table public.orders
  add column personal_data_erased_at timestamptz,
  alter column customer_name drop not null,
  alter column customer_phone drop not null,
  add constraint orders_personal_data_check check (
    case when personal_data_erased_at is null then
      num_nulls(customer_name, customer_phone) = 0
    else
      num_nonnulls(
        customer_id, customer_name, customer_phone, address_cep, address_street, address_number,
        address_neighborhood, address_complement, address_reference
      ) = 0 and status in ('completed', 'cancelled')
    end
  ),
  drop constraint orders_fulfillment_check,
  add constraint orders_fulfillment_check check (
    case fulfillment
      when 'delivery' then
        delivery_zone_name is not null and (
          personal_data_erased_at is not null
          or num_nulls(address_cep, address_street, address_number, address_neighborhood) = 0
        )
      else
        num_nonnulls(
          delivery_zone_id, delivery_zone_name, address_cep, address_street, address_number,
          address_neighborhood, address_complement, address_reference
        ) = 0 and delivery_fee_cents = 0
    end
  );

-- Sem nome nem endereço, o pedido não volta à cozinha. Trocar no texto que já está no banco evita
-- repetir aqui a função inteira. Quem for reescrever `set_order_status` precisa levar esta linha
-- junto; supabase/tests/privacidade.test.sql acusa se faltar.
do $$
declare
  definition text := pg_get_functiondef(
    'public.set_order_status(uuid,public.order_status,public.order_status)'::regprocedure);
  fixed text := replace(definition, 'is_allowed := case',
    'is_allowed := case when found_order.personal_data_erased_at is not null then false');
begin
  if fixed = definition then
    raise exception 'set_order_status não tem mais o trecho que esta migration troca';
  end if;
  execute fixed;
end $$;

create function public.erase_customer(customer_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  open_orders jsonb;
begin
  if not private.is_admin() then
    raise exception 'só para o administrador' using errcode = '42501';
  end if;

  -- `create_order` trava esta mesma linha. O pedido que já estava entrando termina antes, e a
  -- consulta seguinte o vê; o que chegar depois espera e abre um cadastro novo.
  perform 1 from public.customers as c where c.id = erase_customer.customer_id for update;
  if not found then
    return jsonb_build_object('result', 'not_found');
  end if;

  -- E a dos pedidos segura quem estiver reabrindo um deles.
  perform 1 from public.orders as o where o.customer_id = erase_customer.customer_id order by o.id for update;

  select jsonb_agg(o.number order by o.number) into open_orders
  from public.orders as o
  where o.customer_id = erase_customer.customer_id and o.status not in ('completed', 'cancelled');
  if open_orders is not null then
    return jsonb_build_object('result', 'open_orders', 'numbers', open_orders);
  end if;

  update public.order_items as i set note = null
  from public.orders as o
  where o.id = i.order_id and o.customer_id = erase_customer.customer_id and i.note is not null;

  update public.orders as o set
    personal_data_erased_at = now(),
    customer_id = null, customer_name = null, customer_phone = null,
    address_cep = null, address_street = null, address_number = null,
    address_neighborhood = null, address_complement = null, address_reference = null
  where o.customer_id = erase_customer.customer_id;

  -- Os endereços vão junto, em cascata.
  delete from public.customers as c where c.id = erase_customer.customer_id;

  return jsonb_build_object('result', 'ok');
end $$;
comment on function public.erase_customer(uuid) is
  'Apaga os dados pessoais de um cliente e mantém os pedidos sem dono, só para o administrador. Recusa com pedido em andamento.';

grant execute on function public.erase_customer(uuid) to authenticated;
