-- Indicadores de venda e busca de clientes: as três funções do painel.
begin;

select plan(89);

-- Só os dados daqui. O rollback devolve tudo.
delete from public.orders;
delete from public.customers;
insert into public.restaurant_settings default values on conflict do nothing;
update public.restaurant_settings set time_zone = 'America/Sao_Paulo';

-- Identificadores curtos: 1xx categoria, 2xx produto, 7xx cliente, 8xx endereço, 9xx pedido.
create function pg_temp.id(n integer) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid;
$$;

insert into auth.users (id, email) values
  (pg_temp.id(1), 'admin@example.com'), (pg_temp.id(2), 'comum@example.com'), (pg_temp.id(3), 'ex@example.com');
insert into public.profiles (id, role) values (pg_temp.id(1), 'admin'), (pg_temp.id(3), 'none');

insert into public.categories (id, slug, name, description, scene, sort_order) values
  (pg_temp.id(101), 'ind-categoria', 'Ind', 'x', 'brasa', 900);
insert into public.products (id, category_id, slug, name, description, price_cents, kind, sort_order)
select pg_temp.id(n), pg_temp.id(101), 'ind-' || n, 'Produto ' || n, 'x', 1000, 'simple', n
from unnest(array[201, 202, 203, 204]) as n;

insert into public.customers (id, name, phone) values
  (pg_temp.id(701), 'João da Silva', '11900000001'), (pg_temp.id(702), 'Maria Conceição', '11900000002'),
  (pg_temp.id(703), 'Ana Souza', '11900000003'), (pg_temp.id(704), 'Bia 100% Lima_x \ y', '11900000004'),
  (pg_temp.id(705), 'Bruno Alves', '11900000005');
insert into public.customer_addresses (id, customer_id, cep, street, number, neighborhood, created_at) values
  (pg_temp.id(801), pg_temp.id(702), '01001000', 'Rua Velha', '1', 'Centro', '2026-11-01 12:00-03'),
  (pg_temp.id(802), pg_temp.id(702), '01001000', 'Rua Nova', '2', 'Centro', '2026-12-01 12:00-03');

-- Todos de entrega; total = subtotal - desconto + taxa. Venda = subtotal - desconto.
create function pg_temp.sell(
  n integer, client integer, state public.order_status, created timestamptz, completed timestamptz,
  subtotal integer, discount integer default 0, fee integer default 0,
  method public.payment_method default 'cash', paid public.payment_status default 'pending'
) returns void language sql as $$
  insert into public.orders (
    id, idempotency_key, customer_id, customer_name, customer_phone, delivery_zone_name, address_cep,
    address_street, address_number, address_neighborhood, fulfillment, subtotal_cents, discount_cents,
    delivery_fee_cents, total_cents, payment_method, payment_status, status, created_at, completed_at
  )
  select pg_temp.id(n), pg_temp.id(n + 1000), c.id, c.name, c.phone, 'Centro', '01001000', 'Rua', '1',
    'Centro', 'delivery', subtotal, discount, fee, subtotal - discount + fee, method, paid, state, created,
    completed
  from public.customers as c where c.id = pg_temp.id(client);
$$;

--                        criado       concluído    venda  taxa  total
-- 901 João  Pix pending  24/12 23h00  24/12 23h59   7200   500   7700
-- 902 João               24/12 23h30  25/12 00h00   1000     0   1000
-- 903 Maria              24/12 10h00  24/12 18h15   3000   700   3700
-- 904 Maria cancelado    24/12 12h00  nulo
-- 905 Ana   Pix pago     24/12 13h00  nulo (não concluído)
-- 906 João               31/12 23h00  31/12 23h30   2000     0   2000  (em UTC já é janeiro)
-- 908 Maria              15/11        15/11          500     0    500
-- 909 Maria              05/11        05/11          400     0    400
select pg_temp.sell(901, 701, 'completed', '2026-12-24 23:00-03', '2026-12-24 23:59-03', 7400, 200, 500, 'pix');
select pg_temp.sell(902, 701, 'completed', '2026-12-24 23:30-03', '2026-12-25 00:00-03', 1000);
select pg_temp.sell(903, 702, 'completed', '2026-12-24 10:00-03', '2026-12-24 18:15-03', 3000, 0, 700);
select pg_temp.sell(904, 702, 'cancelled', '2026-12-24 12:00-03', null, 9999);
select pg_temp.sell(905, 703, 'confirmed', '2026-12-24 13:00-03', null, 8000, 0, 0, 'pix', 'paid');
select pg_temp.sell(906, 701, 'completed', '2026-12-31 23:00-03', '2026-12-31 23:30-03', 2000);
select pg_temp.sell(908, 702, 'completed', '2026-11-15 11:00-03', '2026-11-15 12:00-03', 500);
select pg_temp.sell(909, 702, 'completed', '2026-11-05 11:00-03', '2026-11-05 12:00-03', 400);

-- 901: 2 x (3000 - 100 + bacon 500 x 1 + queijo 100 x 2) = 7200.
-- Produto 201: 2 (901) + 1 (902) = 3 unidades, 8200; o nome é o da venda mais recente.
-- Batata, apagada (dois produtos com o mesmo nome): 3 (903) + 1 (906) = 4 unidades, 5000.
insert into public.order_items (id, order_id, product_id, name, unit_price_cents, unit_discount_cents, quantity)
select pg_temp.id(n), pg_temp.id(o), pg_temp.id(p), item, price, off, qty from (values
  (951, 901, 201, 'Lanche antigo', 3000, 100, 2), (952, 902, 201, 'Lanche novo', 1000, 0, 1),
  (953, 903, 203, 'Batata', 1000, 0, 3), (954, 906, 204, 'Batata', 2000, 0, 1),
  (955, 904, 202, 'Cancelado', 100, 0, 20), (956, 905, 202, 'Não concluído', 100, 0, 20),
  (957, 908, null, 'Água', 100, 0, 1), (958, 908, null, 'Brownie', 200, 0, 1),
  (959, 908, null, 'Cocada', 100, 0, 1), (960, 908, null, 'Doce', 100, 0, 1)
) as v (n, o, p, item, price, off, qty);
insert into public.order_item_options (order_item_id, group_name, kind, name, price_cents, quantity) values
  (pg_temp.id(951), 'Adicionais', 'extra', 'Bacon', 500, 1), (pg_temp.id(951), 'Adicionais', 'extra', 'Queijo', 100, 2);
delete from public.products where id in (pg_temp.id(203), pg_temp.id(204));

create temp table calls (signature text, call text);
insert into calls values
  ('public.sales_summary(date, date)', $$ select public.sales_summary('2026-12-24', '2026-12-24') $$),
  ('public.search_customers(text, integer, integer)', $$ select public.search_customers(null, 1, 10) $$),
  ('public.get_customer(uuid, integer, integer)',
   $$ select public.get_customer('00000000-0000-4000-8000-000000000702', 1, 10) $$);
grant select on calls to anon, authenticated;

create function pg_temp.act_as(account integer) returns text language sql as $$
  select set_config('request.jwt.claims',
    jsonb_build_object('sub', pg_temp.id(account), 'role', 'authenticated')::text, true);
$$;
create function pg_temp.totals(from_day date, to_day date) returns jsonb language sql as $$
  select public.sales_summary(from_day, to_day) - array['points', 'top_products'];
$$;
-- Só os passos com venda: "quando pedidos venda".
create function pg_temp.sold(from_day date, to_day date) returns text[] language sql as $$
  select array_agg(concat_ws(' ', p ->> 'at', p ->> 'orders', p ->> 'sales_cents') order by i)
  from jsonb_array_elements(public.sales_summary(from_day, to_day) -> 'points') with ordinality as e (p, i)
  where (p ->> 'orders')::integer > 0;
$$;
create function pg_temp.steps(from_day date, to_day date) returns text[] language sql as $$
  select array_agg(p ->> 'at' order by i)
  from jsonb_array_elements(public.sales_summary(from_day, to_day) -> 'points') with ordinality as e (p, i);
$$;
create function pg_temp.found(search text, page integer default 1, size integer default 50) returns text[]
language sql as $$
  select coalesce(array_agg(right(c ->> 'id', 3) order by i), '{}')
  from jsonb_array_elements(public.search_customers(search, page, size) -> 'customers') with ordinality as e (c, i);
$$;
grant execute on function pg_temp.id(integer), pg_temp.act_as(integer), pg_temp.totals(date, date),
  pg_temp.sold(date, date), pg_temp.steps(date, date), pg_temp.found(text, integer, integer)
  to anon, authenticated;

-- Permissões.
select ok(not has_function_privilege(who, signature, 'execute'), who || ' sem execute em ' || signature)
from calls, unnest(array['anon', 'public']) as who;
set local role anon;
select throws_ok(call, '42501', null, 'visitante não chama ' || signature) from calls;
reset role;
set local role authenticated;
select pg_temp.act_as(2) \gset
select throws_ok(call, '42501', 'só para o administrador', 'conta comum não chama ' || signature) from calls;
select pg_temp.act_as(3) \gset
select throws_ok(call, '42501', 'só para o administrador', 'ex-administrador não chama ' || signature) from calls;
select pg_temp.act_as(1) \gset
select lives_ok(call, 'administrador chama ' || signature) from calls;

-- Um dia: passos por hora.
select is(pg_temp.totals('2026-12-24', '2026-12-24'),
  '{"orders":2,"sales_cents":10200,"delivery_fee_cents":1200,"average_ticket_cents":5100,"step":"hour"}',
  'um dia: até 23h59, sem cancelado nem não concluído');
select is(pg_temp.sold('2026-12-24', '2026-12-24'),
  array['2026-12-24T18:00 1 3000', '2026-12-24T23:00 1 7200'], 'vendas por hora');
select is(pg_temp.steps('2026-12-24', '2026-12-24'),
  (select array_agg('2026-12-24T' || lpad(h::text, 2, '0') || ':00' order by h) from generate_series(0, 23) as h),
  'as 24 horas, em ordem');

-- Dias.
select is(pg_temp.totals('2026-12-24', '2026-12-25'),
  '{"orders":3,"sales_cents":11200,"delivery_fee_cents":1200,"average_ticket_cents":3733,"step":"day"}',
  'dois dias, ticket arredondado');
select is(pg_temp.sold('2026-12-24', '2026-12-25'), array['2026-12-24 2 10200', '2026-12-25 1 1000'],
  'a meia-noite é do dia seguinte');
select is(cardinality(pg_temp.steps('2026-11-01', '2027-01-01')), 62, '62 dias: um passo por dia');

-- Meses: novembro começa no dia 10, e o pedido do dia 5 fica fora.
select is(pg_temp.totals('2026-11-10', '2027-01-31'),
  '{"orders":5,"sales_cents":13700,"delivery_fee_cents":1200,"average_ticket_cents":2740,"step":"month"}',
  'três meses');
select is(pg_temp.sold('2026-11-10', '2027-01-31'), array['2026-11 1 500', '2026-12 4 13200'],
  '31/12 às 23h30 é dezembro, e o mês cortado só soma o período');
select is(pg_temp.steps('2026-11-10', '2027-01-31'), array['2026-11', '2026-12', '2027-01'], 'mês zerado aparece');
select is(public.sales_summary('2026-11-01', '2027-01-02') ->> 'step', 'month', '63 dias: por mês');

select is(
  (select sum((p ->> 'orders')::bigint) || ' ' || sum((p ->> 'sales_cents')::bigint)
   from jsonb_array_elements(public.sales_summary(a, b) -> 'points') as p),
  concat_ws(' ', public.sales_summary(a, b) ->> 'orders', public.sales_summary(a, b) ->> 'sales_cents'),
  'a soma dos pontos é o total, de ' || a || ' a ' || b
) from (values (date '2026-12-24', date '2026-12-24'), ('2026-12-01', '2026-12-31'), ('2026-10-01', '2027-01-31'))
  as v (a, b);

-- Mais vendidos: quantidade, venda e nome; o sexto (Doce) fica fora.
select is(public.sales_summary('2026-11-10', '2027-01-31') -> 'top_products',
  '[{"name":"Batata","quantity":4,"sales_cents":5000},{"name":"Lanche novo","quantity":3,"sales_cents":8200},
    {"name":"Brownie","quantity":1,"sales_cents":200},{"name":"Água","quantity":1,"sales_cents":100},
    {"name":"Cocada","quantity":1,"sales_cents":100}]',
  'mais vendidos, com opções, produto renomeado e apagado');

-- Sem venda.
select is(public.sales_summary('2027-03-01', '2027-03-02'),
  '{"orders":0,"sales_cents":0,"delivery_fee_cents":0,"average_ticket_cents":null,"step":"day","top_products":[],
    "points":[{"at":"2027-03-01","orders":0,"sales_cents":0},{"at":"2027-03-02","orders":0,"sales_cents":0}]}',
  'período sem venda');

-- Outro fuso (UTC-2) muda o corte.
reset role;
update public.restaurant_settings set time_zone = 'America/Noronha';
set local role authenticated;
select is(pg_temp.sold('2026-12-24', '2026-12-24'), array['2026-12-24T19:00 1 3000'], 'no outro fuso, 23h59 sai do dia');
select is(pg_temp.sold('2026-12-25', '2026-12-25'),
  array['2026-12-25T00:00 1 7200', '2026-12-25T01:00 1 1000'], 'e cai no seguinte');
reset role;
update public.restaurant_settings set time_zone = 'America/Sao_Paulo';
set local role authenticated;

-- Período.
select lives_ok($$ select public.sales_summary('2026-01-01', '2027-01-01') $$, '366 dias é aceito');
select throws_ok(format('select public.sales_summary(%L, %L)', a, b), '22023', message,
  message || ': ' || concat_ws(' a ', a, b))
from (values
  ('2026-01-01', '2027-01-02', 'o período vai até 366 dias'),
  (null, '2026-01-01', 'informe a data inicial e a final'),
  ('2026-01-01', null, 'informe a data inicial e a final'),
  ('-infinity', '2026-01-01', 'informe a data inicial e a final'),
  ('2026-01-01', 'infinity', 'informe a data inicial e a final'),
  ('2026-01-02', '2026-01-01', 'a data final vem antes da inicial')
) as v (a, b, message);

-- Lista de clientes.
select is(public.search_customers(null, 1, 1),
  jsonb_build_object('total', 5, 'customers', jsonb_build_array(jsonb_build_object(
    'id', pg_temp.id(701), 'name', 'João da Silva', 'phone', '11900000001', 'orders', 3, 'spent_cents', 10700,
    'last_order_at', timestamptz '2026-12-31 23:00-03'))),
  'campos e contas do cliente');
select is(
  (select array_agg(concat_ws(' ', c ->> 'orders', c ->> 'spent_cents', coalesce(c ->> 'last_order_at', '-')) order by i)
   from jsonb_array_elements(public.search_customers(null, 1, 50) -> 'customers') with ordinality as e (c, i)
   where i >= 4),
  array['0 0 -', '0 0 -'], 'sem pedido: zeros e nulo');
select is(pg_temp.found(search), array['701', '703', '702', '704', '705'],
  'todos, o pedido mais recente primeiro: ' || label)
from (values (null, 'nulo'), ('', 'vazio'), ('   ', 'espaços')) as v (search, label);
select is(
  (select array_agg(concat_ws(' ', c ->> 'orders', c ->> 'spent_cents') order by i)
   from jsonb_array_elements(public.search_customers(null, 1, 3) -> 'customers') with ordinality as e (c, i)),
  array['3 10700', '1 0', '3 4600'], 'cancelado não conta, e só o concluído soma');
select is(pg_temp.found(null, page, 2), expected, 'página ' || page)
from (values (1, array['701', '703']), (2, array['702', '704']), (3, array['705']), (4, '{}'::text[]))
  as v (page, expected);
select is(public.search_customers(null, 2147483647, 50), '{"total":5,"customers":[]}', 'muito além do fim');

select is(pg_temp.found(search), expected, 'busca ' || search) from (values
  ('joao', array['701']), ('CONCEICAO', array['702']), ('conceição', array['702']), ('ána sóuza', array['703']),
  ('silva  joão', array['701']), ('silva maria', '{}'), ('11900000002', array['702']),
  ('(11) 90000-0002', array['702']), ('+55 11 90000.0002', array['702']), ('000004', array['704']),
  ('%', array['704']), ('_', array['704']), ('\', array['704']), ('a%a', '{}'), ('j_ao', '{}')
) as v (search, expected);

select lives_ok(format('select public.search_customers(%L, 1, 50)', repeat('a', 80)), 'busca com 80 caracteres');
select throws_ok(format('select public.search_customers(%L, 1, 50)', repeat('a', 81)), '22023',
  'a busca vai até 80 caracteres', 'busca com 81, sem repetir o texto');

-- Um cliente.
select is(public.get_customer(pg_temp.id(999), 1, 10), null, 'cliente inexistente');
select is(public.get_customer(null, 1, 10), null, 'sem id');
select is(
  public.get_customer(pg_temp.id(702), 1, 10) - array['addresses', 'order_list', 'created_at'],
  jsonb_build_object('id', pg_temp.id(702), 'name', 'Maria Conceição', 'phone', '11900000002', 'orders', 3,
    'spent_cents', 4600, 'last_order_at', timestamptz '2026-12-24 10:00-03', 'orders_total', 4),
  'ficha: mesmas contas da lista e o total com cancelados');
select is(public.get_customer(pg_temp.id(702), 1, 10) -> 'addresses' -> 0,
  jsonb_build_object('id', pg_temp.id(802), 'cep', '01001000', 'street', 'Rua Nova', 'number', '2',
    'neighborhood', 'Centro', 'complement', null, 'reference', null),
  'o endereço mais novo vem primeiro');
select is(
  (public.get_customer(pg_temp.id(702), 1, 10) -> 'order_list' -> 0) - 'number',
  jsonb_build_object('id', pg_temp.id(904), 'status', 'cancelled', 'fulfillment', 'delivery', 'total_cents', 9999,
    'payment_method', 'cash', 'payment_status', 'pending', 'created_at', timestamptz '2026-12-24 12:00-03'),
  'campos do pedido na ficha');
select is(
  (select coalesce(array_agg(right(o ->> 'id', 3) order by i), '{}')
   from jsonb_array_elements(public.get_customer(pg_temp.id(702), page, 3) -> 'order_list') with ordinality as e (o, i)),
  expected, 'pedidos, página ' || page
) from (values (1, array['904', '903', '908']), (2, array['909']), (3, '{}'::text[])) as v (page, expected);
select is(public.get_customer(pg_temp.id(704), 1, 10) -> 'addresses', '[]', 'sem endereço');

-- Página, nas duas.
select throws_ok(format(call, page, size), '22023', 'página ou tamanho de página inválido',
  format('página %L, tamanho %L', page, size))
from (values (0, 10), (null, 10), (1, 0), (1, 51), (1, null)) as v (page, size),
  (values ('select public.search_customers(null, %L, %L)'),
          ('select public.get_customer(''00000000-0000-4000-8000-000000000702'', %L, %L)')) as c (call);

select * from finish();
rollback;
