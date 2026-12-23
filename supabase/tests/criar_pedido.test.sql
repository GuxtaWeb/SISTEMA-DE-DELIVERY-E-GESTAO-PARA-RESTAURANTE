-- create_order: permissões, formato, recusas e a ordem delas, gravação, repetição da chave e
-- agendamento. O instante é escolhido aqui, por private.place_order.
begin;

select plan(132);

-- Sem a demonstração: só os dados daqui. O rollback devolve tudo.
delete from public.orders;
delete from public.customers;
delete from public.featured_slides;
delete from public.combo_items;
delete from public.product_option_group_links;
delete from public.products;
delete from public.product_option_groups;
delete from public.categories;
delete from public.delivery_zones;
delete from public.business_hours;

-- Identificadores curtos: pg_temp.id(1) é o produto 1, e assim por diante.
create function pg_temp.id(n integer) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid;
$$;

update public.restaurant_settings set
  time_zone = 'America/Sao_Paulo', operation_mode = 'schedule', is_demo = true,
  city_cep_ranges = '[{"from":"01000000","to":"09999999"}]', default_fee_cents = 900, default_min_order_cents = 0,
  accepts_pickup = true, payments = '{pix,cash,card}', scheduling_enabled = false, scheduling_max_days = 2;
-- Todo dia, das 18h às 23h.
insert into public.business_hours (weekday, opens_at, closes_at)
  select day, '18:00', '23:00' from generate_series(0, 6) as day;
insert into public.delivery_zones (id, name, neighborhoods, cep_ranges, fee_cents, min_order_cents) values
  (pg_temp.id(90), 'Perto', '{Jardim São Paulo}', '[{"from":"01000000","to":"01999999"}]', 700, 2000);

insert into public.categories (id, slug, name, description, scene, is_active) values
  (pg_temp.id(80), 'no-ar', 'No ar', 'x', 'brasa', true),
  (pg_temp.id(81), 'escondida', 'Escondida', 'x', 'brasa', false);
insert into public.products (id, category_id, slug, name, description, price_cents, promo_price_cents, kind, is_active, is_available)
select pg_temp.id(n), pg_temp.id(category), 'p' || n, name, 'x', price, promo, kind::public.product_kind, active, available
from (values
  (1, 80, 'Lanche', 3000, 2500, 'simple', true, true),
  (2, 80, 'Suco', 1000, null, 'simple', true, true),
  (3, 80, 'Pizza', 4000, null, 'simple', true, true),
  (4, 80, 'Oculto', 1000, null, 'simple', false, true),
  (5, 80, 'Esgotado', 1000, null, 'simple', true, false),
  (6, 81, 'De categoria oculta', 1000, null, 'simple', true, true),
  (10, 80, 'Combo completo', 5000, null, 'combo', true, true),
  (11, 80, 'Combo com esgotado', 5000, null, 'combo', true, true),
  (12, 80, 'Combo com oculto', 5000, null, 'combo', true, true),
  (13, 80, 'Combo com categoria oculta', 5000, null, 'combo', true, true),
  (14, 80, 'Combo vazio', 5000, null, 'combo', true, true),
  (15, 80, 'Combo em ciclo A', 5000, null, 'combo', true, true),
  (16, 80, 'Combo em ciclo B', 5000, null, 'combo', true, true),
  (17, 80, 'Combo de combo', 5000, null, 'combo', true, true)
) as p (n, category, name, price, promo, kind, active, available);
-- Ciclo e combo de combo, que o gatilho recusa: a disponibilidade tem de aguentá-los mesmo assim.
alter table public.combo_items disable trigger combo_items_no_nested_combo;
insert into public.combo_items (combo_id, product_id, quantity)
select pg_temp.id(combo), pg_temp.id(item), 1
from (values (10, 1), (10, 2), (11, 2), (11, 5), (12, 4), (13, 6), (15, 16), (16, 15), (17, 10)) as c (combo, item);
alter table public.combo_items enable trigger combo_items_no_nested_combo;

insert into public.product_option_groups (id, name, kind, min_select, max_select) values
  (pg_temp.id(20), 'Adicionais', 'extra', 0, 3),
  (pg_temp.id(21), 'Tirar', 'removal', 0, 2),
  (pg_temp.id(22), 'Tamanho', 'size', 1, 1);
insert into public.product_options (id, group_id, name, price_cents, max_quantity, is_available, sort_order) values
  (pg_temp.id(30), pg_temp.id(20), 'Bacon', 600, 2, true, 0),
  (pg_temp.id(31), pg_temp.id(20), 'Queijo', 450, 2, true, 1),
  (pg_temp.id(32), pg_temp.id(20), 'Em falta', 100, 1, false, 2),
  (pg_temp.id(33), pg_temp.id(21), 'Sem cebola', 0, 1, true, 0),
  (pg_temp.id(34), pg_temp.id(22), 'Média', 0, 1, true, 0),
  (pg_temp.id(35), pg_temp.id(22), 'Grande', 1400, 1, true, 1);
-- No produto 1, "Tirar" vem antes de "Adicionais".
insert into public.product_option_group_links (product_id, group_id, sort_order) values
  (pg_temp.id(1), pg_temp.id(21), 0),
  (pg_temp.id(1), pg_temp.id(20), 1),
  (pg_temp.id(3), pg_temp.id(22), 0);

-- Quarta-feira, 6 de março de 2030, 20h em São Paulo: loja aberta.
create function pg_temp.now_() returns timestamptz language sql immutable as $$
  select '2030-03-06 20:00:00-03'::timestamptz;
$$;
create function pg_temp.item(product integer, quantity integer default 1, options jsonb default '[]') returns jsonb
language sql as $$
  select jsonb_build_object('product_id', pg_temp.id(product), 'quantity', quantity, 'options', options);
$$;
create function pg_temp.opt(option integer, quantity integer default 1) returns jsonb language sql as $$
  select jsonb_build_object('option_id', pg_temp.id(option), 'quantity', quantity);
$$;
-- Pedido válido: 2 lanches com bacon. 7200 - 1000 + 700 = 6900.
create function pg_temp.req(changes jsonb default '{}') returns jsonb language sql volatile as $$
  select jsonb_build_object(
    'key', gen_random_uuid(), 'seen_total_cents', 6900, 'name', 'Pessoa de Teste', 'phone', '11912345678',
    'fulfillment', 'delivery', 'payment', 'cash',
    'address', jsonb_build_object('cep', '01000000', 'street', 'Rua A', 'number', '10', 'neighborhood', 'Centro'),
    'items', jsonb_build_array(pg_temp.item(1, 2, jsonb_build_array(pg_temp.opt(30))))
  ) || changes;
$$;
create function pg_temp.place(request jsonb, at timestamptz default pg_temp.now_()) returns jsonb
language sql volatile as $$
  select private.place_order(request, at);
$$;
create function pg_temp.refused(reason text, extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('result', 'refused', 'reason', reason) || extra;
$$;
create function pg_temp.written() returns bigint language sql as $$
  select (select count(*) from public.orders) + (select count(*) from public.customers)
    + (select count(*) from public.customer_addresses) + (select count(*) from public.order_items)
    + (select count(*) from public.order_item_options);
$$;

-- Permissões.
create temp table new_functions as
  select oid, proname from pg_proc
  where pronamespace = 'private'::regnamespace and proname in ('plain_text', 'normalize_neighborhood', 'is_open',
    'find_zone', 'is_product_available', 'clean_line', 'is_line', 'is_whole', 'price_order', 'place_order');
select is((select count(*) from new_functions), 10::bigint, 'as dez funções de private existem');
select is_empty(
  $$ select f.proname from new_functions as f join pg_proc as p using (oid),
       aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) as acl
     where acl.grantee <> p.proowner $$,
  'nenhuma delas tem grant para alguém'
);
select is_empty(
  $$ select proname from pg_proc
     where (oid in (select oid from new_functions) or oid = 'public.create_order(jsonb)'::regprocedure)
       and (proowner <> 'postgres'::regrole or proconfig is distinct from array['search_path=""']) $$,
  'todas são do postgres e com search_path vazio'
);
select results_eq(
  $$ select prosecdef, provolatile::text collate "default" from pg_proc
     where oid in ('public.create_order(jsonb)'::regprocedure, 'private.price_order(jsonb,timestamptz)'::regprocedure)
     order by proname $$,
  $$ values (true, 'v'), (false, 's') $$,
  'create_order é security definer e volatile; price_order é stable'
);
select set_eq(
  $$ select grantee::regrole::text, privilege_type from pg_proc, aclexplode(coalesce(proacl, acldefault('f', proowner)))
     where pg_proc.oid = 'public.create_order(jsonb)'::regprocedure and grantee <> proowner $$,
  $$ values ('service_role', 'EXECUTE') $$,
  'só o service_role executa create_order'
);

insert into auth.users (id, email) values
  (pg_temp.id(70), 'admin-pedido@example.com'), (pg_temp.id(71), 'comum-pedido@example.com');
insert into public.profiles (id, role) values (pg_temp.id(70), 'admin');
create temp table valid as select pg_temp.req() as request;
grant select on valid to anon, authenticated, service_role;

set local role anon;
select throws_ok('select public.create_order((select request from valid))', '42501', null, 'anon não cria pedido');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000071","role":"authenticated"}', true);
select throws_ok('select public.create_order((select request from valid))', '42501', null, 'conta comum não cria pedido');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000070","role":"authenticated"}', true);
select throws_ok('select public.create_order((select request from valid))', '42501', null, 'admin não cria pedido');
reset role;
set local role service_role;
select throws_ok(
  format('insert into public.%I default values', tbl), '42501', null, 'service_role não escreve direto em ' || tbl
) from unnest(array['customers', 'customer_addresses', 'orders', 'order_items', 'order_item_options']) as tbl;
select throws_ok(
  $$ select private.place_order((select request from valid), now()) $$, '42501', null,
  'service_role não chama place_order direto'
);
reset role;

-- Formato: erro, e não recusa.
create temp table malformed (what text, request jsonb);
insert into malformed
select what, request from (values
  ('pedido que não é objeto', '[]'::jsonb),
  ('pedido nulo', null),
  ('sem chave', pg_temp.req() - 'key'),
  ('chave nula', pg_temp.req('{"key":null}')),
  ('sem total visto', pg_temp.req() - 'seen_total_cents'),
  ('total visto em texto', pg_temp.req('{"seen_total_cents":"6900"}')),
  ('total visto quebrado', pg_temp.req('{"seen_total_cents":6900.5}')),
  ('total visto negativo', pg_temp.req('{"seen_total_cents":-1}')),
  ('sem nome', pg_temp.req() - 'name'),
  ('nome só com espaço e controle', pg_temp.req('{"name":" \t\n\u0085 "}')),
  ('nome longo demais', pg_temp.req(jsonb_build_object('name', repeat('a', 81)))),
  ('nome que não é texto', pg_temp.req('{"name":5}')),
  ('sem telefone', pg_temp.req() - 'phone'),
  ('telefone com máscara', pg_temp.req('{"phone":"(11)912345678"}')),
  ('forma de receber desconhecida', pg_temp.req('{"fulfillment":"drone"}')),
  ('sem forma de receber', pg_temp.req() - 'fulfillment'),
  ('pagamento desconhecido', pg_temp.req('{"payment":"fiado"}')),
  ('sem pagamento', pg_temp.req() - 'payment'),
  ('troco com pix', pg_temp.req('{"payment":"pix","change_for_cents":10000}')),
  ('troco em texto', pg_temp.req('{"change_for_cents":"10000"}')),
  ('troco negativo', pg_temp.req('{"change_for_cents":-1}')),
  ('entrega sem endereço', pg_temp.req() - 'address'),
  ('entrega com endereço nulo', pg_temp.req('{"address":null}')),
  ('retirada com endereço', pg_temp.req('{"fulfillment":"pickup"}')),
  ('CEP curto', pg_temp.req('{"address":{"cep":"0100000","street":"a","number":"1","neighborhood":"b"}}')),
  ('sem rua', pg_temp.req('{"address":{"cep":"01000000","number":"1","neighborhood":"b"}}')),
  ('número vazio', pg_temp.req('{"address":{"cep":"01000000","street":"a","number":" ","neighborhood":"b"}}')),
  ('sem bairro', pg_temp.req('{"address":{"cep":"01000000","street":"a","number":"1"}}')),
  ('complemento que não é texto', pg_temp.req('{"address":{"cep":"01000000","street":"a","number":"1","neighborhood":"b","complement":1}}')),
  ('data sem fuso', pg_temp.req('{"scheduled_for":"2030-03-07T20:00:00"}')),
  ('data com texto no meio', pg_temp.req('{"scheduled_for":"2030-03-07Tsegredo+00:00"}')),
  ('data "infinity"', pg_temp.req('{"scheduled_for":"infinity"}')),
  ('sem itens', pg_temp.req() - 'items'),
  ('lista de itens vazia', pg_temp.req('{"items":[]}')),
  ('item que não é objeto', pg_temp.req('{"items":[1]}')),
  ('item sem produto', pg_temp.req('{"items":[{"quantity":1}]}'))
) as cases (what, request);
insert into malformed
select what, pg_temp.req(jsonb_build_object('items', jsonb_build_array(pg_temp.item(2) || change)))
from (values
  ('quantidade zero', '{"quantity":0}'::jsonb),
  ('quantidade 21', '{"quantity":21}'),
  ('quantidade quebrada', '{"quantity":1.5}'),
  ('quantidade nula', '{"quantity":null}'),
  ('observação longa demais', jsonb_build_object('note', repeat('a', 141))),
  ('opções que não são lista', '{"options":{}}'),
  ('opção que não é objeto', '{"options":[1]}'),
  ('opção sem id', '{"options":[{"quantity":1}]}'),
  ('opção sem quantidade', '{"options":[{"option_id":"00000000-0000-4000-8000-000000000030"}]}'),
  ('opção com quantidade zero', '{"options":[{"option_id":"00000000-0000-4000-8000-000000000030","quantity":0}]}')
) as cases (what, change);
insert into malformed values ('opção repetida no item', pg_temp.req(jsonb_build_object('items',
  jsonb_build_array(pg_temp.item(1, 1, jsonb_build_array(pg_temp.opt(30), pg_temp.opt(30)))))));
select throws_ok(format('select pg_temp.place(%L)', request), '22023', null, 'formato: ' || what) from malformed;
select throws_ok(
  $$ select pg_temp.place(pg_temp.req('{"phone":"segredo"}')) $$, '22023', 'pedido malformado: phone',
  'a mensagem nomeia o campo, não o valor'
);

-- Recusas, uma a uma.
create function pg_temp.items_of(variadic products integer[]) returns jsonb language sql as $$
  select jsonb_build_object('items', jsonb_agg(pg_temp.item(p) order by position))
  from unnest(products) with ordinality as u (p, position);
$$;
create function pg_temp.bad_items(variadic products integer[]) returns jsonb language sql as $$
  select pg_temp.refused('items', jsonb_build_object('product_ids', jsonb_agg(pg_temp.id(p) order by position)))
  from unnest(products) with ordinality as u (p, position);
$$;
select is(pg_temp.place(pg_temp.req(pg_temp.items_of(n))), pg_temp.bad_items(n), 'recusa ' || what)
from (values
  (4, 'produto oculto'), (5, 'produto esgotado'), (6, 'produto de categoria oculta'), (99, 'produto inexistente'),
  (11, 'combo com item esgotado'), (12, 'combo com item oculto'), (13, 'combo com item de categoria oculta'),
  (14, 'combo vazio'), (15, 'combo em ciclo'), (3, 'grupo obrigatório sem escolha')
) as cases (n, what);
select is(
  pg_temp.place(pg_temp.req(jsonb_build_object('items', jsonb_build_array(pg_temp.item(product, 1, options))))),
  pg_temp.bad_items(product), 'recusa ' || what
)
from (values
  ('opção inexistente', 1, jsonb_build_array(pg_temp.opt(99))),
  ('opção de outro produto', 2, jsonb_build_array(pg_temp.opt(30))),
  ('opção esgotada', 1, jsonb_build_array(pg_temp.opt(32))),
  ('opção acima do máximo dela', 1, jsonb_build_array(pg_temp.opt(30, 3))),
  ('grupo acima do máximo', 1, jsonb_build_array(pg_temp.opt(30, 2), pg_temp.opt(31, 2))),
  ('dois tamanhos', 3, jsonb_build_array(pg_temp.opt(34), pg_temp.opt(35)))
) as cases (what, product, options);
select is(
  pg_temp.place(pg_temp.req(pg_temp.items_of(5, 2, 4, 5))), pg_temp.bad_items(5, 4),
  'os recusados vêm sem repetir, na ordem do pedido'
);
select is(
  pg_temp.place(pg_temp.req('{"address":{"cep":"05000000","street":"a","number":"1","neighborhood":"Outro"}}')),
  pg_temp.refused('not_served'), 'recusa bairro sem região'
);
select is(
  pg_temp.place(pg_temp.req('{"address":{"cep":"20000000","street":"a","number":"1","neighborhood":"Jardim São Paulo"}}')),
  pg_temp.refused('not_served'), 'recusa CEP de fora da cidade, mesmo com o nome do bairro'
);
-- Um suco: 1000 de 2000.
select is(
  pg_temp.place(pg_temp.req(pg_temp.items_of(2))), pg_temp.refused('below_minimum', '{"missing_cents":1000}'),
  'recusa abaixo do mínimo, dizendo quanto falta'
);
update public.delivery_zones set min_order_cents = 1500;
select is(
  pg_temp.place(pg_temp.req(pg_temp.items_of(2))), pg_temp.refused('below_minimum', '{"missing_cents":500}'),
  'a taxa de 700 não ajuda a chegar no mínimo'
);
update public.delivery_zones set min_order_cents = 2000;
select is(
  pg_temp.place(pg_temp.req('{"change_for_cents":6899}')), pg_temp.refused('change', '{"total_cents":6900}'),
  'recusa troco para menos que o total'
);
select is(
  pg_temp.place(pg_temp.req('{"change_for_cents":26900}')), pg_temp.refused('change', '{"total_cents":6900}'),
  'recusa troco de 200 reais'
);
select is(
  pg_temp.place(pg_temp.req('{"scheduled_for":"2030-03-07T20:00:00-03:00"}')), pg_temp.refused('schedule'),
  'recusa agendamento desligado'
);

-- A ordem: um pedido que erra tudo, consertado um passo de cada vez.
update public.restaurant_settings set operation_mode = 'closed', accepts_pickup = false, payments = '{card}';
create temp table order_case as select
  pg_temp.req('{"change_for_cents":1,"scheduled_for":"2030-03-07T20:00:00-03:00","seen_total_cents":1,
    "address":{"cep":"20000000","street":"a","number":"1","neighborhood":"x"}}'::jsonb
    || pg_temp.items_of(5)) as request;
select is(pg_temp.place(request) ->> 'reason', 'closed', 'primeiro, a loja fechada') from order_case;
update public.restaurant_settings set operation_mode = 'schedule';
select is(pg_temp.place(request) ->> 'reason', 'items', 'depois, os itens') from order_case;
update order_case set request = request || pg_temp.items_of(2);
select is(pg_temp.place(request) ->> 'reason', 'not_served', 'depois, a região') from order_case;
update order_case set request = jsonb_set(request, '{address,cep}', '"01000000"');
select is(pg_temp.place(request) ->> 'reason', 'below_minimum', 'depois, o mínimo') from order_case;
select is(
  pg_temp.place((request - 'address') || '{"fulfillment":"pickup"}') ->> 'reason', 'pickup',
  'na retirada não há mínimo, e a retirada desligada vem a seguir'
) from order_case;
update order_case set request = request || jsonb_build_object('items', jsonb_build_array(pg_temp.item(1, 2)));
select is(pg_temp.place(request) ->> 'reason', 'payment', 'depois, o pagamento') from order_case;
update public.restaurant_settings set payments = '{cash}';
select is(pg_temp.place(request) ->> 'reason', 'change', 'depois, o troco') from order_case;
update order_case set request = request - 'change_for_cents';
select is(pg_temp.place(request) ->> 'reason', 'schedule', 'depois, o agendamento') from order_case;
update order_case set request = request - 'scheduled_for';
select is(
  pg_temp.place(request), '{"result":"total_changed","total_cents":5700}', 'por último, o total diferente'
) from order_case;
update public.restaurant_settings set accepts_pickup = true, payments = '{pix,cash,card}';
select is(pg_temp.written(), 0::bigint, 'nada foi gravado em erro, recusa ou total diferente');

-- Gravação. Controle: vira espaço no nome, no endereço e na observação.
create temp table first as select pg_temp.req(jsonb_build_object(
  'key', pg_temp.id(500), 'name', E'  Ana\r\n\tSilva  ', 'change_for_cents', 20000, 'seen_total_cents', 7900,
  'price_cents', 1, 'total_cents', 1, 'delivery_fee_cents', 0, 'now', '2000-01-01T00:00:00Z',
  'address', jsonb_build_object('cep', '01000000', 'street', E'Rua\u0085das Flores ', 'number', '10',
    'neighborhood', 'Centro', 'complement', '  ', 'reference', 'Portão azul'),
  'items', jsonb_build_array(
    pg_temp.item(1, 2, jsonb_build_array(pg_temp.opt(31), pg_temp.opt(30), pg_temp.opt(33)))
      || jsonb_build_object('note', E'sem\u007fpressa\n', 'unit_price_cents', 1, 'name', 'Outro'),
    pg_temp.item(2) || '{"note":" "}',
    (pg_temp.item(10) - 'options')
  )
)) as request;
-- (3000 + 450 + 600) * 2 + 1000 + 5000 = 14100; desconto 1000; taxa 700; total 13800.
select is(
  pg_temp.place(request), '{"result":"total_changed","total_cents":13800}', 'o total adulterado não passa'
) from first;
update first set request = request || '{"seen_total_cents":13800}';
create temp table answer as select pg_temp.place(request) as data from first;
select is(data ->> 'result', 'created', 'cria o pedido') from answer;
select is(
  data, jsonb_build_object('result', 'created', 'number', o.number, 'public_token', o.public_token),
  'devolve o número e o código do pedido gravado'
) from answer, public.orders as o;
select results_eq(
  $$ select idempotency_key, delivery_zone_id, delivery_zone_name, customer_name, customer_phone,
       address_cep, address_street, address_number, address_neighborhood, address_complement, address_reference,
       fulfillment::text, subtotal_cents, discount_cents, delivery_fee_cents, total_cents, payment_method::text,
       payment_status::text, change_for_cents, status::text, scheduled_for, created_at = now()
     from public.orders $$,
  $$ values (pg_temp.id(500), pg_temp.id(90), 'Perto', 'Ana Silva', '11912345678', '01000000', 'Rua das Flores',
       '10', 'Centro', null::text, 'Portão azul', 'delivery', 14100, 1000, 700, 13800, 'cash', 'pending', 20000,
       'pending', null::timestamptz, true) $$,
  'o pedido, campo a campo'
);
select results_eq(
  $$ select product_id, name, unit_price_cents, unit_discount_cents, quantity, note,
       (extract(epoch from created_at - now()) * 1000000)::integer
     from public.order_items order by created_at $$,
  $$ values (pg_temp.id(1), 'Lanche', 3000, 500, 2, 'sem pressa', 1),
            (pg_temp.id(2), 'Suco', 1000, 0, 1, null, 2),
            (pg_temp.id(10), 'Combo completo', 5000, 0, 1, null, 3) $$,
  'os itens, campo a campo e na ordem do pedido'
);
select results_eq(
  $$ select i.product_id, o.option_id, o.group_name, o.kind::text, o.name, o.price_cents, o.quantity
     from public.order_item_options as o join public.order_items as i on i.id = o.order_item_id
     order by o.created_at $$,
  $$ values (pg_temp.id(1), pg_temp.id(33), 'Tirar', 'removal', 'Sem cebola', 0, 1),
            (pg_temp.id(1), pg_temp.id(30), 'Adicionais', 'extra', 'Bacon', 600, 1),
            (pg_temp.id(1), pg_temp.id(31), 'Adicionais', 'extra', 'Queijo', 450, 1) $$,
  'as opções, na ordem do cardápio'
);
select results_eq(
  $$ select c.name, c.phone, a.cep, a.street, a.number, a.neighborhood, a.complement, a.reference, o.customer_id = c.id
     from public.customers as c join public.customer_addresses as a on a.customer_id = c.id, public.orders as o $$,
  $$ values ('Ana Silva', '11912345678', '01000000', 'Rua das Flores', '10', 'Centro', null::text, 'Portão azul', true) $$,
  'cliente e endereço'
);

-- A mesma chave: o mesmo pedido, antes de qualquer outra conferência.
create temp table same as select data || '{"result":"existing"}' as data from answer;
select is(pg_temp.place(request), data, 'chave repetida') from first, same;
select is(
  pg_temp.place(pg_temp.req(jsonb_build_object('key', pg_temp.id(500), 'phone', '1133334444'))), data,
  'chave repetida com outro conteúdo'
) from same;
select is(
  pg_temp.place(jsonb_build_object('key', pg_temp.id(500))), data, 'chave repetida com o resto malformado'
) from same;
update public.restaurant_settings set operation_mode = 'closed';
select is(pg_temp.place(request), data, 'chave repetida com a loja fechada') from first, same;
update public.restaurant_settings set operation_mode = 'schedule';

-- Preço congelado.
create temp table frozen as
  select to_jsonb(o) as orders,
    (select jsonb_agg(to_jsonb(i) order by i.created_at) from public.order_items as i) as items,
    (select jsonb_agg(to_jsonb(p) order by p.created_at) from public.order_item_options as p) as options
  from public.orders as o;
update public.products set price_cents = 9999, promo_price_cents = null, name = 'Mudou' where id = pg_temp.id(1);
update public.product_options set price_cents = 9999, name = 'Mudou' where id = pg_temp.id(30);
update public.delivery_zones set fee_cents = 1, name = 'Mudou';
select is(pg_temp.place(request), data, 'chave repetida depois de o cardápio mudar') from first, same;
select results_eq(
  $$ select to_jsonb(o),
       (select jsonb_agg(to_jsonb(i) order by i.created_at) from public.order_items as i),
       (select jsonb_agg(to_jsonb(p) order by p.created_at) from public.order_item_options as p)
     from public.orders as o $$,
  'select * from frozen',
  'o pedido gravado não muda com o cardápio'
);
update public.products set price_cents = 3000, promo_price_cents = 2500, name = 'Lanche' where id = pg_temp.id(1);
update public.product_options set price_cents = 600, name = 'Bacon' where id = pg_temp.id(30);
update public.delivery_zones set fee_cents = 700, name = 'Perto';

-- Cliente e endereço que voltam.
select is(
  pg_temp.place(pg_temp.req(jsonb_build_object('name', 'Outro Nome', 'change_for_cents', 6900,
    'address', jsonb_build_object('cep', '01000000', 'street', 'Rua das Flores', 'number', '10',
      'neighborhood', 'Centro', 'reference', 'Portão azul')))) ->> 'result',
  'created', 'o mesmo telefone e endereço, com outra chave'
);
select results_eq(
  $$ select (select count(*) from public.customers), (select name from public.customers),
       (select count(*) from public.customer_addresses), (select count(distinct customer_id) from public.orders) $$,
  $$ values (1::bigint, 'Ana Silva', 1::bigint, 1::bigint) $$,
  'um cliente, com o primeiro nome, e um endereço só'
);
select results_eq(
  $$ select customer_name, change_for_cents from public.orders where idempotency_key <> pg_temp.id(500) $$,
  $$ values ('Outro Nome', null::integer) $$,
  'o pedido guarda o nome digitado, e troco igual ao total é nulo'
);
select is(pg_temp.place(pg_temp.req()) ->> 'result', 'created', 'outro endereço');
select is((select count(*) from public.customer_addresses), 2::bigint, 'endereço diferente é guardado');
select is(
  pg_temp.place((pg_temp.req('{"phone":"1133334444","fulfillment":"pickup","payment":"pix","seen_total_cents":1000,"address":null}')
    || pg_temp.items_of(2))) ->> 'result',
  'created', 'retirada, sem mínimo e sem taxa'
);
select results_eq(
  $$ select fulfillment::text, delivery_zone_id, address_cep, delivery_fee_cents, total_cents,
       (select count(*) from public.customer_addresses as a where a.customer_id = o.customer_id)
     from public.orders as o where customer_phone = '1133334444' $$,
  $$ values ('pickup', null::uuid, null::text, 0, 1000, 0::bigint) $$,
  'a retirada não grava endereço'
);
select is(
  pg_temp.place(pg_temp.req('{"change_for_cents":26899}')) ->> 'result', 'created',
  'troco de 199,99 passa'
);

-- Agendamento. A loja abre das 18h às 23h; "agora" é quarta às 20h, salvo quando dito.
create function pg_temp.schedule(value text, at timestamptz default pg_temp.now_()) returns text language sql as $$
  select coalesce(r ->> 'reason', r ->> 'result')
  from pg_temp.place(pg_temp.req(jsonb_build_object('scheduled_for', value, 'seen_total_cents', 1)), at) as r;
$$;
update public.restaurant_settings set scheduling_enabled = true;
select is(pg_temp.schedule(value, at::timestamptz), expected, what)
from (values
  ('dentro do turno', '2030-03-07T20:00:00-03:00', '2030-03-06 20:00-03', 'total_changed'),
  ('no passado', '2030-03-06T19:00:00-03:00', '2030-03-06 20:00-03', 'schedule'),
  ('no próprio instante', '2030-03-06T20:00:00-03:00', '2030-03-06 20:00-03', 'schedule'),
  ('fora do turno', '2030-03-07T12:00:00-03:00', '2030-03-06 20:00-03', 'schedule'),
  ('no fechamento', '2030-03-07T23:00:00-03:00', '2030-03-06 20:00-03', 'schedule'),
  ('no último dia, mais de 48 h depois', '2030-03-08T22:00:00-03:00', '2030-03-06 18:00-03', 'total_changed'),
  ('um dia além do limite', '2030-03-09T18:00:00-03:00', '2030-03-06 20:00-03', 'schedule'),
  -- 23h de quarta em São Paulo já é quinta em UTC: o dia que vale é o do restaurante.
  ('além do limite na virada do dia', '2030-03-09T18:00:00-03:00', '2030-03-06 23:30-03', 'schedule'),
  ('o limite em outro fuso de escrita', '2030-03-09T01:00:00Z', '2030-03-06 23:30-03', 'total_changed'),
  ('loja fechada pelo horário, agendando', '2030-03-06T18:00:00-03:00', '2030-03-06 10:00-03', 'total_changed')
) as cases (what, value, at, expected);
select is(
  pg_temp.place(pg_temp.req(), '2030-03-06 10:00-03'), pg_temp.refused('closed'),
  'fora do horário e sem agendar, está fechada'
);
update public.restaurant_settings set operation_mode = 'closed';
select is(pg_temp.schedule('2030-03-07T20:00:00-03:00'), 'closed', 'fechada pelo botão, agendar não adianta');
update public.restaurant_settings set operation_mode = 'schedule';
select is(
  pg_temp.place(pg_temp.req('{"scheduled_for":"2030-03-07T20:00:00-03:00"}')) ->> 'result', 'created', 'agenda'
);
select is(
  (select scheduled_for from public.orders where scheduled_for is not null), '2030-03-07 20:00-03'::timestamptz,
  'o horário marcado é gravado'
);

-- A chave secreta, pela função de verdade (com o relógio do banco).
update public.restaurant_settings set operation_mode = 'open';
set local role service_role;
select is(public.create_order((select request from valid)) ->> 'result', 'created', 'service_role cria pedido');
reset role;

select * from finish();
rollback;
