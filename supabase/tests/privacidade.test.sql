-- Privacidade: apagar os dados pessoais de um cliente sem mexer nos pedidos nem nas somas.
begin;

select no_plan();

-- Só os dados daqui. O rollback devolve tudo.
delete from public.orders;
delete from public.customers;
delete from public.expenses;
insert into public.restaurant_settings default values on conflict do nothing;
update public.restaurant_settings set time_zone = 'America/Sao_Paulo';

create function pg_temp.id(n integer) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid;
$$;
create function pg_temp.act_as(account integer) returns text language sql as $$
  select set_config('request.jwt.claims',
    jsonb_build_object('sub', pg_temp.id(account), 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.id(integer), pg_temp.act_as(integer) to anon, authenticated, service_role;
insert into auth.users (id, email) values
  (pg_temp.id(1), 'admin@example.com'), (pg_temp.id(2), 'comum@example.com'), (pg_temp.id(3), 'ex@example.com');
insert into public.profiles (id, role) values (pg_temp.id(1), 'admin'), (pg_temp.id(3), 'none');

-- Dois clientes de exemplo. Todo dado pessoal do primeiro tem "Zuleica" ou "11900000001".
insert into public.delivery_zones (id, name) values (pg_temp.id(90), 'Região de prova');
insert into public.customers (id, name, phone) values
  (pg_temp.id(11), 'Zuleica Exemplo', '11900000001'), (pg_temp.id(12), 'Outra Pessoa', '11900000002');
insert into public.customer_addresses (customer_id, cep, street, number, neighborhood, complement, reference) values
  (pg_temp.id(11), '01999001', 'Rua Zuleica', '1', 'Bairro Zuleica', 'Casa Zuleica', 'Perto da Zuleica'),
  (pg_temp.id(11), '01999001', 'Avenida Zuleica', '2', 'Bairro Zuleica', null, null),
  (pg_temp.id(12), '01999002', 'Rua Outra', '3', 'Outro Bairro', null, null);

create function pg_temp.order_for(n integer, customer integer, state public.order_status, kind public.order_fulfillment)
returns void language sql as $$
  insert into public.orders (
    id, idempotency_key, customer_id, customer_name, customer_phone, fulfillment, delivery_zone_id, delivery_zone_name,
    address_cep, address_street, address_number, address_neighborhood, address_complement, address_reference,
    subtotal_cents, discount_cents, delivery_fee_cents, total_cents, payment_method, change_for_cents, status,
    created_at, confirmed_at, completed_at, cancelled_at
  )
  select pg_temp.id(n), pg_temp.id(n + 1000), c.id, c.name, c.phone, kind,
    case when d then pg_temp.id(90) end, case when d then 'Região de prova' end,
    case when d then a.cep end, case when d then a.street end, case when d then a.number end,
    case when d then a.neighborhood end, case when d then a.complement end, case when d then a.reference end,
    5000, 500, case when d then 700 else 0 end, case when d then 5200 else 4500 end, 'cash', 10000, state,
    '2026-12-20 12:00-03', '2026-12-20 12:05-03',
    case when state = 'completed' then timestamptz '2026-12-20 13:00-03' end,
    case when state = 'cancelled' then timestamptz '2026-12-20 13:00-03' end
  from public.customers as c
  join lateral (select * from public.customer_addresses as x where x.customer_id = c.id order by x.number limit 1) as a on true
  cross join (select kind = 'delivery' as d) as k
  where c.id = pg_temp.id(customer);
  insert into public.order_items (id, order_id, name, unit_price_cents, unit_discount_cents, quantity, note)
  select pg_temp.id(n + 2000), pg_temp.id(n), 'Prato de prova', 2500, 250, 2, 'Sem cebola, para ' || c.name
  from public.customers as c where c.id = pg_temp.id(customer);
  insert into public.order_item_options (order_item_id, group_name, kind, name, price_cents, quantity)
  values (pg_temp.id(n + 2000), 'Retirar', 'removal', 'Cebola', 0, 1);
$$;
select pg_temp.order_for(21, 11, 'completed', 'delivery') \gset
select pg_temp.order_for(22, 11, 'completed', 'pickup') \gset
select pg_temp.order_for(23, 11, 'cancelled', 'delivery') \gset
select pg_temp.order_for(24, 12, 'completed', 'delivery') \gset
insert into public.expenses (name, category, amount_cents, spent_on) values ('Feira', 'ingredients', 1000, '2026-12-20');

-- Em que tabelas do sistema um texto aparece, olhando a linha inteira de todas elas.
create function pg_temp.tables_with(needle text) returns text[] language plpgsql as $$
declare
  t record;
  n bigint;
  found text[] := '{}';
begin
  for t in select c.oid::regclass as name from pg_class as c
    where c.relkind in ('r', 'p') and c.relnamespace in ('public'::regnamespace, 'private'::regnamespace) order by 1
  loop
    execute format('select count(*) from %s as r where to_jsonb(r)::text like %L', t.name, '%' || needle || '%') into n;
    if n > 0 then found := found || t.name::text; end if;
  end loop;
  return found;
end $$;
select set_eq(format('select unnest(pg_temp.tables_with(%L))', needle), expected, 'antes, "' || needle || '" está em')
from (values
  ('Zuleica', array['customers', 'customer_addresses', 'orders', 'order_items']),
  ('11900000001', array['customers', 'orders']), ('01999001', array['customer_addresses', 'orders'])
) as v (needle, expected);

-- Tudo o que o painel soma ou mostra dos pedidos, menos os dados pessoais.
create function pg_temp.sums() returns jsonb language sql as $$
  select jsonb_build_object(
    'financeiro', public.financial_summary('2026-12-01', '2026-12-31', 'day'),
    'vendas', public.sales_summary('2026-12-01', '2026-12-31'));
$$;
grant execute on function pg_temp.sums() to authenticated;
create function pg_temp.kept() returns jsonb language sql as $$
  select jsonb_build_object(
    'pedidos', (select jsonb_agg(to_jsonb(o) - array['customer_id', 'customer_name', 'customer_phone', 'address_cep',
      'address_street', 'address_number', 'address_neighborhood', 'address_complement', 'address_reference',
      'personal_data_erased_at'] order by o.id) from public.orders as o),
    'itens', (select jsonb_agg(to_jsonb(i) - 'note' order by i.id) from public.order_items as i),
    'opções', (select jsonb_agg(to_jsonb(p) order by p.id) from public.order_item_options as p),
    'do outro cliente', (select jsonb_build_array(to_jsonb(c), to_jsonb(o), to_jsonb(i), to_jsonb(a))
      from public.customers as c join public.orders as o on o.customer_id = c.id
      join public.order_items as i on i.order_id = o.id join public.customer_addresses as a on a.customer_id = c.id
      where c.id = pg_temp.id(12)));
$$;
create temp table kept_before as select pg_temp.kept() as data;

-- Quem alcança a função.
select results_eq(
  $$ select provolatile::text collate "default", prosecdef, proconfig::text collate "default"
     from pg_proc where oid = 'public.erase_customer(uuid)'::regprocedure $$,
  $$ values ('v', true, '{"search_path=\"\""}') $$, 'security definer com search_path vazio');
select set_eq(
  $$ select grantee::regrole::text from pg_proc, aclexplode(proacl)
     where pg_proc.oid = 'public.erase_customer(uuid)'::regprocedure and grantee <> proowner $$,
  array['authenticated'], 'só quem tem conta chama');
create temp table attempts (op text, stmt text);
insert into attempts values
  ('função', 'select public.erase_customer(pg_temp.id(11))'),
  ('cliente que não existe', 'select public.erase_customer(pg_temp.id(99))'),
  ('direto no cadastro', 'delete from public.customers'),
  ('direto no endereço', 'delete from public.customer_addresses'),
  ('direto no pedido', 'update public.orders set customer_name = null'),
  ('direto na observação', 'update public.order_items set note = null');
grant select on attempts to anon, authenticated, service_role;

set local role anon;
select throws_ok(stmt, '42501', null, 'visitante é recusado: ' || op) from attempts;
reset role;
set local role service_role;
select throws_ok(stmt, '42501', null, 'chave secreta é recusada: ' || op) from attempts;
reset role;
set local role authenticated;
select pg_temp.act_as(2) \gset
select throws_ok(stmt, '42501', null, 'conta comum é recusada: ' || op) from attempts;
select pg_temp.act_as(3) \gset
select throws_ok(stmt, '42501', null, 'ex-administrador é recusado: ' || op) from attempts;
select pg_temp.act_as(1) \gset
select throws_ok(stmt, '42501', null, 'nem o administrador, sem a função: ' || op) from attempts where op like 'direto%';

-- Pedido em andamento, em qualquer etapa, recusa e não muda nada.
select is(public.erase_customer(pg_temp.id(99)), '{"result":"not_found"}', 'cliente que não existe');
select is(public.erase_customer(null), '{"result":"not_found"}', 'sem dizer qual cliente');
reset role;
select pg_temp.order_for(25, 11, 'pending', 'pickup') \gset
create function pg_temp.refusals() returns setof text language plpgsql as $$
declare
  state public.order_status;
  before jsonb := (select jsonb_agg(to_jsonb(c)) from public.customers as c);
begin
  foreach state in array enum_range(null::public.order_status) loop
    continue when state in ('completed', 'cancelled');
    update public.orders set status = state where id = pg_temp.id(25);
    return next is(public.erase_customer(pg_temp.id(11)),
      jsonb_build_object('result', 'open_orders', 'numbers',
        (select jsonb_build_array(number) from public.orders where id = pg_temp.id(25))),
      'recusa com pedido em ' || state);
  end loop;
  return next is((select jsonb_agg(to_jsonb(c)) from public.customers as c), before, 'e o cadastro continua');
  return next is((select count(*) from public.orders where personal_data_erased_at is not null), 0::bigint,
    'e nenhum pedido perdeu os dados');
end $$;
select pg_temp.refusals();
delete from public.orders where id = pg_temp.id(25);
select is(pg_temp.kept(), (select data from kept_before), 'a recusa não mudou nada');

-- Apagar.
set local role authenticated;
create temp table sums_before as select pg_temp.sums() as data;
select isnt((select data #>> '{financeiro,gross_cents}' from sums_before), '0', 'há vendas para comparar');
select is(public.erase_customer(pg_temp.id(11)), '{"result":"ok"}', 'apaga');
select is(pg_temp.sums(), (select data from sums_before), 'as somas do financeiro e do início não mudam');
select is(public.get_customer(pg_temp.id(11), 1, 20), null, 'o cadastro não existe mais');
select is(public.erase_customer(pg_temp.id(11)), '{"result":"not_found"}', 'a segunda vez não acha');
reset role;

select is(pg_temp.tables_with(needle), '{}', 'depois, "' || needle || '" não está em lugar nenhum')
from unnest(array['Zuleica', '11900000001', '01999001', pg_temp.id(11)::text]) as needle;
select is(pg_temp.kept(), (select data from kept_before), 'pedidos, itens, opções e o outro cliente ficam iguais');
select results_eq(
  $$ select id, personal_data_erased_at is not null, delivery_zone_name from public.orders order by id $$,
  $$ values (pg_temp.id(21), true, 'Região de prova'), (pg_temp.id(22), true, null),
            (pg_temp.id(23), true, 'Região de prova'), (pg_temp.id(24), false, 'Região de prova') $$,
  'só os pedidos do cliente ficam marcados, com a região');

-- Pedido sem dono não volta à cozinha; o pagamento e o link do cliente seguem funcionando.
set local role authenticated;
select is(public.set_order_status(pg_temp.id(21), 'completed', 'out'),
  '{"result":"not_allowed","status":"completed"}', 'concluído sem dono não volta');
select is(public.set_order_status(pg_temp.id(23), 'cancelled', 'confirmed'),
  '{"result":"not_allowed","status":"cancelled"}', 'cancelado sem dono não reabre');
select is(public.set_order_status(pg_temp.id(24), 'completed', 'out') ->> 'result', 'ok', 'com dono, volta como antes');
select is(public.set_payment_status(pg_temp.id(21), 'paid') ->> 'result', 'ok', 'o pagamento ainda muda');
select is(public.set_order_status(pg_temp.id(21), 'completed', 'cancelled') ->> 'result', 'ok', 'concluído sem dono ainda se cancela, para o reembolso');
select is(public.set_order_status(pg_temp.id(21), 'cancelled', 'completed') ->> 'result', 'not_allowed', 'e não reabre');
reset role;
select isnt(public.get_public_order((select public_token from public.orders where id = pg_temp.id(21))), null,
  'o link do pedido ainda abre');
select unalike(public.get_public_order((select public_token from public.orders where id = pg_temp.id(21)))::text,
  '%Zuleica%', 'e não mostra nada pessoal');

-- A tabela não aceita meio-termo.
select throws_ok(format('update public.orders set %s where id = %L', change, pg_temp.id(n)), '23514', null, label)
from (values
  (21, 'customer_name = ''Zuleica''', 'apagado não recebe nome'),
  (21, 'customer_phone = ''11900000001''', 'nem telefone'),
  (21, 'customer_id = pg_temp.id(12)', 'nem dono'),
  (21, 'address_street = ''Rua''', 'nem endereço'),
  (21, 'address_reference = ''Perto''', 'nem referência'),
  (21, 'status = ''out''', 'nem volta a andar'),
  (21, 'delivery_zone_name = null', 'entrega apagada ainda diz a região'),
  (22, 'delivery_fee_cents = 100, total_cents = 4600', 'retirada apagada continua sem taxa'),
  (21, 'personal_data_erased_at = null', 'nem deixa de estar apagado'),
  (24, 'customer_name = null', 'sem apagar, o nome é obrigatório'),
  (24, 'customer_phone = null', 'e o telefone'),
  (24, 'address_street = null', 'e o endereço da entrega'),
  (24, 'personal_data_erased_at = now()', 'marcar sem apagar não vale')
) as v (n, change, label);

select * from finish();
rollback;
