-- Financeiro: a tabela de despesas e as somas do período.
begin;

select no_plan();

-- Só os dados daqui. O rollback devolve tudo.
delete from public.orders;
delete from public.expenses;
insert into public.restaurant_settings default values on conflict do nothing;
update public.restaurant_settings set time_zone = 'America/Sao_Paulo';

create function pg_temp.id(n integer) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid;
$$;
insert into auth.users (id, email) values
  (pg_temp.id(1), 'admin@example.com'), (pg_temp.id(2), 'comum@example.com'), (pg_temp.id(3), 'ex@example.com');
insert into public.profiles (id, role) values (pg_temp.id(1), 'admin'), (pg_temp.id(3), 'none');

-- A tabela, como no contrato.
select enum_has_labels('public', 'expense_category',
  array['ingredients', 'packaging', 'staff', 'rent', 'energy', 'water', 'marketing', 'other'], 'categorias');
select results_eq(
  $$ select string_agg(attname || ' ' || format_type(atttypid, atttypmod) || case when attnotnull then '' else '?' end, ', ' order by attnum) collate "default"
     from pg_attribute where attrelid = 'public.expenses'::regclass and attnum > 0 and not attisdropped $$,
  $$ values ('id uuid, name text, category expense_category, amount_cents integer, spent_on date, description text?, '
    'created_at timestamp with time zone') $$,
  'colunas, tipos e obrigatoriedade');
select results_eq(
  $$ select string_agg(attname || '=' || pg_get_expr(adbin, adrelid), ', ' order by attnum) collate "default"
     from pg_attrdef join pg_attribute on attrelid = adrelid and attnum = adnum
     where adrelid = 'public.expenses'::regclass $$,
  $$ values ('id=gen_random_uuid(), created_at=now()') $$, 'padrões, e só eles');
select set_eq(
  $$ select tablename || ' ' || regexp_replace(indexdef, '^.* USING btree ', '') from pg_indexes
     where schemaname = 'public' and (tablename = 'expenses' or tablename = 'orders' and indexdef like '%cancelled_at%') $$,
  array['expenses (id)', 'expenses (spent_on)', 'orders (cancelled_at)'], 'índices');
select set_eq(
  $$ select grantee::regrole::text, privilege_type from pg_class, aclexplode(relacl)
     where pg_class.oid = 'public.expenses'::regclass and grantee <> relowner $$,
  $$ select 'authenticated'::text, unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE']) $$,
  'privilégios só para authenticated');
select results_eq(
  $$ select policyname::text collate "default", permissive collate "default", cmd collate "default", roles::text collate "default"
     from pg_policies where schemaname = 'public' and tablename = 'expenses' $$,
  $$ values ('expenses_admin_all', 'PERMISSIVE', 'ALL', '{authenticated}') $$, 'uma política só');

-- Limites de cada campo. Os valores entram como texto, como na API.
create function pg_temp.add(field text, value text) returns void language plpgsql as $$
declare r jsonb := '{"name":"Feira","category":"ingredients","amount_cents":"100","spent_on":"2026-12-24","description":null}';
begin
  r := r || jsonb_build_object(field, value);
  insert into public.expenses (name, category, amount_cents, spent_on, description) values (
    r ->> 'name', (r ->> 'category')::public.expense_category, (r ->> 'amount_cents')::integer,
    (r ->> 'spent_on')::date, r ->> 'description');
end $$;
select lives_ok(format('select pg_temp.add(%L, %L)', field, value), 'aceita ' || field || ': ' || label)
from (values
  ('name', 'x', 'uma letra'), ('name', repeat('á', 80), '80 letras'),
  ('amount_cents', '1', 'um centavo'), ('amount_cents', '2147483647', 'o maior inteiro'),
  ('spent_on', '2000-01-01', 'primeiro dia'), ('spent_on', '2099-12-31', 'último dia'),
  ('description', null, 'nula'), ('description', repeat('á', 500), '500 letras')
) as v (field, value, label);
select throws_ok(format('select pg_temp.add(%L, %L)', field, value), code, null, 'recusa ' || field || ': ' || label)
from (values
  ('name', '', '23514', 'vazio'), ('name', E' \t\n', '23514', 'só espaços'), ('name', repeat('a', 81), '23514', '81 letras'),
  ('name', null, '23502', 'nulo'),
  ('amount_cents', '0', '23514', 'zero'), ('amount_cents', '-1', '23514', 'negativo'),
  ('amount_cents', '10.5', '22P02', 'quebrado'), ('amount_cents', '2147483648', '22003', 'grande demais'),
  ('amount_cents', null, '23502', 'nulo'),
  ('category', 'impostos', '22P02', 'não existe'), ('category', null, '23502', 'nula'),
  ('spent_on', '1999-12-31', '23514', 'antes de 2000'), ('spent_on', '2100-01-01', '23514', 'depois de 2099'),
  ('spent_on', 'infinity', '23514', 'infinita'), ('spent_on', '2026-02-30', '22008', 'dia que não existe'),
  ('spent_on', null, '23502', 'nula'),
  ('description', '', '23514', 'vazia'), ('description', '  ', '23514', 'só espaços'),
  ('description', repeat('a', 501), '23514', '501 letras')
) as v (field, value, code, label);
delete from public.expenses;

create function pg_temp.act_as(account integer) returns text language sql as $$
  select set_config('request.jwt.claims',
    jsonb_build_object('sub', pg_temp.id(account), 'role', 'authenticated')::text, true);
$$;
-- Quantas linhas a tentativa alcançou.
create function pg_temp.reached(stmt text) returns bigint language plpgsql as $$
declare n bigint;
begin
  execute stmt;
  get diagnostics n = row_count;
  return n;
end $$;
grant execute on function pg_temp.id(integer), pg_temp.act_as(integer), pg_temp.reached(text)
  to anon, authenticated, service_role;

-- Quem alcança a tabela e a função.
insert into public.expenses (id, name, category, amount_cents, spent_on)
  values (pg_temp.id(501), 'Aluguel', 'rent', 5000, '2026-12-24');
create temp table attempts (op text, stmt text);
insert into attempts values
  ('select', 'select * from public.expenses'),
  ('insert', $$ insert into public.expenses (name, category, amount_cents, spent_on) values ('Invasor', 'other', 1, '2026-12-24') $$),
  ('update', 'update public.expenses set amount_cents = 1'),
  ('delete', 'delete from public.expenses'),
  ('função', $$ select public.financial_summary('2026-12-24', '2026-12-24', 'day') $$);
grant select on attempts to anon, authenticated, service_role;

set local role anon;
select throws_ok(stmt, '42501', null, 'visitante é recusado: ' || op) from attempts;
reset role;
set local role service_role;
select throws_ok(stmt, '42501', null, 'chave secreta é recusada: ' || op) from attempts;
reset role;
set local role authenticated;
select pg_temp.act_as(2) \gset
select throws_ok(stmt, '42501', null, 'conta comum é recusada: ' || op) from attempts where op in ('insert', 'função');
select is(pg_temp.reached(stmt), 0::bigint, 'conta comum não alcança nada: ' || op)
from attempts where op in ('select', 'update', 'delete');
select pg_temp.act_as(3) \gset
select throws_ok(stmt, '42501', null, 'ex-administrador é recusado: ' || op) from attempts where op in ('insert', 'função');
select is(pg_temp.reached(stmt), 0::bigint, 'ex-administrador não alcança nada: ' || op)
from attempts where op in ('select', 'update', 'delete');
reset role;
select results_eq('select name, amount_cents from public.expenses', $$ values ('Aluguel', 5000) $$, 'nada mudou');
set local role authenticated;
select pg_temp.act_as(1) \gset
select is(pg_temp.reached(stmt), expected, 'administrador consegue: ' || op)
from attempts join (values ('select', 1, 1::bigint), ('insert', 2, 1), ('update', 3, 2), ('delete', 4, 2), ('função', 5, 1))
  as v (op, ord, expected) using (op) order by ord;
reset role;

select is(
  (select array[provolatile::text, prosecdef::text, proconfig::text] from pg_proc
   where oid = 'public.financial_summary(date,date,text)'::regprocedure),
  array['s', 'false', '{"search_path=\"\""}'], 'só leitura, security invoker e search_path vazio');

-- O caso conferido à mão. Período: terça 10/11 a quinta 24/12.
create function pg_temp.sell(
  n integer, state public.order_status, completed timestamptz, cancelled timestamptz,
  subtotal integer, discount integer, fee integer, method public.payment_method
) returns void language sql as $$
  insert into public.orders (
    idempotency_key, customer_name, customer_phone, delivery_zone_name, address_cep, address_street, address_number,
    address_neighborhood, fulfillment, subtotal_cents, discount_cents, delivery_fee_cents, total_cents,
    payment_method, status, created_at, completed_at, cancelled_at
  ) values (pg_temp.id(n), 'Ana', '11900000001', 'Centro', '01001000', 'Rua', '1', 'Centro', 'delivery', subtotal,
    discount, fee, subtotal - discount + fee, method, state, '2026-11-20 12:00-03', completed, cancelled);
$$;
select pg_temp.sell(1, 'completed', '2026-11-09 23:59:59.999-03', null, 1000, 0, 0, 'cash');  -- fora, mesma semana e mês
select pg_temp.sell(2, 'completed', '2026-11-10 00:00-03', null, 2000, 300, 500, 'pix');
select pg_temp.sell(3, 'completed', '2026-11-15 23:59-03', null, 1000, 0, 0, 'cash');         -- domingo
select pg_temp.sell(4, 'completed', '2026-11-16 00:00-03', null, 4000, 1000, 0, 'card');      -- segunda
select pg_temp.sell(5, 'completed', '2026-11-30 23:59-03', null, 500, 0, 100, 'pix');
select pg_temp.sell(6, 'completed', '2026-12-01 00:00-03', null, 700, 0, 0, 'cash');
select pg_temp.sell(7, 'completed', '2026-12-24 23:59-03', null, 7000, 1000, 800, 'pix');     -- o exemplo da arquitetura
select pg_temp.sell(8, 'completed', '2026-12-25 00:00-03', null, 9000, 0, 0, 'cash');         -- fora, mesma semana e mês
select pg_temp.sell(9, 'cancelled', '2026-12-20 12:00-03', '2026-12-24 23:59-03', 9999, 0, 0, 'cash');
select pg_temp.sell(10, 'cancelled', null, '2026-12-25 00:00-03', 9999, 0, 0, 'cash');        -- fora
select pg_temp.sell(11, 'pending', null, null, 9999, 0, 0, 'pix');
select pg_temp.sell(12, 'out', '2026-12-20 12:00-03', '2026-12-20 12:00-03', 9999, 0, 0, 'pix');
insert into public.expenses (name, category, amount_cents, spent_on) values
  ('Fora', 'other', 5000, '2026-11-09'), ('Feira', 'ingredients', 100, '2026-11-10'), ('Conta', 'rent', 200, '2026-11-15'),
  ('Carne', 'ingredients', 2500, '2026-12-24'), ('Fora', 'other', 7777, '2026-12-25');

-- "quando vendas bruto descontos taxas despesas"
create function pg_temp.points(from_day date, to_day date, step text) returns text[] language sql as $$
  select array_agg(concat_ws(' ', p ->> 'at', p ->> 'orders', p ->> 'gross_cents', p ->> 'discount_cents',
    p ->> 'delivery_fee_cents', p ->> 'expense_cents') order by i)
  from jsonb_array_elements(public.financial_summary(from_day, to_day, step) -> 'points') with ordinality as e (p, i);
$$;
grant execute on function pg_temp.points(date, date, text) to authenticated;
set local role authenticated;

select is(public.financial_summary('2026-11-10', '2026-12-24', step) - 'points',
  '{"completed_orders":6,"cancelled_orders":1,"gross_cents":15200,"discount_cents":2300,"delivery_fee_cents":1400,
    "expense_cents":2800,
    "payments":[{"method":"pix","orders":3,"total_cents":9600},{"method":"card","orders":1,"total_cents":3000},
      {"method":"cash","orders":2,"total_cents":1700}],
    "categories":[{"category":"ingredients","amount_cents":2600},{"category":"rent","amount_cents":200}]}'::jsonb,
  'totais, formas de pagamento e categorias, por ' || step)
from unnest(array['day', 'week', 'month']) as step;
select is(pg_temp.points('2026-11-10', '2026-12-24', 'week'),
  array['2026-11-09 2 3000 300 500 300', '2026-11-16 1 4000 1000 0 0', '2026-11-23 0 0 0 0 0', '2026-11-30 2 1200 0 100 0',
    '2026-12-07 0 0 0 0 0', '2026-12-14 0 0 0 0 0', '2026-12-21 1 7000 1000 800 2500'],
  'semanas, com a primeira e a última cortadas pelo período');
select is(pg_temp.points('2026-11-10', '2026-12-24', 'month'),
  array['2026-11 4 7500 1300 600 300', '2026-12 2 7700 1000 800 2500'], 'meses, os dois cortados pelo período');
select is(pg_temp.points('2026-11-29', '2026-12-02', 'day'),
  array['2026-11-29 0 0 0 0 0', '2026-11-30 1 500 0 100 0', '2026-12-01 1 700 0 0 0', '2026-12-02 0 0 0 0 0'],
  'dias, com os zerados e a virada do mês');
select is(pg_temp.points('2026-12-24', '2026-12-24', 'day'), array['2026-12-24 1 7000 1000 800 2500'],
  'um dia: o exemplo da arquitetura');
select is(public.financial_summary('2027-03-02', '2027-03-02', 'week'),
  '{"completed_orders":0,"cancelled_orders":0,"gross_cents":0,"discount_cents":0,"delivery_fee_cents":0,"expense_cents":0,
    "payments":[],"categories":[],
    "points":[{"at":"2027-03-01","orders":0,"gross_cents":0,"discount_cents":0,"delivery_fee_cents":0,"expense_cents":0}]}',
  'período vazio');

-- O que a soma prova, em cada período e passo.
create temp table results as
select a, b, step, public.financial_summary(a, b, step) as f, public.sales_summary(a, b) as s
from (values (date '2026-12-24', date '2026-12-24'), ('2026-11-10', '2026-12-24'), ('2026-11-01', '2026-11-30'),
    ('2026-11-15', '2026-11-16'), ('2026-12-25', '2027-01-06'), ('2026-01-01', '2027-01-01')) as v (a, b),
  unnest(array['day', 'week', 'month']) as step;
select is(
  (select jsonb_build_object('completed_orders', sum((p ->> 'orders')::bigint), 'gross_cents', sum((p ->> 'gross_cents')::bigint),
     'discount_cents', sum((p ->> 'discount_cents')::bigint), 'delivery_fee_cents', sum((p ->> 'delivery_fee_cents')::bigint),
     'expense_cents', sum((p ->> 'expense_cents')::bigint))
   from jsonb_array_elements(f -> 'points') as p),
  f - array['cancelled_orders', 'points', 'payments', 'categories'],
  format('a soma dos pontos é o total: %s a %s, %s', a, b, step)) from results;
select is(
  (select coalesce(sum((c ->> 'amount_cents')::bigint), 0) from jsonb_array_elements(f -> 'categories') as c),
  (f ->> 'expense_cents')::numeric, format('a soma das categorias é a despesa: %s a %s, %s', a, b, step)) from results;
select is(
  (select array[coalesce(sum((p ->> 'orders')::bigint), 0), coalesce(sum((p ->> 'total_cents')::bigint), 0)]
   from jsonb_array_elements(f -> 'payments') as p),
  array[(f ->> 'completed_orders')::numeric,
    (f ->> 'gross_cents')::numeric - (f ->> 'discount_cents')::numeric + (f ->> 'delivery_fee_cents')::numeric],
  format('as formas de pagamento somam receita mais taxas: %s a %s, %s', a, b, step)) from results;
select is(
  array[(f ->> 'gross_cents')::bigint - (f ->> 'discount_cents')::bigint, (f ->> 'completed_orders')::bigint,
    (f ->> 'delivery_fee_cents')::bigint],
  array[(s ->> 'sales_cents')::bigint, (s ->> 'orders')::bigint, (s ->> 'delivery_fee_cents')::bigint],
  format('igual a sales_summary: %s a %s, %s', a, b, step)) from results;
-- As somas acima não valeriam nada se tudo fosse zero.
select is((select f ->> 'gross_cents' from results where a = '2026-01-01' and step = 'week'), '25200',
  'no ano inteiro entram também os de fora do período');

-- Outro fuso (UTC-2) muda o corte do pedido, e não o da despesa.
reset role;
update public.restaurant_settings set time_zone = 'America/Noronha';
set local role authenticated;
select is(pg_temp.points('2026-12-24', '2026-12-25', 'day'),
  array['2026-12-24 0 0 0 0 2500', '2026-12-25 2 16000 1000 800 7777'], 'no outro fuso, 23h59 é do dia seguinte');
select is(public.financial_summary('2026-12-24', '2026-12-24', 'day') ->> 'cancelled_orders', '0',
  'e o cancelado das 23h59 também');

-- Sem linha de configuração, vale São Paulo; e o cancelado da 0h em ponto é do dia que começa.
reset role;
delete from public.restaurant_settings;
set local role authenticated;
select is(pg_temp.points('2026-12-24', '2026-12-24', 'day'), array['2026-12-24 1 7000 1000 800 2500'],
  'sem configuração, o corte é o de São Paulo');
select is(public.financial_summary('2026-12-25', '2026-12-25', 'day') ->> 'cancelled_orders', '1',
  'cancelado à 0h conta no dia que começa');

-- As listas vêm do maior valor para o menor; no empate, na ordem do enum.
reset role;
select pg_temp.sell(20 + n, 'completed', '2027-05-03 12:00-03', null, cents, 0, 0, method::public.payment_method)
from (values (1, 1000, 'cash'), (2, 1000, 'pix'), (3, 2000, 'card')) as v (n, cents, method);
insert into public.expenses (name, category, amount_cents, spent_on) values
  ('A', 'packaging', 200, '2027-05-03'), ('B', 'ingredients', 200, '2027-05-03'), ('C', 'rent', 300, '2027-05-03');
set local role authenticated;
select is(
  (select array_agg(c ->> 'category' order by i)
   from jsonb_array_elements(public.financial_summary('2027-05-03', '2027-05-03', 'day') -> 'categories') with ordinality as e (c, i)),
  array['rent', 'ingredients', 'packaging'], 'ordem das categorias');
select is(
  (select array_agg(p ->> 'method' order by i)
   from jsonb_array_elements(public.financial_summary('2027-05-03', '2027-05-03', 'day') -> 'payments') with ordinality as e (p, i)),
  (select array['card'] || array_agg(m::text order by m) from unnest(enum_range(null::public.payment_method)) as m
   where m in ('pix', 'cash')), 'ordem das formas de pagamento');

-- Parâmetros.
select is(jsonb_array_length(public.financial_summary('2026-01-01', '2027-01-01', 'day') -> 'points'), 366, '366 dias é aceito');
select throws_ok(format('select public.financial_summary(%L, %L, %L)', a, b, step), '22023', message,
  message || ': ' || concat_ws(' ', a, b, step))
from (values
  ('2026-01-01', '2027-01-02', 'day', 'o período vai até 366 dias'),
  (null, '2026-01-01', 'day', 'informe a data inicial e a final'),
  ('2026-01-01', 'infinity', 'day', 'informe a data inicial e a final'),
  ('2026-01-02', '2026-01-01', 'day', 'a data final vem antes da inicial'),
  ('2026-01-01', '2026-01-02', null, 'o passo é day, week ou month'),
  ('2026-01-01', '2026-01-02', 'hour', 'o passo é day, week ou month'),
  ('2026-01-01', '2026-01-02', 'Day', 'o passo é day, week ou month')
) as v (a, b, step, message);

select * from finish();
rollback;
