-- Indicadores de venda e clientes do painel. Só leitura, e só para o administrador.
-- As consultas ficam nas próprias funções públicas: `private` não tem USAGE, e o corpo
-- `begin atomic` é o que alcança as auxiliares de lá.

create function private.require_period(from_day date, to_day date) returns void
language plpgsql stable set search_path = ''
as $$
begin
  if from_day is null or to_day is null or not isfinite(from_day) or not isfinite(to_day) then
    raise exception 'informe a data inicial e a final' using errcode = '22023';
  end if;
  if to_day < from_day then
    raise exception 'a data final vem antes da inicial' using errcode = '22023';
  end if;
  if to_day - from_day >= 366 then
    raise exception 'o período vai até 366 dias' using errcode = '22023';
  end if;
end $$;

create function private.require_page(page_number integer, page_size integer) returns void
language plpgsql immutable set search_path = ''
as $$
begin
  if coalesce(page_number < 1 or page_size not between 1 and 50, true) then
    raise exception 'página ou tamanho de página inválido' using errcode = '22023';
  end if;
end $$;

-- Mensagem fixa: o texto buscado pode ser nome ou telefone de alguém.
create function private.require_search(search text) returns void
language plpgsql immutable set search_path = ''
as $$
begin
  if char_length(search) > 80 then
    raise exception 'a busca vai até 80 caracteres' using errcode = '22023';
  end if;
end $$;

-- Sem acento nem maiúscula: o NFD separa a letra do acento, e o acento sai.
create function private.search_key(value text) returns text
language sql immutable set search_path = ''
return lower(regexp_replace(normalize(value, NFD), '[\u0300-\u036f]', '', 'g'));

-- A conta de um cliente, a mesma na lista e na ficha.
create function private.customer_totals(customer uuid)
returns table (orders bigint, spent_cents bigint, last_order_at timestamptz)
language sql stable set search_path = ''
begin atomic
  select
    count(*) filter (where o.status <> 'cancelled'),
    coalesce(sum(o.total_cents) filter (where o.status = 'completed'), 0)::bigint,
    max(o.created_at) filter (where o.status <> 'cancelled')
  from public.orders as o
  where o.customer_id = customer;
end;

create function public.sales_summary(from_day date, to_day date) returns jsonb
language sql stable security invoker set search_path = ''
begin atomic
  select private.require_admin();
  select private.require_period(from_day, to_day);

  with period as (
    select
      z.tz,
      -- Os instantes, e não a coluna convertida: assim o índice de completed_at serve.
      from_day::timestamp at time zone z.tz as starts_at,
      (to_day + 1)::timestamp at time zone z.tz as ends_at,
      case when from_day = to_day then 'hour' when to_day - from_day < 62 then 'day' else 'month' end as step
    from (
      select coalesce((select s.time_zone from public.restaurant_settings as s), 'America/Sao_Paulo') as tz
    ) as z
  ), sold as (
    select o.id, o.completed_at, o.delivery_fee_cents, o.subtotal_cents - o.discount_cents as sales_cents
    from public.orders as o
    where o.status = 'completed'
      and o.completed_at >= (select p.starts_at from period as p)
      and o.completed_at < (select p.ends_at from period as p)
  ), totals as (
    select
      count(*) as orders,
      coalesce(sum(s.sales_cents), 0)::bigint as sales_cents,
      coalesce(sum(s.delivery_fee_cents), 0)::bigint as delivery_fee_cents
    from sold as s
  ), slots as (
    -- Série em hora local, sem fuso; o mês começa no dia 1 mesmo que o período não.
    select g.slot, p.step
    from period as p
    cross join lateral generate_series(
      date_trunc(p.step, from_day::timestamp),
      (to_day + 1)::timestamp - interval '1 hour',
      ('1 ' || p.step)::interval
    ) as g (slot)
  ), points as (
    select
      s.slot,
      to_char(s.slot, case s.step
        when 'hour' then 'YYYY-MM-DD"T"HH24:MI' when 'day' then 'YYYY-MM-DD' else 'YYYY-MM' end) as at,
      count(v.id) as orders,
      coalesce(sum(v.sales_cents), 0)::bigint as sales_cents
    from slots as s
    left join (
      select d.id, d.sales_cents, date_trunc(p.step, d.completed_at at time zone p.tz) as slot
      from sold as d cross join period as p
    ) as v on v.slot = s.slot
    group by s.slot, s.step
  ), top as (
    -- As opções são somadas por item, sem join: ele multiplicaria a quantidade.
    select
      (array_agg(i.name order by s.completed_at desc, i.id))[1] as name,
      sum(i.quantity) as quantity,
      sum(i.quantity * (i.unit_price_cents - i.unit_discount_cents + coalesce((
        select sum(c.price_cents * c.quantity) from public.order_item_options as c where c.order_item_id = i.id
      ), 0)))::bigint as sales_cents
    from sold as s
    join public.order_items as i on i.order_id = s.id
    group by i.product_id, case when i.product_id is null then i.name end
    order by quantity desc, sales_cents desc, name
    limit 5
  )
  select jsonb_build_object(
    'orders', t.orders,
    'sales_cents', t.sales_cents,
    'delivery_fee_cents', t.delivery_fee_cents,
    'average_ticket_cents', round(t.sales_cents::numeric / nullif(t.orders, 0)),
    'step', (select p.step from period as p),
    'points', (
      select jsonb_agg(
        jsonb_build_object('at', q.at, 'orders', q.orders, 'sales_cents', q.sales_cents) order by q.slot)
      from points as q
    ),
    'top_products', coalesce((
      select jsonb_agg(to_jsonb(r) order by r.quantity desc, r.sales_cents desc, r.name) from top as r
    ), '[]')
  )
  from totals as t;
end;
comment on function public.sales_summary(date, date) is
  'Vendas concluídas entre os dois dias (inclusive), no fuso do restaurante, só para o administrador. sales_cents não inclui a taxa de entrega.';

create function public.search_customers(search text, page_number integer, page_size integer) returns jsonb
language sql stable security invoker set search_path = ''
begin atomic
  select private.require_admin();
  select private.require_page(page_number, page_size);
  select private.require_search(search);

  with term as (
    select
      array(
        select w from regexp_split_to_table(private.search_key(search), '\s+') as w where w <> ''
      ) as words,
      -- Com mais de 11 dígitos, o 55 do começo é o código do país, que não é guardado.
      case when d.digits ~ '^[0-9]+$' then
        case when length(d.digits) > 11 and starts_with(d.digits, '55') then substr(d.digits, 3) else d.digits end
      end as digits
    from (select regexp_replace(search, '[\s().+-]', '', 'g') as digits) as d
  ), matches as (
    select c.id, c.name, c.phone, s.orders, s.spent_cents, s.last_order_at
    from term as t
    cross join public.customers as c
    cross join lateral private.customer_totals(c.id) as s
    -- `strpos`, e não LIKE: `%`, `_` e `\` são texto comum. Sem palavra nenhuma, entram todos.
    where not exists (
        select 1 from unnest(t.words) as w where strpos(private.search_key(c.name), w) = 0
      )
      or strpos(c.phone, t.digits) > 0
  )
  select jsonb_build_object(
    'total', (select count(*) from matches),
    'customers', coalesce((
      select jsonb_agg(to_jsonb(r) order by r.last_order_at desc nulls last, r.name, r.id)
      from (
        select * from matches as m
        order by m.last_order_at desc nulls last, m.name, m.id
        limit page_size offset (page_number - 1)::bigint * page_size
      ) as r
    ), '[]')
  );
end;
comment on function public.search_customers(text, integer, integer) is
  'Clientes por nome ou telefone, o último pedido primeiro, só para o administrador. A página começa em 1, com até 50.';

create function public.get_customer(customer_id uuid, page_number integer, page_size integer) returns jsonb
language sql stable security invoker set search_path = ''
begin atomic
  select private.require_admin();
  select private.require_page(page_number, page_size);

  -- `get_customer.customer_id` é o parâmetro; as tabelas têm coluna com o mesmo nome.
  select jsonb_build_object(
    'id', c.id,
    'name', c.name,
    'phone', c.phone,
    'created_at', c.created_at,
    'orders', s.orders,
    'spent_cents', s.spent_cents,
    'last_order_at', s.last_order_at,
    'addresses', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', a.id, 'cep', a.cep, 'street', a.street, 'number', a.number, 'neighborhood', a.neighborhood,
          'complement', a.complement, 'reference', a.reference
        ) order by a.created_at desc, a.id)
      from public.customer_addresses as a
      where a.customer_id = c.id
    ), '[]'),
    'orders_total', (select count(*) from public.orders as o where o.customer_id = c.id),
    'order_list', coalesce((
      select jsonb_agg(to_jsonb(r) order by r.created_at desc, r.number desc)
      from (
        select o.id, o.number, o.status, o.fulfillment, o.total_cents, o.payment_method, o.payment_status,
          o.created_at
        from public.orders as o
        where o.customer_id = c.id
        order by o.created_at desc, o.number desc
        limit page_size offset (page_number - 1)::bigint * page_size
      ) as r
    ), '[]')
  )
  from public.customers as c
  cross join lateral private.customer_totals(c.id) as s
  where c.id = get_customer.customer_id;
end;
comment on function public.get_customer(uuid, integer, integer) is
  'Ficha do cliente com endereços e pedidos paginados, só para o administrador. Nulo se não existe.';

revoke execute on function
  private.require_period(date, date), private.require_page(integer, integer), private.require_search(text),
  private.search_key(text), private.customer_totals(uuid), public.sales_summary(date, date),
  public.search_customers(text, integer, integer), public.get_customer(uuid, integer, integer)
  from public, anon;
-- O execute é conferido em cada chamada, mesmo sem USAGE no esquema.
grant execute on function
  private.require_period(date, date), private.require_page(integer, integer), private.require_search(text),
  private.search_key(text), private.customer_totals(uuid), public.sales_summary(date, date),
  public.search_customers(text, integer, integer), public.get_customer(uuid, integer, integer)
  to authenticated;
