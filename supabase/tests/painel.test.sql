-- Banco do painel: colunas novas, o que o banco passa a recusar e as cinco funções de gravar.
begin;

select plan(239);

-- Sem a demonstração: só os dados daqui. O rollback devolve tudo.
delete from public.featured_slides;
delete from public.combo_items;
delete from public.product_option_group_links;
delete from public.products;
delete from public.product_option_groups;
delete from public.categories;
delete from public.delivery_zones;
delete from public.business_hours;
delete from public.restaurant_settings where is_demo;
insert into public.restaurant_settings default values on conflict do nothing;
update public.restaurant_settings set payments = '{cash,card}', pix_key = null, pix_key_type = null;

-- Identificadores curtos: 1xx categoria, 2xx produto, 3xx grupo, 4xx opção, 5xx região, 6xx slide.
create function pg_temp.id(n integer) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid;
$$;

insert into auth.users (id, email) values
  (pg_temp.id(1), 'admin@example.com'), (pg_temp.id(2), 'comum@example.com'), (pg_temp.id(3), 'ex@example.com');
insert into public.profiles (id, role) values (pg_temp.id(1), 'admin'), (pg_temp.id(3), 'none');

insert into public.categories (id, slug, name, description, scene, sort_order) values
  (pg_temp.id(101), 'c1', 'C1', 'x', 'brasa', 0), (pg_temp.id(102), 'c2', 'C2', 'x', 'milho', 1),
  (pg_temp.id(103), 'c3', 'C3', 'x', 'acai', 2);
insert into public.products (id, category_id, slug, name, description, price_cents, kind, sort_order) values
  (pg_temp.id(201), pg_temp.id(101), 'lanche', 'Lanche', 'x', 3000, 'simple', 0),
  (pg_temp.id(202), pg_temp.id(101), 'suco', 'Suco', 'x', 1000, 'simple', 1),
  (pg_temp.id(203), pg_temp.id(101), 'batata', 'Batata', 'x', 1500, 'simple', 2),
  (pg_temp.id(204), pg_temp.id(101), 'combo', 'Combo', 'x', 5000, 'combo', 7);
insert into public.combo_items (combo_id, product_id, quantity) values (pg_temp.id(204), pg_temp.id(201), 1);
insert into public.product_option_groups (id, name, kind, min_select, max_select) values
  (pg_temp.id(301), 'Adicionais', 'extra', 0, 3), (pg_temp.id(302), 'Tirar', 'removal', 0, 1);
insert into public.product_options (id, group_id, name, price_cents, sort_order) values
  (pg_temp.id(401), pg_temp.id(301), 'Bacon', 600, 0), (pg_temp.id(402), pg_temp.id(301), 'Queijo', 400, 1),
  (pg_temp.id(403), pg_temp.id(302), 'Sem cebola', 0, 0);
insert into public.product_option_group_links (product_id, group_id) values (pg_temp.id(204), pg_temp.id(302));
insert into public.delivery_zones (id, name, sort_order) values (pg_temp.id(501), 'A', 0), (pg_temp.id(502), 'B', 1);
insert into public.featured_slides (id, scene, eyebrow, title, description, primary_label, sort_order) values
  (pg_temp.id(601), 'brasa', 'x', array['Um'], 'x', 'Ver', 0), (pg_temp.id(602), 'brasa', 'x', array['Dois'], 'x', 'Ver', 1);

-- Colunas novas.
select enum_has_labels('public', 'pix_key_type', array['cpf', 'cnpj', 'phone', 'email', 'random'], 'tipos de chave Pix');
select set_eq(
  $$ select col from unnest(array['name', 'description', 'logo_path', 'logo_width', 'logo_height', 'pix_key_type']) as col
     where has_column_privilege('anon', 'public.restaurant_settings', col, 'select') $$,
  array['name', 'description', 'logo_path', 'logo_width', 'logo_height'],
  'o visitante lê nome, descrição e logotipo, e não o tipo da chave Pix'
);
select throws_ok(
  format('update public.restaurant_settings set %I = %L', col, ' '), '23514',
  format('new row for relation "restaurant_settings" violates check constraint "restaurant_settings_%s_check"', col),
  col || ' em branco é recusado'
) from unnest(array['name', 'description']) as col;
select lives_ok(
  $$ update public.restaurant_settings set name = 'Loja', description = 'Boa', logo_path = 'marca/a.webp',
       logo_width = 10, logo_height = 20 $$, 'nome, descrição e logotipo completos');
select throws_ok(
  format('update public.restaurant_settings set %s', change), '23514',
  'new row for relation "restaurant_settings" violates check constraint "restaurant_settings_' || rule || '"',
  'logotipo recusado: ' || change
) from (values
  ('logo_path = null', 'logo_check'), ('logo_width = null', 'logo_check'), ('logo_height = null', 'logo_check'),
  ('logo_width = 0', 'logo_width_check'), ('logo_height = -1', 'logo_height_check')) as v (change, rule);
select lives_ok(
  'update public.restaurant_settings set logo_path = null, logo_width = null, logo_height = null', 'sem logotipo');

-- Chave Pix e tipo. A comparação com normalizePixKey está em tests/db/painel.test.ts.
select lives_ok(
  $$ update public.restaurant_settings set pix_key = '(11) 90000-0083', pix_key_type = null $$,
  'sem tipo, a chave que já existe fica como está');
create function pg_temp.pix(kind text, key text) returns text language sql as $$
  select format('update public.restaurant_settings set pix_key_type = %L, pix_key = %L', kind, key);
$$;
select lives_ok(pg_temp.pix(kind, key), kind || ' aceita ' || key) from (values
  ('cpf', '12345678909'), ('cnpj', '11222333000181'), ('cnpj', '12ABC34501DE35'), ('phone', '+5511900000083'),
  ('email', 'loja@exemplo.com.br'), ('random', '123e4567-e89b-42d3-a456-426614174000')) as v (kind, key);
select throws_ok(pg_temp.pix(kind, key), '23514',
  'new row for relation "restaurant_settings" violates check constraint "restaurant_settings_pix_key_type_check"',
  kind || ' recusa ' || coalesce(key, 'vazio')
) from (values
  ('cpf', null), ('cpf', '123.456.789-09'), ('cpf', '12345678900'), ('cpf', '11111111111'), ('cpf', '+5511900000083'),
  ('cnpj', '11222333000180'), ('cnpj', '00000000000000'), ('cnpj', '12abc34501de35'),
  ('phone', '11900000083'), ('phone', '+551133334444'), ('email', 'Loja@exemplo.com'), ('email', 'loja@exemplo'),
  ('email', repeat('a', 70) || '@exemplo.com'), ('random', '123E4567-E89B-42D3-A456-426614174000')) as v (kind, key);
update public.restaurant_settings set pix_key_type = null, pix_key = null;

-- Caminho de foto: nas três tabelas com foto, no logotipo e nas listas do slide.
create temp table photo_targets (tbl text, rule text, assignment text);
insert into photo_targets values
  ('products', 'image_path', 'update public.products set image_path = %L, image_width = 1, image_height = 1'),
  ('product_options', 'image_path', 'update public.product_options set image_path = %L, image_width = 1, image_height = 1'),
  ('featured_slides', 'image_path', 'update public.featured_slides set image_path = %L, image_width = 1, image_height = 1'),
  ('restaurant_settings', 'logo_path', 'update public.restaurant_settings set logo_path = %L, logo_width = 1, logo_height = 1');
select lives_ok(format(assignment, good), format('%s: caminho %s', tbl, to_jsonb(good)))
  from photo_targets, unnest(array['a.webp', 'produtos/a.webp', ' x ', '..a/b..', 'com espaço/ç.webp']) as good;
select throws_ok(format(assignment, bad), '23514',
  format('new row for relation "%s" violates check constraint "%s_%s_safe_check"', tbl, tbl, rule),
  format('%s: caminho recusado %s', tbl, to_jsonb(bad))
) from photo_targets,
  unnest(array['/x', 'x/', 'a//b', '.', '..', './x', '../x', 'a/../b', 'a/.', 'a\b', E'a\nb', E'a\tb', E'a\x7fb']) as bad;
select lives_ok(
  format('update public.featured_slides set %I = %L', col, '[{"path":"banner/a.webp","width":1,"height":1}]'),
  col || ': caminho bom'
) from unnest(array['ingredients', 'particles']) as col;
select throws_ok(
  format('update public.featured_slides set %I = %L', col,
    jsonb_build_array('{"path":"ok.webp","width":1,"height":1}'::jsonb,
      jsonb_build_object('path', bad, 'width', 1, 'height', 1))),
  '23514',
  format('new row for relation "featured_slides" violates check constraint "featured_slides_%s_safe_check"', col),
  format('%s: caminho recusado %s', col, to_jsonb(bad))
) from unnest(array['ingredients', 'particles']) as col, unnest(array['../a', '/a', 'a\b']) as bad;

-- Turnos: encostar pode, cruzar não, nem pela meia-noite nem de sábado para domingo.
create function pg_temp.shift(weekday integer, opens text, closes text) returns text language sql as $$
  select format('insert into public.business_hours (weekday, opens_at, closes_at) values (%s, %L, %L)', weekday, opens, closes);
$$;
select lives_ok(pg_temp.shift(d, o, c), format('turno aceito: dia %s, %s às %s', d, o, c)) from (values
  (1, '10:00', '14:00'), (1, '14:00', '18:00'), (1, '22:00', '02:00'), (2, '02:00', '03:00'),
  (3, '00:00', '00:00'), (4, '00:00', '01:00'), (6, '20:00', '03:00'), (0, '03:00', '04:00')) as v (d, o, c);
select throws_ok(pg_temp.shift(d, o, c), '23P01', null, format('turno cruzado: dia %s, %s às %s', d, o, c)) from (values
  (1, '13:00', '15:00'), (1, '09:00', '10:01'), (1, '11:00', '12:00'),
  (2, '01:00', '01:30'),  -- dentro do que passou da meia-noite de segunda
  (3, '23:59', '00:30'),  -- quarta já é 24 horas
  (0, '02:59', '02:00'),  -- domingo cedo ainda é sábado
  (0, '00:00', '01:00')) as v (d, o, c);
delete from public.business_hours;
select lives_ok(pg_temp.shift(0, '00:00', '01:00'), 'domingo cedo sem o sábado');
select throws_ok(pg_temp.shift(6, '23:00', '00:30'), '23P01', null, 'sábado que passa da meia-noite cruza o domingo');
delete from public.business_hours;

-- Combo dentro de combo.
insert into public.products (id, category_id, slug, name, description, price_cents, kind, sort_order)
  values (pg_temp.id(205), pg_temp.id(101), 'combo-2', 'Combo 2', 'x', 5000, 'combo', 3);
select throws_ok(
  $$ insert into public.combo_items (combo_id, product_id, quantity) values (pg_temp.id(205), pg_temp.id(204), 1) $$,
  '23514', 'um combo não pode ser item de outro combo', 'combo não entra em combo');
select throws_ok(
  $$ update public.combo_items set product_id = pg_temp.id(205) where combo_id = pg_temp.id(204) $$,
  '23514', 'um combo não pode ser item de outro combo', 'nem por troca de item');
select throws_ok(
  $$ update public.products set kind = 'combo' where id = pg_temp.id(201) $$,
  '23514', 'este produto é item de um combo e não pode virar combo', 'item de combo não vira combo');
select lives_ok($$ update public.products set kind = 'combo' where id = pg_temp.id(203) $$, 'produto solto vira combo');
select lives_ok($$ update public.products set kind = 'simple' where id = pg_temp.id(203) $$, 'e volta');
delete from public.products where id = pg_temp.id(205);

-- As cinco funções.
create temp table saves (signature text, call text);
insert into saves values
  ('save_product(jsonb)', $$ select public.save_product('{}') $$),
  ('save_option_group(jsonb)', $$ select public.save_option_group('{}') $$),
  ('save_combo(jsonb)', $$ select public.save_combo('{}') $$),
  ('save_business_hours(jsonb)', $$ select public.save_business_hours('[]') $$),
  ('save_sort_order(text,uuid[])', $$ select public.save_sort_order('categories', '{}') $$);
grant select on saves to anon, authenticated, service_role;

select results_eq(
  $$ select p.prosecdef, p.proconfig::text collate "default", p.provolatile::text collate "default",
       obj_description(p.oid, 'pg_proc') is not null
     from saves join pg_proc as p on p.oid = ('public.' || saves.signature)::regprocedure $$,
  $$ select false, '{"search_path=\"\""}'::text, 'v'::text, true from saves $$,
  'as cinco são security invoker, volatile, com search_path vazio e comentário'
);
select set_eq(
  $$ select s.signature, a.grantee::regrole::text
     from saves as s join pg_proc as p on p.oid = ('public.' || s.signature)::regprocedure,
       aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) as a
     where a.grantee <> p.proowner $$,
  $$ select signature, 'authenticated'::text from saves $$,
  'só authenticated executa'
);

-- Cadastros inteiros, com as mudanças de cada caso.
create function pg_temp.fields() returns jsonb language sql as $$
  select jsonb_build_object(
    'category_id', pg_temp.id(102), 'slug', 'novo', 'name', 'Novo', 'description', 'Bom',
    'image_path', 'produtos/n.webp', 'image_width', 10, 'image_height', 20,
    'is_active', true, 'is_available', false, 'is_featured', true, 'is_best_seller', true, 'scene', 'couve',
    'price_cents', 2000, 'promo_price_cents', 1500, 'promo_starts_at', '2030-01-01T00:00:00Z',
    'promo_ends_at', '2030-02-01T00:00:00Z', 'badge', 'Da casa');
$$;
create function pg_temp.product(changes jsonb default '{}') returns jsonb language sql as $$
  select pg_temp.fields() || jsonb_build_object('group_ids', jsonb_build_array(pg_temp.id(302), pg_temp.id(301))) || changes;
$$;
create function pg_temp.combo(changes jsonb default '{}') returns jsonb language sql as $$
  select pg_temp.fields() || jsonb_build_object('slug', 'combo-novo', 'items', jsonb_build_array(
    jsonb_build_object('product_id', pg_temp.id(202), 'quantity', 2),
    jsonb_build_object('product_id', pg_temp.id(201), 'quantity', 1))) || changes;
$$;
create function pg_temp.option(changes jsonb default '{}') returns jsonb language sql as $$
  select '{"name":"Nova","price_cents":100,"max_quantity":2,"is_available":true,
    "image_path":null,"image_width":null,"image_height":null}'::jsonb || changes;
$$;
create function pg_temp.grp(changes jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('name', 'Extras', 'kind', 'extra', 'min_select', 0, 'max_select', 2,
    'options', jsonb_build_array(pg_temp.option())) || changes;
$$;
-- Tudo o que as funções gravam.
create function pg_temp.snapshot() returns jsonb language plpgsql as $$
declare data jsonb := '{}'; tbl text; rows jsonb;
begin
  foreach tbl in array array['categories', 'products', 'product_option_groups', 'product_options',
    'product_option_group_links', 'combo_items', 'business_hours', 'delivery_zones', 'featured_slides'] loop
    execute format('select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text), ''[]'') from public.%I as t', tbl)
      into rows;
    data := data || jsonb_build_object(tbl, rows);
  end loop;
  return data;
end $$;
create temp table before as select pg_temp.snapshot() as data;
grant select on before to anon, authenticated;

grant execute on function pg_temp.id(integer), pg_temp.fields(), pg_temp.product(jsonb), pg_temp.combo(jsonb),
  pg_temp.option(jsonb), pg_temp.grp(jsonb) to authenticated;

-- Quem não é administrador. Visitante não tem execute.
set local role anon;
select throws_ok(call, '42501', null, 'visitante não chama ' || signature) from saves;
reset role;
set local role authenticated;
create function pg_temp.act_as(account integer) returns text language sql as $$
  select set_config('request.jwt.claims',
    jsonb_build_object('sub', pg_temp.id(account), 'role', 'authenticated')::text, true);
$$;
select pg_temp.act_as(2) \gset
select throws_ok(call, '42501', 'só para o administrador', 'conta comum não chama ' || signature) from saves;
select pg_temp.act_as(3) \gset
select throws_ok(call, '42501', 'só para o administrador', 'ex-administrador não chama ' || signature) from saves;
reset role;
select is(pg_temp.snapshot(), (select data from before), 'e nada mudou');

set local role authenticated;
select pg_temp.act_as(1) \gset

-- save_product: cria.
select lives_ok($$ select public.save_product(pg_temp.product()) $$, 'administrador cria produto');
select is(
  (select to_jsonb(p) - array['id', 'created_at', 'promo_starts_at', 'promo_ends_at'] from public.products as p where slug = 'novo'),
  pg_temp.fields() - array['promo_starts_at', 'promo_ends_at'] || '{"kind":"simple","sort_order":8}',
  'todos os campos gravados, no fim da ordem'
);
select results_eq(
  $$ select l.group_id, l.sort_order from public.product_option_group_links as l
     join public.products as p on p.id = l.product_id where p.slug = 'novo' order by 2 $$,
  $$ values (pg_temp.id(302), 0), (pg_temp.id(301), 1) $$, 'grupos na ordem da lista');

-- Edita: sem sort_order mantém, com ele muda; grupos podem sair todos.
create function pg_temp.saved(changes jsonb default '{}') returns jsonb language sql as $$
  select pg_temp.product(jsonb_build_object('id', (select id from public.products where slug = 'novo')) || changes);
$$;
select is(
  public.save_product(pg_temp.saved('{"name":"Outro","promo_price_cents":null,"promo_starts_at":null,"promo_ends_at":null,"group_ids":[],"kind":"simple"}')),
  (select id from public.products where slug = 'novo'), 'editar devolve o mesmo id');
select results_eq(
  $$ select name, promo_price_cents, sort_order, (select count(*) from public.product_option_group_links as l where l.product_id = p.id)
     from public.products as p where slug = 'novo' $$,
  $$ values ('Outro', null::integer, 8, 0::bigint) $$, 'editado, na mesma posição e sem grupos');
select lives_ok($$ select public.save_product(pg_temp.saved('{"sort_order":4}')) $$, 'com sort_order');
select is((select sort_order from public.products where slug = 'novo'), 4, 'a posição mudou');

-- Recusas. O que sobrar gravado aparece na comparação do fim.
reset role;
update before set data = pg_temp.snapshot();
set local role authenticated;
select throws_ok(format('select public.save_product(%L)', bad), '22023', message, message) from (values
  ('[]'::jsonb, 'product precisa ser um objeto'),
  ('null', 'product precisa ser um objeto'),
  (pg_temp.saved() - 'promo_price_cents', 'falta o campo promo_price_cents em product'),
  (pg_temp.saved() - 'group_ids', 'falta o campo group_ids em product'),
  (pg_temp.saved('{"created_at":null}'), 'campo desconhecido em product: created_at'),
  (pg_temp.saved('{"items":[]}'), 'campo desconhecido em product: items'),
  (pg_temp.saved('{"kind":"combo"}'), 'kind precisa ser simple'),
  (pg_temp.saved('{"kind":null}'), 'kind precisa ser simple'),
  (pg_temp.saved('{"group_ids":null}'), 'group_ids precisa ser uma lista'),
  (pg_temp.saved('{"group_ids":[null]}'), 'group_ids tem item repetido ou vazio'),
  (pg_temp.saved(jsonb_build_object('group_ids', jsonb_build_array(pg_temp.id(301), pg_temp.id(301)))),
    'group_ids tem item repetido ou vazio')) as v (bad, message);
select throws_ok(
  format('select public.save_product(%L)', pg_temp.saved(jsonb_build_object('name', 'Meio', 'group_ids', jsonb_build_array(pg_temp.id(301), pg_temp.id(999))))),
  '23503', null, 'grupo inexistente');
select throws_ok(format('select public.save_product(%L)', pg_temp.saved('{"price_cents":0}')), '23514', null, 'vale o check da tabela');
select throws_ok(format('select public.save_product(%L)', pg_temp.saved('{"price_cents":"dez"}')), '22P02', null, 'tipo errado cai no cast');
select throws_ok(format('select public.save_product(%L)', pg_temp.product(jsonb_build_object('id', id))),
  'P0002', 'produto inexistente', 'id que não é de produto simples: ' || id)
  from unnest(array[pg_temp.id(999), pg_temp.id(204)]) as id;
reset role;
select is(pg_temp.snapshot(), (select data from before), 'produto recusado não grava nada');
set local role authenticated;

-- save_combo.
select lives_ok($$ select public.save_combo(pg_temp.combo()) $$, 'administrador cria combo');
select results_eq(
  $$ select i.product_id, i.quantity, i.sort_order from public.combo_items as i
     join public.products as p on p.id = i.combo_id where p.slug = 'combo-novo' and p.kind = 'combo' order by 3 $$,
  $$ values (pg_temp.id(202), 2, 0), (pg_temp.id(201), 1, 1) $$, 'itens na ordem da lista');
select is(
  public.save_combo(pg_temp.combo(jsonb_build_object('id', pg_temp.id(204), 'slug', 'combo', 'items',
    jsonb_build_array(jsonb_build_object('product_id', pg_temp.id(203), 'quantity', 3))))),
  pg_temp.id(204), 'edita o combo');
select results_eq(
  $$ select product_id, quantity from public.combo_items where combo_id = pg_temp.id(204) $$,
  $$ values (pg_temp.id(203), 3) $$, 'itens trocados');
select results_eq(
  $$ select group_id from public.product_option_group_links where product_id = pg_temp.id(204) $$,
  $$ values (pg_temp.id(302)) $$, 'os grupos ligados ao combo ficam');

reset role;
update before set data = pg_temp.snapshot();
set local role authenticated;
create function pg_temp.items(variadic products uuid[]) returns jsonb language sql as $$
  select pg_temp.combo(jsonb_build_object('id', pg_temp.id(204), 'slug', 'combo', 'items',
    (select jsonb_agg(jsonb_build_object('product_id', p, 'quantity', 1)) from unnest(products) as p)));
$$;
select throws_ok(format('select public.save_combo(%L)', bad), '22023', message, message) from (values
  (pg_temp.combo() - 'items', 'falta o campo items em combo'),
  (pg_temp.combo('{"group_ids":[]}'), 'campo desconhecido em combo: group_ids'),
  (pg_temp.combo('{"kind":"simple"}'), 'kind precisa ser combo'),
  (pg_temp.combo('{"items":{}}'), 'items precisa ser uma lista'),
  (pg_temp.combo('{"items":[]}'), 'items precisa de ao menos um produto'),
  (pg_temp.combo('{"items":[1]}'), 'items precisa ser um objeto'),
  (pg_temp.combo('{"items":[{"product_id":null}]}'), 'falta o campo quantity em items'),
  (pg_temp.items(pg_temp.id(201), pg_temp.id(201)), 'items repete um produto')) as v (bad, message);
select throws_ok(format('select public.save_combo(%L)', pg_temp.items(pg_temp.id(201), pg_temp.id(999))), '23503', null, 'item inexistente');
select throws_ok(format('select public.save_combo(%L)', pg_temp.items(pg_temp.id(201), (select id from public.products where slug = 'combo-novo'))),
  '23514', 'um combo não pode ser item de outro combo', 'combo não entra em combo pela função');
select throws_ok(format('select public.save_combo(%L)', pg_temp.combo(jsonb_build_object('id', id))),
  'P0002', 'combo inexistente', 'id que não é de combo: ' || id)
  from unnest(array[pg_temp.id(999), pg_temp.id(201)]) as id;
reset role;
select is(pg_temp.snapshot(), (select data from before), 'combo recusado não grava nada');
set local role authenticated;

-- save_option_group: cria, mantém o id, apaga quem não veio, na ordem da lista.
select lives_ok($$ select public.save_option_group(pg_temp.grp()) $$, 'administrador cria grupo');
select results_eq(
  $$ select o.name, o.sort_order from public.product_options as o
     join public.product_option_groups as g on g.id = o.group_id where g.name = 'Extras' $$,
  $$ values ('Nova', 0) $$, 'grupo criado com a opção');
create function pg_temp.edit(options jsonb, changes jsonb default '{}') returns jsonb language sql as $$
  select pg_temp.grp(jsonb_build_object('id', pg_temp.id(301), 'name', 'Mudado', 'options', options) || changes);
$$;
select is(
  public.save_option_group(pg_temp.edit(jsonb_build_array(
    pg_temp.option(), pg_temp.option(jsonb_build_object('id', pg_temp.id(402), 'name', 'Cheddar'))))),
  pg_temp.id(301), 'edita o grupo');
select results_eq(
  $$ select id = pg_temp.id(402), name, sort_order from public.product_options
     where group_id = pg_temp.id(301) order by sort_order $$,
  $$ values (false, 'Nova', 0), (true, 'Cheddar', 1) $$, 'a opção mantida conserva o id, e a que não veio sai');

reset role;
update before set data = pg_temp.snapshot();
set local role authenticated;
create function pg_temp.kept(changes jsonb default '{}') returns jsonb language sql as $$
  select pg_temp.option(jsonb_build_object('id', pg_temp.id(402)) || changes);
$$;
select throws_ok(format('select public.save_option_group(%L)', bad), '22023', message, message) from (values
  (pg_temp.grp() - 'kind', 'falta o campo kind em option_group'),
  (pg_temp.grp('{"sort_order":1}'), 'campo desconhecido em option_group: sort_order'),
  (pg_temp.grp('{"options":null}'), 'options precisa ser uma lista'),
  (pg_temp.grp('{"options":[]}'), 'options precisa de ao menos uma opção'),
  (pg_temp.edit(jsonb_build_array(pg_temp.option() - 'price_cents')), 'falta o campo price_cents em options'),
  (pg_temp.edit(jsonb_build_array(pg_temp.option('{"sort_order":1}'))), 'campo desconhecido em options: sort_order'),
  (pg_temp.edit(jsonb_build_array(pg_temp.kept(), pg_temp.kept())), 'options repete uma opção')) as v (bad, message);
select throws_ok(
  format('select public.save_option_group(%L)', pg_temp.edit(jsonb_build_array(
    pg_temp.kept('{"name":"Meio"}'), pg_temp.option(jsonb_build_object('id', other))))),
  'P0002', 'opção que não é deste grupo', 'opção de outro grupo ou inexistente: ' || other)
  from unnest(array[pg_temp.id(403), pg_temp.id(999)]) as other;
select throws_ok(
  format('select public.save_option_group(%L)', pg_temp.grp(jsonb_build_object('options', jsonb_build_array(pg_temp.kept())))),
  'P0002', 'opção que não é deste grupo', 'grupo novo não toma opção de outro');
select throws_ok(format('select public.save_option_group(%L)', pg_temp.grp(jsonb_build_object('id', pg_temp.id(999)))),
  'P0002', 'grupo inexistente', 'grupo inexistente');
select throws_ok(
  format('select public.save_option_group(%L)', pg_temp.edit(jsonb_build_array(pg_temp.kept('{"price_cents":-1}')))),
  '23514', null, 'vale o check da opção');
reset role;
select is(pg_temp.snapshot(), (select data from before), 'grupo recusado não grava nada');
set local role authenticated;

-- save_business_hours: a semana inteira.
select lives_ok($$ select public.save_business_hours('[{"weekday":1,"opens_at":"18:00","closes_at":"23:00"}]') $$, 'grava a semana');
select lives_ok(
  $$ select public.save_business_hours('[{"weekday":1,"opens_at":"11:00","closes_at":"14:00"},
       {"weekday":6,"opens_at":"20:00","closes_at":"02:00"}]') $$, 'grava de novo');
select results_eq(
  'select weekday, opens_at::text, closes_at::text from public.business_hours order by 1, 2',
  $$ values (1, '11:00:00', '14:00:00'), (6, '20:00:00', '02:00:00') $$, 'a semana anterior saiu');
reset role;
update before set data = pg_temp.snapshot();
set local role authenticated;
select throws_ok(format('select public.save_business_hours(%L)', bad), code, message, bad) from (values
  ('{}', '22023', 'shifts precisa ser uma lista'),
  ('[1]', '22023', 'shifts precisa ser um objeto'),
  ('[{"weekday":1,"opens_at":"18:00"}]', '22023', 'falta o campo closes_at em shifts'),
  ('[{"weekday":1,"opens_at":"18:00","closes_at":"23:00","id":null}]', '22023', 'campo desconhecido em shifts: id'),
  ('[{"weekday":1,"opens_at":"18:00","closes_at":"23:00"},{"weekday":1,"opens_at":"22:00","closes_at":"23:30"}]', '23P01', null),
  ('[{"weekday":7,"opens_at":"18:00","closes_at":"23:00"}]', '23514', null)) as v (bad, code, message);
reset role;
select is(pg_temp.snapshot(), (select data from before), 'semana recusada não muda nada');
set local role authenticated;
select lives_ok($$ select public.save_business_hours('[]') $$, 'semana vazia');
select is((select count(*) from public.business_hours), 0::bigint, 'nenhum turno');

-- save_sort_order.
select lives_ok(
  format('select public.save_sort_order(%L, %L)', target, array[pg_temp.id(b), pg_temp.id(a)]), 'ordena ' || target)
  from (values ('categories', 101, 103), ('products', 201, 202), ('delivery_zones', 501, 502), ('featured_slides', 601, 602))
    as v (target, a, b);
select results_eq(
  'select sort_order from public.categories order by id', $$ values (1), (1), (0) $$, 'quem não veio fica como está');
select results_eq(
  format('select sort_order from public.%I where id in (%L, %L) order by id', target, pg_temp.id(a), pg_temp.id(b)),
  $$ values (1), (0) $$, 'posições em ' || target)
  from (values ('products', 201, 202), ('delivery_zones', 501, 502), ('featured_slides', 601, 602)) as v (target, a, b);
reset role;
update before set data = pg_temp.snapshot();
set local role authenticated;
select throws_ok(format('select public.save_sort_order(%L, %L)', target, ids), '22023', message, message) from (values
  ('business_hours', '{}'::uuid[], 'target inválido'),
  (null, '{}', 'target inválido'),
  ('categories', null, 'ids tem item repetido ou vazio'),
  ('categories', array[pg_temp.id(101), null], 'ids tem item repetido ou vazio'),
  ('categories', array[pg_temp.id(101), pg_temp.id(101)], 'ids tem item repetido ou vazio')) as v (target, ids, message);
select throws_ok(
  format('select public.save_sort_order(%L, %L)', 'categories', array[pg_temp.id(101), pg_temp.id(999)]),
  'P0002', 'ids tem item inexistente', 'id inexistente');
select lives_ok($$ select public.save_sort_order('categories', '{}') $$, 'lista vazia');
reset role;
select is(pg_temp.snapshot(), (select data from before), 'ordem recusada ou vazia não muda nada');

select * from finish();
rollback;
