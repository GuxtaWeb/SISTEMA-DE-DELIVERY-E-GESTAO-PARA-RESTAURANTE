-- Pedidos e limite de tentativas: aceite do card, permissões, limites de cada campo,
-- apagamentos e hit_rate_limit.
begin;

select plan(488);

-- Atalho: recusa por um check, conferindo o nome dele.
create function pg_temp.refuses(stmt text, tbl text, constraint_name text, description text) returns text
language sql as $$
  select throws_ok(
    stmt, '23514',
    format('new row for relation "%s" violates check constraint "%s"', tbl, constraint_name),
    description
  );
$$;
-- Tudo o que quem chama enxerga numa tabela.
create function pg_temp.snapshot(tbl text) returns jsonb language plpgsql as $$
declare data jsonb;
begin
  execute format('select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text), ''[]'') from public.%I as t', tbl)
    into data;
  return data;
end $$;
grant execute on function pg_temp.snapshot(text) to anon, authenticated, service_role;
grant execute on function pg_temp.refuses(text, text, text, text) to service_role;

create temp table order_tables (ord int, tbl text);
insert into order_tables values
  (1, 'customers'), (2, 'customer_addresses'), (3, 'orders'), (4, 'order_items'), (5, 'order_item_options');
create temp view all_tables as
  select ord, tbl from order_tables union all select 6, 'rate_limits';

-- Listas fechadas, na ordem do código.
select enum_has_labels('public', 'order_status',
  array['pending', 'confirmed', 'preparing', 'ready', 'out', 'completed', 'cancelled'], 'etapas do pedido');
select enum_has_labels('public', 'order_fulfillment', array['delivery', 'pickup'], 'formas de receber');
select enum_has_labels('public', 'payment_status', array['pending', 'paid'], 'situações do pagamento');

-- Tipo de cada coluna; `?` marca as que aceitam vazio, como no plano.
select results_eq(
  $$ select relname::text collate "default",
       string_agg(attname || ' ' || format_type(atttypid, atttypmod) || case when attnotnull then '' else '?' end, ', ' order by attnum) collate "default"
     from pg_class join pg_attribute on attrelid = pg_class.oid and attnum > 0 and not attisdropped
     where relnamespace = 'public'::regnamespace and relname in (select tbl from all_tables)
     group by 1 order by 1 $$,
  $$ values
    ('customer_addresses', 'id uuid, customer_id uuid, cep text, street text, number text, neighborhood text, '
      'complement text?, reference text?, created_at timestamp with time zone'),
    ('customers', 'id uuid, name text, phone text, created_at timestamp with time zone'),
    ('order_item_options', 'id uuid, order_item_id uuid, option_id uuid?, group_name text, kind option_group_kind, '
      'name text, price_cents integer, quantity integer, created_at timestamp with time zone'),
    ('order_items', 'id uuid, order_id uuid, product_id uuid?, name text, unit_price_cents integer, '
      'unit_discount_cents integer, quantity integer, note text?, created_at timestamp with time zone'),
    ('orders', 'id uuid, number integer, public_token uuid, idempotency_key uuid, customer_id uuid?, '
      'delivery_zone_id uuid?, customer_name text?, customer_phone text?, delivery_zone_name text?, address_cep text?, '
      'address_street text?, address_number text?, address_neighborhood text?, address_complement text?, '
      'address_reference text?, fulfillment order_fulfillment, subtotal_cents integer, discount_cents integer, '
      'delivery_fee_cents integer, total_cents integer, payment_method payment_method, payment_status payment_status, '
      'change_for_cents integer?, status order_status, confirmed_at timestamp with time zone?, '
      'preparing_at timestamp with time zone?, ready_at timestamp with time zone?, out_at timestamp with time zone?, '
      'completed_at timestamp with time zone?, cancelled_at timestamp with time zone?, '
      'scheduled_for timestamp with time zone?, created_at timestamp with time zone, '
      'personal_data_erased_at timestamp with time zone?'),
    ('rate_limits', 'key text, window_start timestamp with time zone, hits integer, created_at timestamp with time zone') $$,
  'colunas, tipos e obrigatoriedade como no plano'
);
-- Fora desta lista, esquecer um valor obrigatório dá erro.
select results_eq(
  $$ select attrelid::regclass::text collate "default",
       string_agg(attname || '=' || pg_get_expr(adbin, adrelid), ', ' order by attnum) collate "default"
     from pg_attrdef join pg_attribute on attrelid = adrelid and attnum = adnum
     where adrelid in (select format('public.%I', tbl)::regclass from all_tables)
     group by 1 order by 1 $$,
  $$ values
    ('customer_addresses', 'id=gen_random_uuid(), created_at=now()'),
    ('customers', 'id=gen_random_uuid(), created_at=now()'),
    ('order_item_options', 'id=gen_random_uuid(), created_at=now()'),
    ('order_items', 'id=gen_random_uuid(), created_at=now()'),
    ('orders', 'id=gen_random_uuid(), public_token=gen_random_uuid(), payment_status=''pending''::payment_status, '
      'status=''pending''::order_status, created_at=now()'),
    ('rate_limits', 'hits=1, created_at=now()') $$,
  'padrões previstos, e só eles'
);
select results_eq(
  $$ select attrelid::regclass::text collate "default", attname::text collate "default", attidentity::text collate "default"
     from pg_attribute where attrelid in (select format('public.%I', tbl)::regclass from all_tables) and attidentity <> '' $$,
  $$ values ('orders', 'number', 'a') $$,
  'só o número do pedido é identidade, sempre gerada'
);
select results_eq(
  $$ select conrelid::regclass::text collate "default", pg_get_constraintdef(oid) collate "default" from pg_constraint
     where contype in ('p', 'u') and conrelid in (select format('public.%I', tbl)::regclass from all_tables)
     order by 1, 2 $$,
  $$ values ('customer_addresses', 'PRIMARY KEY (id)'),
            ('customers', 'PRIMARY KEY (id)'), ('customers', 'UNIQUE (phone)'),
            ('order_item_options', 'PRIMARY KEY (id)'), ('order_items', 'PRIMARY KEY (id)'),
            ('orders', 'PRIMARY KEY (id)'), ('orders', 'UNIQUE (idempotency_key)'), ('orders', 'UNIQUE (number)'),
            ('orders', 'UNIQUE (public_token)'), ('rate_limits', 'PRIMARY KEY (window_start, key)') $$,
  'chaves primárias e unicidade'
);
select results_eq(
  $$ select conname::text collate "default", confrelid::regclass::text collate "default", confdeltype::text collate "default"
     from pg_constraint where contype = 'f' and conrelid in (select format('public.%I', tbl)::regclass from all_tables)
     order by 1 $$,
  $$ values ('customer_addresses_customer_id_fkey', 'customers', 'c'),
            ('order_item_options_option_id_fkey', 'product_options', 'n'),
            ('order_item_options_order_item_id_fkey', 'order_items', 'c'),
            ('order_items_order_id_fkey', 'orders', 'c'),
            ('order_items_product_id_fkey', 'products', 'n'),
            ('orders_customer_id_fkey', 'customers', 'n'),
            ('orders_delivery_zone_id_fkey', 'delivery_zones', 'n') $$,
  'chaves estrangeiras e a ação ao apagar'
);
select results_eq(
  $$ select tablename::text collate "default", regexp_replace(indexdef, '^.* USING btree ', '') collate "default"
     from pg_indexes where schemaname = 'public' and tablename in (select tbl from all_tables) order by 1, 2 $$,
  $$ values ('customer_addresses', '(customer_id)'), ('customer_addresses', '(id)'),
            ('customers', '(id)'), ('customers', '(phone)'),
            ('order_item_options', '(id)'), ('order_item_options', '(option_id)'), ('order_item_options', '(order_item_id)'),
            ('order_items', '(id)'), ('order_items', '(order_id)'), ('order_items', '(product_id)'),
            ('orders', '(cancelled_at)'), ('orders', '(completed_at)'), ('orders', '(customer_id)'), ('orders', '(delivery_zone_id)'), ('orders', '(id)'),
            ('orders', '(idempotency_key)'), ('orders', '(number)'), ('orders', '(public_token)'),
            ('orders', '(status, created_at)'), ('rate_limits', '(window_start, key)') $$,
  'índices'
);
select results_eq(
  $$ select prosecdef, provolatile::text collate "default", proconfig::text collate "default",
       prorettype::regtype::text collate "default", lanname::text collate "default"
     from pg_proc join pg_language on pg_language.oid = prolang
     where pg_proc.oid = 'public.hit_rate_limit(text,integer,integer)'::regprocedure $$,
  $$ values (false, 'v', '{"search_path=\"\""}', 'boolean', 'plpgsql') $$,
  'hit_rate_limit é security invoker, volatile e com search_path vazio'
);

-- Privilégios exatos.
select set_eq(
  $$ select relname::text, grantee::regrole::text, privilege_type from pg_class, aclexplode(relacl)
     where pg_class.oid in (select format('public.%I', tbl)::regclass from all_tables) and grantee <> relowner $$,
  $$ select tbl, 'authenticated'::text as r, 'SELECT'::text as p from order_tables
     union all
     select 'rate_limits', 'service_role', x from unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE']) as x $$,
  'privilégios de tabela previstos'
);
select is_empty(
  $$ select attname from pg_attribute, aclexplode(attacl)
     where attrelid in (select format('public.%I', tbl)::regclass from all_tables) $$,
  'não há privilégio de coluna'
);
select is_empty(
  $$ select 1 from pg_class, aclexplode(relacl)
     where pg_class.oid = pg_get_serial_sequence('public.orders', 'number')::regclass and grantee <> relowner $$,
  'ninguém tem privilégio na sequência do número'
);
select set_eq(
  $$ select grantee::regrole::text, privilege_type from pg_proc, aclexplode(coalesce(proacl, acldefault('f', proowner)))
     where pg_proc.oid = 'public.hit_rate_limit(text,integer,integer)'::regprocedure and grantee <> proowner $$,
  $$ values ('service_role', 'EXECUTE') $$,
  'só o service_role executa hit_rate_limit'
);
select results_eq(
  $$ select tablename::text collate "default", policyname::text collate "default", cmd collate "default", roles::text collate "default"
     from pg_policies where schemaname = 'public' and tablename in (select tbl from all_tables) order by 1 $$,
  $$ select tbl, tbl || '_admin_reads', 'SELECT', '{authenticated}' from order_tables order by 1 $$,
  'uma política de leitura do administrador por tabela, e nenhuma no limite'
);

-- Dados de teste, gravados como postgres.
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'admin@example.com'),
  ('00000000-0000-4000-8000-00000000000c', 'comum@example.com'),
  ('00000000-0000-4000-8000-00000000000d', 'sem-perfil@example.com');
insert into public.profiles (id, role) values
  ('00000000-0000-4000-8000-00000000000a', 'admin'),
  ('00000000-0000-4000-8000-00000000000c', 'none');
insert into public.categories (id, slug, name, description, scene) values
  ('00000000-0000-4000-8000-0000000000f1', 'teste-pedidos', 'Teste', 'x', 'brasa');
insert into public.products (id, category_id, slug, name, description, price_cents) values
  ('00000000-0000-4000-8000-0000000000f2', '00000000-0000-4000-8000-0000000000f1', 'lanche-teste', 'Lanche', 'x', 2500);
insert into public.product_option_groups (id, name, kind, min_select, max_select) values
  ('00000000-0000-4000-8000-0000000000f3', 'Extras', 'extra', 0, 2);
insert into public.product_options (id, group_id, name, price_cents) values
  ('00000000-0000-4000-8000-0000000000f4', '00000000-0000-4000-8000-0000000000f3', 'Queijo', 300);
insert into public.delivery_zones (id, name) values ('00000000-0000-4000-8000-000000000091', 'Centro');
insert into public.customers (id, name, phone) values
  ('00000000-0000-4000-8000-000000000011', 'Cliente Teste', '11912345678');
insert into public.customer_addresses (id, customer_id, cep, street, number, neighborhood) values
  ('00000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000011', '01000000', 'Rua A', '1', 'Centro');
insert into public.orders (
  id, idempotency_key, customer_id, delivery_zone_id, customer_name, customer_phone, delivery_zone_name,
  address_cep, address_street, address_number, address_neighborhood, fulfillment,
  subtotal_cents, discount_cents, delivery_fee_cents, total_cents, payment_method
) values (
  '00000000-0000-4000-8000-000000000013', '00000000-0000-4000-8000-000000000113',
  '00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000091',
  'Cliente Teste', '11912345678', 'Centro', '01000000', 'Rua A', '1', 'Centro', 'delivery', 5000, 500, 700, 5200, 'cash'
);
insert into public.order_items (id, order_id, product_id, name, unit_price_cents, unit_discount_cents, quantity) values
  ('00000000-0000-4000-8000-000000000014', '00000000-0000-4000-8000-000000000013',
   '00000000-0000-4000-8000-0000000000f2', 'Lanche', 2500, 250, 2);
insert into public.order_item_options (id, order_item_id, option_id, group_name, kind, name, price_cents, quantity) values
  ('00000000-0000-4000-8000-000000000015', '00000000-0000-4000-8000-000000000014',
   '00000000-0000-4000-8000-0000000000f4', 'Extras', 'extra', 'Queijo', 300, 1);
insert into public.rate_limits (key, window_start) values (repeat('0', 64), now());

-- Uma linha nova válida em cada tabela.
create temp table new_rows (ord int, tbl text, new_row text);
insert into new_rows values
  (1, 'customers', $$ insert into public.customers (name, phone) values ('Outra', '1133334444') $$),
  (2, 'customer_addresses', $$ insert into public.customer_addresses (customer_id, cep, street, number, neighborhood)
     values ('00000000-0000-4000-8000-000000000011', '02000000', 'Rua B', '2', 'Centro') $$),
  (3, 'orders', $$ insert into public.orders (idempotency_key, customer_name, customer_phone, fulfillment,
     subtotal_cents, discount_cents, delivery_fee_cents, total_cents, payment_method)
     values (gen_random_uuid(), 'Outra', '1133334444', 'pickup', 100, 0, 0, 100, 'pix') $$),
  (4, 'order_items', $$ insert into public.order_items (order_id, name, unit_price_cents, unit_discount_cents, quantity)
     values ('00000000-0000-4000-8000-000000000013', 'Suco', 800, 0, 1) $$),
  (5, 'order_item_options', $$ insert into public.order_item_options (order_item_id, group_name, kind, name, price_cents, quantity)
     values ('00000000-0000-4000-8000-000000000014', 'Sem', 'removal', 'Cebola', 0, 1) $$),
  (6, 'rate_limits', $$ insert into public.rate_limits (key, window_start) values (repeat('1', 64), now()) $$);
-- Todo comando de escrita e de leitura, por tabela.
create temp view attempts as
  select ord, 1 as step, 'lê ' || tbl as what, format('select * from public.%I', tbl) as stmt from all_tables
  union all select ord, 2, 'insere em ' || tbl, new_row from new_rows
  union all select ord, 3, 'altera ' || tbl, format('update public.%I set created_at = now()', tbl) from all_tables
  union all select ord, 4, 'apaga de ' || tbl, format('delete from public.%I', tbl) from all_tables;
create temp table before as select tbl, pg_temp.snapshot(tbl) as data from all_tables;
grant select on order_tables, new_rows, before to anon, authenticated, service_role;
grant select on all_tables, attempts to anon, authenticated, service_role;

-- Visitante.
set local role anon;
select throws_ok(stmt, '42501', null, 'anon não ' || what) from attempts order by ord, step;
select throws_ok($$ select public.hit_rate_limit(repeat('2', 64), 3, 60) $$, '42501', null, 'anon não chama hit_rate_limit');
reset role;

-- Conta comum: lê zero linhas dos pedidos e não escreve; no limite, nem lê.
create function pg_temp.common_account(who text, sub text) returns setof text language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', sub, 'role', 'authenticated')::text, true);
  return query select is(pg_temp.snapshot(tbl), '[]'::jsonb, who || ' lê zero linhas de ' || tbl)
    from order_tables order by ord;
  return query select throws_ok(a.stmt, '42501', null, who || ' não ' || a.what)
    from attempts as a where a.step > 1 or a.ord = 6 order by a.ord, a.step;
  return query select throws_ok($q$ select public.hit_rate_limit(repeat('2', 64), 3, 60) $q$, '42501', null,
    who || ' não chama hit_rate_limit');
end $$;
grant execute on function pg_temp.common_account(text, text) to authenticated;

set local role authenticated;
select pg_temp.common_account('papel none', '00000000-0000-4000-8000-00000000000c');
select pg_temp.common_account('sem perfil', '00000000-0000-4000-8000-00000000000d');

-- Administrador: lê tudo e não escreve.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
select is(pg_temp.snapshot(tbl), data, 'admin lê tudo em ' || tbl) from before join order_tables using (tbl) order by ord;
select throws_ok(stmt, '42501', null, 'admin não ' || what) from attempts where step > 1 or ord = 6 order by ord, step;
select throws_ok($$ select public.hit_rate_limit(repeat('2', 64), 3, 60) $$, '42501', null, 'admin não chama hit_rate_limit');
reset role;

-- Tirado o papel, a mesma sessão perde na hora.
update public.profiles set role = 'none' where id = '00000000-0000-4000-8000-00000000000a';
set local role authenticated;
select pg_temp.common_account('ex-admin', '00000000-0000-4000-8000-00000000000a');
reset role;
update public.profiles set role = 'admin' where id = '00000000-0000-4000-8000-00000000000a';

-- Servidor: nada nos pedidos; no limite, só o que precisa.
set local role service_role;
select throws_ok(stmt, '42501', null, 'service_role não ' || what) from attempts where ord < 6 order by ord, step;
select lives_ok(stmt, 'service_role ' || what) from attempts where ord = 6 order by step;
reset role;

select is(pg_temp.snapshot(tbl), data, 'os dados continuam iguais em ' || tbl)
  from before join order_tables using (tbl) order by ord;

-- Limites. Uma linha por tabela, mexendo numa coisa de cada vez.
insert into public.rate_limits (key, window_start) values (repeat('0', 64), now());
create temp table targets (tbl text, key text);
insert into targets values
  ('customers', $$ id = '00000000-0000-4000-8000-000000000011' $$),
  ('customer_addresses', $$ id = '00000000-0000-4000-8000-000000000012' $$),
  ('orders', $$ id = '00000000-0000-4000-8000-000000000013' $$),
  ('order_items', $$ id = '00000000-0000-4000-8000-000000000014' $$),
  ('order_item_options', $$ id = '00000000-0000-4000-8000-000000000015' $$),
  ('rate_limits', $$ key = repeat('0', 64) $$);
create function pg_temp.change(target text, assignment text) returns text language sql as $$
  select format('update public.%I set %s where %s', tbl, assignment, key) from targets where tbl = target;
$$;

-- Obrigatórias (a identidade recusa antes, com outro erro).
select throws_ok(pg_temp.change(tbl, attname || ' = null'), '23502', null, format('%s.%s é obrigatório', tbl, attname))
  from targets join pg_attribute on attrelid = format('public.%I', tbl)::regclass
  where attnum > 0 and attnotnull and attidentity = '' order by tbl, attnum;

-- Texto: nunca em branco, e até o limite em letras (não em bytes).
create temp table texts (tbl text, col text, size int);
insert into texts values
  ('customers', 'name', 80),
  ('customer_addresses', 'street', 120), ('customer_addresses', 'number', 10), ('customer_addresses', 'neighborhood', 80),
  ('customer_addresses', 'complement', 80), ('customer_addresses', 'reference', 120),
  ('orders', 'customer_name', 80), ('orders', 'delivery_zone_name', null), ('orders', 'address_street', 120),
  ('orders', 'address_number', 10), ('orders', 'address_neighborhood', 80), ('orders', 'address_complement', 80),
  ('orders', 'address_reference', 120),
  ('order_items', 'name', null), ('order_items', 'note', 140),
  ('order_item_options', 'group_name', null), ('order_item_options', 'name', null);
select pg_temp.refuses(
  pg_temp.change(tbl, format('%I = %L', col, blank)), tbl, format('%s_%s_check', tbl, col),
  format('%s.%s recusa texto em branco %s', tbl, col, to_jsonb(blank))
) from texts, unnest(array['', '   ', E'\t', E'\n']) as blank;
select lives_ok(
  pg_temp.change(tbl, format('%I = %L', col, repeat('é', coalesce(size, 200)))),
  format('%s.%s aceita %s letras', tbl, col, coalesce(size, 200))
) from texts;
select pg_temp.refuses(
  pg_temp.change(tbl, format('%I = %L', col, repeat(letter, size + 1))), tbl, format('%s_%s_check', tbl, col),
  format('%s.%s recusa %s letras %s', tbl, col, size + 1, letter)
) from texts, unnest(array['a', 'é']) as letter where size is not null;
select lives_ok(pg_temp.change(tbl, col || ' = null'), format('%s.%s é opcional', tbl, col))
  from texts where col in ('complement', 'reference', 'address_complement', 'address_reference', 'note');

-- Telefone e CEP, nas colunas originais e nas cópias.
create temp table formats (tbl text, col text, good text[], bad text[]);
insert into formats
  select t.tbl, t.col, v.good, v.bad from (values
    ('customers', 'phone', 'phone'), ('orders', 'customer_phone', 'phone'),
    ('customer_addresses', 'cep', 'cep'), ('orders', 'address_cep', 'cep')
  ) as t (tbl, col, kind) join (values
    ('phone', array['11912345678', '99999999999', '1123456789', '1153456789'],
      array['', '1112345678', '1163456789', '11812345678', '119123456789', '119123456', '112345678', '01912345678',
        '10912345678', '(11)912345678', '11 912345678', E'11912345678\n', 'a11912345678']),
    ('cep', array['00000000', '99999999'],
      array['', '0100000', '010000000', '01000-000', '0100000a', ' 01000000', E'01000000\n'])
  ) as v (kind, good, bad) using (kind);
select lives_ok(pg_temp.change(tbl, format('%I = %L', col, value)), format('%s.%s aceita %s', tbl, col, value))
  from formats, unnest(good) as value;
select pg_temp.refuses(
  pg_temp.change(tbl, format('%I = %L', col, value)), tbl, format('%s_%s_check', tbl, col),
  format('%s.%s recusa %s', tbl, col, to_jsonb(value))
) from formats, unnest(bad) as value;
select throws_ok(
  $$ insert into public.customers (name, phone) select 'Repetido', phone from public.customers $$,
  '23505', null, 'telefone não repete'
);

-- Quantidades.
create temp table quantity_tables (tbl text);
insert into quantity_tables values ('order_items'), ('order_item_options');
select lives_ok(pg_temp.change(tbl, 'quantity = ' || good), format('%s.quantity aceita %s', tbl, good))
  from quantity_tables, unnest(array[1, 20]) as good;
select pg_temp.refuses(
  pg_temp.change(tbl, 'quantity = ' || bad), tbl, tbl || '_quantity_check', format('%s.quantity recusa %s', tbl, bad)
) from quantity_tables, unnest(array[-1, 0, 21]) as bad;

-- Dinheiro, total, desconto e troco. O pedido é 5000 - 500 + 700 = 5200, em dinheiro.
-- `check_name` vazio: passa. Os negativos de subtotal, preço e troco caem antes no check da tabela.
create temp table money (ord int, tbl text, assignment text, check_name text, what text);
insert into money values
  (1, 'orders', 'total_cents = 5201', 'orders_total_check', 'total para mais'),
  (2, 'orders', 'total_cents = 5199', 'orders_total_check', 'total para menos'),
  (3, 'orders', 'subtotal_cents = -1', 'orders_discount_check', 'subtotal negativo'),
  (4, 'orders', 'discount_cents = -1, total_cents = 5701', 'orders_discount_cents_check', 'desconto negativo'),
  (5, 'orders', 'delivery_fee_cents = -1, total_cents = 4499', 'orders_delivery_fee_cents_check', 'taxa negativa'),
  (6, 'orders', 'total_cents = -1', 'orders_total_cents_check', 'total negativo'),
  (7, 'orders', 'change_for_cents = -1', 'orders_change_check', 'troco negativo'),
  (8, 'orders', 'discount_cents = 5001, total_cents = 699', 'orders_discount_check', 'desconto maior que o subtotal'),
  (9, 'orders', 'discount_cents = 5000, total_cents = 700', null, 'desconto igual ao subtotal'),
  (10, 'orders', 'subtotal_cents = 0, discount_cents = 0, delivery_fee_cents = 0, total_cents = 0', null, 'tudo zero'),
  (11, 'orders', 'subtotal_cents = 5000, discount_cents = 500, delivery_fee_cents = 700, total_cents = 5200', null, 'volta'),
  (12, 'orders', 'change_for_cents = 5200', 'orders_change_check', 'troco igual ao total'),
  (13, 'orders', 'change_for_cents = 5199', 'orders_change_check', 'troco menor que o total'),
  (14, 'orders', 'change_for_cents = 5201', null, 'troco maior que o total'),
  (15, 'orders', 'payment_method = ''pix''', 'orders_change_check', 'troco com pix'),
  (16, 'orders', 'payment_method = ''card''', 'orders_change_check', 'troco com cartão'),
  (17, 'orders', 'change_for_cents = null', null, 'sem troco'),
  (18, 'orders', 'payment_method = ''card''', null, 'cartão sem troco'),
  (19, 'order_items', 'unit_price_cents = -1', 'order_items_discount_check', 'preço negativo'),
  (20, 'order_items', 'unit_discount_cents = -1', 'order_items_unit_discount_cents_check', 'desconto negativo no item'),
  (21, 'order_items', 'unit_discount_cents = 2501', 'order_items_discount_check', 'desconto maior que o preço'),
  (22, 'order_items', 'unit_discount_cents = 2500', null, 'desconto igual ao preço'),
  (23, 'order_items', 'unit_price_cents = 0, unit_discount_cents = 0', null, 'preço zero'),
  (24, 'order_item_options', 'price_cents = -1', 'order_item_options_price_cents_check', 'opção com preço negativo'),
  (25, 'order_item_options', 'price_cents = 0', null, 'opção grátis');
-- Em laço: a ordem das linhas importa, porque as aceitas ficam gravadas.
create function pg_temp.money_cases() returns setof text language plpgsql as $$
declare c record;
begin
  for c in select * from money order by ord loop
    if c.check_name is null then
      return next lives_ok(pg_temp.change(c.tbl, c.assignment), 'aceita ' || c.what);
    else
      return next pg_temp.refuses(pg_temp.change(c.tbl, c.assignment), c.tbl, c.check_name, 'recusa ' || c.what);
    end if;
  end loop;
end $$;
select pg_temp.money_cases();

-- Entrega exige região e endereço; o vínculo e o complemento não.
select pg_temp.refuses(
  pg_temp.change('orders', col || ' = null'), 'orders', 'orders_fulfillment_check', 'entrega sem ' || col
) from unnest(array['delivery_zone_name', 'address_cep', 'address_street', 'address_number', 'address_neighborhood']) as col;
select lives_ok(
  pg_temp.change('orders', 'delivery_zone_id = null, delivery_fee_cents = 0, total_cents = 4500'),
  'entrega grátis com a região já apagada'
);

-- Retirada: sem nenhuma cópia, sem região e sem taxa.
select lives_ok(
  pg_temp.change('orders', 'fulfillment = ''pickup'', delivery_zone_name = null, address_cep = null, address_street = null, '
    'address_number = null, address_neighborhood = null, address_complement = null, address_reference = null'),
  'retirada sem endereço'
);
select pg_temp.refuses(
  pg_temp.change('orders', assignment), 'orders', 'orders_fulfillment_check', 'retirada com ' || assignment
) from unnest(array[
  'delivery_zone_name = ''Centro''', 'address_cep = ''01000000''', 'address_street = ''Rua A''', 'address_number = ''1''',
  'address_neighborhood = ''Centro''', 'address_complement = ''x''', 'address_reference = ''x''',
  'delivery_zone_id = ''00000000-0000-4000-8000-000000000091''', 'delivery_fee_cents = 1, total_cents = 4501'
]) as assignment;

-- Como um pedido nasce.
create temp table born (ord int, id uuid, number int, public_token uuid, payment_status text, status text);
with first as (
  insert into public.orders (idempotency_key, customer_name, customer_phone, fulfillment,
    subtotal_cents, discount_cents, delivery_fee_cents, total_cents, payment_method)
  values ('00000000-0000-4000-8000-000000000201', 'Pix', '1133334444', 'pickup', 100, 0, 0, 100, 'pix')
  returning *
)
insert into born select 1, id, number, public_token, payment_status, status from first;
with second as (
  insert into public.orders (idempotency_key, customer_name, customer_phone, fulfillment,
    subtotal_cents, discount_cents, delivery_fee_cents, total_cents, payment_method)
  values ('00000000-0000-4000-8000-000000000202', 'Cartão', '1133334444', 'pickup', 100, 0, 0, 100, 'card')
  returning *
)
insert into born select 2, id, number, public_token, payment_status, status from second;
select results_eq(
  'select payment_status, status from born order by ord',
  $$ values ('pending', 'pending'), ('pending', 'pending') $$,
  'pix nasce com pagamento pendente, e todo pedido nasce pending'
);
select is((select max(number) - min(number) from born), 1, 'o número é sequencial');
select is((select count(distinct public_token) from born), 2::bigint, 'cada pedido tem o seu token');
select throws_ok(
  $$ insert into public.orders (number, idempotency_key, customer_name, customer_phone, fulfillment,
       subtotal_cents, discount_cents, delivery_fee_cents, total_cents, payment_method)
     values (999, gen_random_uuid(), 'x', '1133334444', 'pickup', 100, 0, 0, 100, 'pix') $$,
  '428C9', null, 'número não aceita valor dado'
);
select throws_ok(pg_temp.change('orders', 'number = 999'), '428C9', null, 'número não é alterado');
select throws_ok(
  pg_temp.change('orders', 'idempotency_key = ''00000000-0000-4000-8000-000000000201'''),
  '23505', null, 'idempotency_key não repete'
);
select throws_ok(
  pg_temp.change('orders', format('public_token = %L', public_token)), '23505', null, 'public_token não repete'
) from born where ord = 1;

-- Ao apagar. O pedido volta a ter cliente, região, produto e opção.
update public.orders set delivery_zone_id = null, fulfillment = 'delivery', delivery_zone_name = 'Centro',
  address_cep = '01000000', address_street = 'Rua A', address_number = '1', address_neighborhood = 'Centro'
  where id = '00000000-0000-4000-8000-000000000013';
update public.orders set delivery_zone_id = '00000000-0000-4000-8000-000000000091'
  where id = '00000000-0000-4000-8000-000000000013';
create temp table linked (ord int, tbl text, col text, parent text, parent_id uuid, row_id uuid, role_name text);
insert into linked values
  (1, 'orders', 'delivery_zone_id', 'delivery_zones', '00000000-0000-4000-8000-000000000091',
    '00000000-0000-4000-8000-000000000013', 'authenticated'),
  (2, 'order_items', 'product_id', 'products', '00000000-0000-4000-8000-0000000000f2',
    '00000000-0000-4000-8000-000000000014', 'authenticated'),
  (3, 'order_item_options', 'option_id', 'product_options', '00000000-0000-4000-8000-0000000000f4',
    '00000000-0000-4000-8000-000000000015', 'authenticated'),
  (4, 'orders', 'customer_id', 'customers', '00000000-0000-4000-8000-000000000011',
    '00000000-0000-4000-8000-000000000013', 'postgres');
create function pg_temp.row_of(tbl text, row_id uuid) returns jsonb language plpgsql as $$
declare data jsonb;
begin
  execute format('select to_jsonb(t) from public.%I as t where id = %L', tbl, row_id) into data;
  return data;
end $$;
create function pg_temp.delete_parents() returns setof text language plpgsql as $$
declare
  l record;
  previous jsonb;
  removed bigint;
begin
  for l in select * from linked order by ord loop
    previous := pg_temp.row_of(l.tbl, l.row_id);
    return next is(previous ->> l.col, l.parent_id::text, format('%s.%s estava ligado', l.tbl, l.col));
    perform set_config('role', l.role_name, true);
    execute format('delete from public.%I where id = %L', l.parent, l.parent_id);
    get diagnostics removed = row_count;
    perform set_config('role', 'none', true);
    return next is(removed, 1::bigint, format('%s apaga de %s', l.role_name, l.parent));
    return next is(pg_temp.row_of(l.tbl, l.row_id), previous || jsonb_build_object(l.col, null),
      format('apagar em %s só esvazia %s.%s', l.parent, l.tbl, l.col));
  end loop;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
select pg_temp.delete_parents();
select is((select count(*) from public.customer_addresses), 0::bigint, 'apagar o cliente leva os endereços');
delete from public.orders where id = '00000000-0000-4000-8000-000000000013';
select is((select count(*) from public.order_items), 0::bigint, 'apagar o pedido leva os itens');
select is((select count(*) from public.order_item_options), 0::bigint, 'e as opções');

-- Limite de tentativas, como o servidor chama.
delete from public.rate_limits;
set local role service_role;
select is(public.hit_rate_limit(repeat('a', 64), 3, 600), true, 'tentativa ' || n) from generate_series(1, 3) as n;
select is(public.hit_rate_limit(repeat('a', 64), 3, 600), false, 'a quarta é bloqueada');
select is(public.hit_rate_limit(repeat('b', 64), 3, 600), true, 'outra chave não é afetada');
select is(public.hit_rate_limit(repeat('a', 64), 3, 600), false, 'e a primeira continua bloqueada');
reset role;
select results_eq(
  $$ select hits, extract(epoch from window_start)::bigint % 600, window_start <= now(), window_start > now() - interval '600 seconds'
     from public.rate_limits where key = repeat('a', 64) $$,
  $$ values (5, 0::bigint, true, true) $$,
  'uma linha por janela, alinhada, contando todas as tentativas'
);
-- now() fica parado na transação: envelhecer a linha é o que faz a janela passar.
update public.rate_limits set window_start = window_start - interval '600 seconds' where key = repeat('a', 64);
set local role service_role;
select is(public.hit_rate_limit(repeat('a', 64), 3, 600), true, 'libera na janela seguinte');
reset role;

insert into public.rate_limits (key, window_start) values
  (repeat('c', 64), now() - interval '1 day 1 second'),
  (repeat('d', 64), now() - interval '23 hours 59 minutes');
set local role service_role;
select is(public.hit_rate_limit(repeat('b', 64), 3, 60), true, 'chamada com janela curta');
select is_empty(
  $$ select 1 from public.rate_limits where key = repeat('c', 64) $$, 'janela vencida há mais de um dia é apagada'
);
select isnt_empty(
  $$ select 1 from public.rate_limits where key = repeat('d', 64) $$, 'a de menos de um dia fica'
);
select is(public.hit_rate_limit(repeat('e', 64), 1, 86400), true, 'janela de um dia passa');
select is(public.hit_rate_limit(repeat('e', 64), 1, 86400), false, 'e bloqueia');
select is(public.hit_rate_limit(repeat('f', 64), 1, 1), true, 'janela de um segundo, outra chave');
select is(public.hit_rate_limit(repeat('e', 64), 1, 86400), false, 'a janela longa continua bloqueada');

select pg_temp.refuses(
  format('select public.hit_rate_limit(%L, 3, 60)', bad), 'rate_limits', 'rate_limits_key_check',
  'chave recusada ' || to_jsonb(bad)::text
) from unnest(array[
  '192.168.0.1', '2001:db8::1', repeat('A', 64), repeat('g', 64), repeat('a', 63), repeat('a', 65), '',
  repeat('a', 64) || E'\n'
]) as bad;
select throws_ok('select public.hit_rate_limit(null, 3, 60)', '23502', null, 'chave nula é recusada');
select throws_ok(
  format('select public.hit_rate_limit(repeat(''a'', 64), %s)', bad), '22023', null, 'parâmetros recusados: ' || bad
) from unnest(array[
  '0, 60', '-1, 60', '3, 0', '3, -1', '3, 86401', 'null, 60', '3, null', 'null, null', 'null, 0', '0, null'
]) as bad;
reset role;
select throws_ok(
  $$ update public.rate_limits set hits = 0 $$, '23514',
  'new row for relation "rate_limits" violates check constraint "rate_limits_hits_check"', 'hits começa em 1'
);

select * from finish();
rollback;
