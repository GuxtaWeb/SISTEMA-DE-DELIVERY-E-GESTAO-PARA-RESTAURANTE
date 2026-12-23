-- Cardápio e banner: aceite do card, permissões, visibilidade e limites de cada coluna.
begin;

select plan(514);

-- Atalho: recusa por um check, conferindo o nome dele.
create function pg_temp.refuses(stmt text, tbl text, constraint_name text, description text) returns text
language sql as $$
  select throws_ok(
    stmt, '23514',
    format('new row for relation "%s" violates check constraint "%s"', tbl, constraint_name),
    description
  );
$$;
-- Linhas que o comando alcançou, com os direitos de quem chama.
create function pg_temp.affected(stmt text) returns bigint language plpgsql as $$
declare total bigint;
begin
  execute stmt;
  get diagnostics total = row_count;
  return total;
end $$;
-- Tudo o que quem chama enxerga numa tabela.
create function pg_temp.snapshot(tbl text) returns jsonb language plpgsql as $$
declare data jsonb;
begin
  execute format('select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text), ''[]'') from public.%I as t', tbl)
    into data;
  return data;
end $$;
grant execute on function pg_temp.affected(text), pg_temp.snapshot(text) to anon, authenticated, service_role;

-- Listas fechadas, na ordem do código.
select enum_has_labels('public', 'scene_id', array['brasa', 'milho', 'couve', 'goiaba', 'acai', 'mare'], 'cenas iguais às do código');
select enum_has_labels('public', 'product_kind', array['simple', 'combo'], 'tipos de produto');
select enum_has_labels('public', 'option_group_kind', array['size', 'extra', 'removal'], 'tipos de grupo iguais aos do código');

-- Tipo de cada coluna; `?` marca as que aceitam vazio, como no plano.
select results_eq(
  $$ select relname::text collate "default",
       string_agg(attname || ' ' || format_type(atttypid, atttypmod) || case when attnotnull then '' else '?' end, ', ' order by attnum) collate "default"
     from pg_class join pg_attribute on attrelid = pg_class.oid and attnum > 0 and not attisdropped
     where relnamespace = 'public'::regnamespace
       and relname in ('categories', 'products', 'product_option_groups', 'product_options',
                       'product_option_group_links', 'combo_items', 'featured_slides')
     group by 1 order by 1 $$,
  $$ values
    ('categories', 'id uuid, slug text, name text, description text, scene scene_id, sort_order integer, '
      'is_active boolean, created_at timestamp with time zone'),
    ('combo_items', 'combo_id uuid, product_id uuid, quantity integer, sort_order integer, created_at timestamp with time zone'),
    ('featured_slides', 'id uuid, scene scene_id, eyebrow text, title text[], description text, '
      'image_path text?, image_width integer?, image_height integer?, sort_order integer, is_active boolean, '
      'product_id uuid?, category_id uuid?, primary_label text, secondary_label text?, '
      'ingredients jsonb, particles jsonb, created_at timestamp with time zone'),
    ('product_option_group_links', 'product_id uuid, group_id uuid, sort_order integer, created_at timestamp with time zone'),
    ('product_option_groups', 'id uuid, name text, kind option_group_kind, min_select integer, max_select integer, '
      'created_at timestamp with time zone'),
    ('product_options', 'id uuid, group_id uuid, name text, price_cents integer, max_quantity integer, is_available boolean, '
      'image_path text?, image_width integer?, image_height integer?, sort_order integer, created_at timestamp with time zone'),
    ('products', 'id uuid, category_id uuid, slug text, name text, description text, '
      'image_path text?, image_width integer?, image_height integer?, sort_order integer, '
      'is_active boolean, is_available boolean, is_featured boolean, is_best_seller boolean, '
      'kind product_kind, scene scene_id?, price_cents integer, promo_price_cents integer?, '
      'promo_starts_at timestamp with time zone?, promo_ends_at timestamp with time zone?, badge text?, '
      'created_at timestamp with time zone') $$,
  'colunas, tipos e obrigatoriedade como no plano'
);
select has_index(
  'public', 'products', 'products_category_id_sort_order_idx', array['category_id', 'sort_order'],
  'produtos têm índice por categoria e ordem'
);

-- Começo vazio, com ou sem a carga (seed.sql); o rollback devolve tudo. A ordem respeita as chaves.
delete from public.featured_slides;
delete from public.combo_items;
delete from public.product_option_group_links;
delete from public.product_options;
delete from public.product_option_groups;
delete from public.products;
delete from public.categories;

-- Dados de teste. Ids: c = categoria, a = produto, b = grupo, d = opção, e = slide.
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'admin@example.com'),
  ('00000000-0000-4000-8000-00000000000c', 'comum@example.com'),
  ('00000000-0000-4000-8000-00000000000d', 'sem-perfil@example.com');
insert into public.profiles (id, role) values
  ('00000000-0000-4000-8000-00000000000a', 'admin'),
  ('00000000-0000-4000-8000-00000000000c', 'none');

insert into public.categories (id, slug, name, description, scene, is_active) values
  ('00000000-0000-4000-8000-0000000000c1', 'lanches', 'Lanches', 'Da chapa.', 'brasa', true),
  ('00000000-0000-4000-8000-0000000000c2', 'oculta', 'Oculta', 'Fora do ar.', 'milho', false);
insert into public.products (id, category_id, slug, name, description, price_cents, is_active, is_available, kind) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c1', 'visivel', 'Visível', 'x', 1000, true, true, 'simple'),
  ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000000c1', 'inativo', 'Inativo', 'x', 1000, false, true, 'simple'),
  ('00000000-0000-4000-8000-0000000000a3', '00000000-0000-4000-8000-0000000000c2', 'de-categoria-inativa', 'De categoria inativa', 'x', 1000, true, true, 'simple'),
  ('00000000-0000-4000-8000-0000000000a4', '00000000-0000-4000-8000-0000000000c1', 'esgotado', 'Esgotado', 'x', 1000, true, false, 'simple'),
  ('00000000-0000-4000-8000-0000000000a5', '00000000-0000-4000-8000-0000000000c1', 'combo', 'Combo', 'x', 2000, true, true, 'combo'),
  ('00000000-0000-4000-8000-0000000000a6', '00000000-0000-4000-8000-0000000000c1', 'combo-inativo', 'Combo inativo', 'x', 2000, false, true, 'combo'),
  ('00000000-0000-4000-8000-0000000000a7', '00000000-0000-4000-8000-0000000000c2', 'combo-oculto', 'Combo oculto', 'x', 2000, true, true, 'combo');
-- b1 do visível, b2 do inativo, b3 da categoria inativa, b4 dividido, b5 sem vínculo.
insert into public.product_option_groups (id, name, kind, min_select, max_select) values
  ('00000000-0000-4000-8000-0000000000b1', 'Visível', 'extra', 0, 3),
  ('00000000-0000-4000-8000-0000000000b2', 'Do inativo', 'extra', 0, 3),
  ('00000000-0000-4000-8000-0000000000b3', 'Da categoria inativa', 'extra', 0, 3),
  ('00000000-0000-4000-8000-0000000000b4', 'Dividido', 'removal', 0, 1),
  ('00000000-0000-4000-8000-0000000000b5', 'Sem vínculo', 'extra', 0, 1);
insert into public.product_options (id, group_id, name, price_cents, is_available) values
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000b1', 'Disponível', 100, true),
  ('00000000-0000-4000-8000-0000000000d2', '00000000-0000-4000-8000-0000000000b1', 'Em falta', 100, false),
  ('00000000-0000-4000-8000-0000000000d3', '00000000-0000-4000-8000-0000000000b2', 'Do inativo', 100, true),
  ('00000000-0000-4000-8000-0000000000d4', '00000000-0000-4000-8000-0000000000b3', 'Da categoria inativa', 100, true),
  ('00000000-0000-4000-8000-0000000000d5', '00000000-0000-4000-8000-0000000000b4', 'Dividida', 0, true),
  ('00000000-0000-4000-8000-0000000000d6', '00000000-0000-4000-8000-0000000000b5', 'Órfã', 0, true);
insert into public.product_option_group_links (product_id, group_id) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000b1'),
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000b4'),
  ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000000b2'),
  ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000000b4'),
  ('00000000-0000-4000-8000-0000000000a3', '00000000-0000-4000-8000-0000000000b3');
insert into public.combo_items (combo_id, product_id, quantity) values
  ('00000000-0000-4000-8000-0000000000a5', '00000000-0000-4000-8000-0000000000a1', 1),
  ('00000000-0000-4000-8000-0000000000a5', '00000000-0000-4000-8000-0000000000a2', 1),
  ('00000000-0000-4000-8000-0000000000a6', '00000000-0000-4000-8000-0000000000a1', 1),
  ('00000000-0000-4000-8000-0000000000a7', '00000000-0000-4000-8000-0000000000a1', 1);
insert into public.featured_slides (id, scene, eyebrow, title, description, primary_label, is_active) values
  ('00000000-0000-4000-8000-0000000000e1', 'brasa', 'Hoje', array['Na brasa'], 'x', 'Pedir', true),
  ('00000000-0000-4000-8000-0000000000e2', 'brasa', 'Depois', array['Guardado'], 'x', 'Pedir', false);

-- As sete tabelas, com uma linha nova válida e o filtro que a encontra. A ordem respeita as chaves.
create temp table menu_tables (ord int, tbl text, new_row text, new_key text);
insert into menu_tables values
  (1, 'categories',
   $$ insert into public.categories (id, slug, name, description, scene) values ('00000000-0000-4000-8000-0000000000c9', 'nova', 'Nova', 'x', 'acai') $$,
   $$ id = '00000000-0000-4000-8000-0000000000c9' $$),
  (2, 'products',
   $$ insert into public.products (id, category_id, slug, name, description, price_cents) values ('00000000-0000-4000-8000-0000000000a9', '00000000-0000-4000-8000-0000000000c9', 'novo', 'Novo', 'x', 500) $$,
   $$ id = '00000000-0000-4000-8000-0000000000a9' $$),
  (3, 'product_option_groups',
   $$ insert into public.product_option_groups (id, name, kind, min_select, max_select) values ('00000000-0000-4000-8000-0000000000b9', 'Novo', 'size', 1, 1) $$,
   $$ id = '00000000-0000-4000-8000-0000000000b9' $$),
  (4, 'product_options',
   $$ insert into public.product_options (id, group_id, name, price_cents) values ('00000000-0000-4000-8000-0000000000d9', '00000000-0000-4000-8000-0000000000b9', 'Nova', 0) $$,
   $$ id = '00000000-0000-4000-8000-0000000000d9' $$),
  (5, 'product_option_group_links',
   $$ insert into public.product_option_group_links (product_id, group_id) values ('00000000-0000-4000-8000-0000000000a9', '00000000-0000-4000-8000-0000000000b9') $$,
   $$ product_id = '00000000-0000-4000-8000-0000000000a9' $$),
  (6, 'combo_items',
   $$ insert into public.combo_items (combo_id, product_id, quantity) values ('00000000-0000-4000-8000-0000000000a5', '00000000-0000-4000-8000-0000000000a9', 2) $$,
   $$ product_id = '00000000-0000-4000-8000-0000000000a9' $$),
  (7, 'featured_slides',
   $$ insert into public.featured_slides (id, scene, eyebrow, title, description, primary_label, product_id, category_id, ingredients, particles)
      values ('00000000-0000-4000-8000-0000000000e9', 'mare', 'x', array['Um', 'Dois'], 'x', 'Ver',
        '00000000-0000-4000-8000-0000000000a9', '00000000-0000-4000-8000-0000000000c9',
        '[{"path":"a.webp","width":10,"height":10,"scale":1.5,"rotation":-10}]', '[{"path":"b.webp","width":1,"height":1}]') $$,
   $$ id = '00000000-0000-4000-8000-0000000000e9' $$);
create temp table seen (tbl text, data jsonb);
create temp table totals as select tbl, jsonb_array_length(pg_temp.snapshot(tbl)) as total from menu_tables;
grant select on menu_tables, totals to anon, authenticated, service_role;
grant select, insert on seen to anon, authenticated;

-- Privilégios exatos.
select set_eq(
  $$ select relname::text, grantee::regrole::text, privilege_type from pg_class, aclexplode(relacl)
     where pg_class.oid in (select format('public.%I', tbl)::regclass from menu_tables) and grantee <> relowner $$,
  $$ select tbl::text as t, 'anon'::text as r, 'SELECT'::text as p from menu_tables
     union all
     select tbl, 'authenticated', x from menu_tables, unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE']) as x $$,
  'as sete tabelas só têm os privilégios previstos'
);

-- Toda chave estrangeira tem índice que começa por ela.
select is_empty(
  $$ select conname::text from pg_constraint as c
     where contype = 'f' and connamespace = 'public'::regnamespace
       and not exists (
         select 1 from pg_index as i
         where i.indrelid = c.conrelid and i.indpred is null
           and (i.indkey::int2[])[0:cardinality(c.conkey) - 1] = c.conkey
       ) $$,
  'toda chave estrangeira tem índice'
);
select results_eq(
  $$ select conname::text collate "default", confdeltype::text collate "default" from pg_constraint
     where contype = 'f' and conrelid in (select format('public.%I', tbl)::regclass from menu_tables)
     order by 1 $$,
  $$ values ('combo_items_combo_id_fkey', 'c'), ('combo_items_product_id_fkey', 'r'),
            ('featured_slides_category_id_fkey', 'n'), ('featured_slides_product_id_fkey', 'n'),
            ('product_option_group_links_group_id_fkey', 'r'), ('product_option_group_links_product_id_fkey', 'c'),
            ('product_options_group_id_fkey', 'c'), ('products_category_id_fkey', 'r') $$,
  'cada chave estrangeira apaga do jeito previsto'
);

-- Visitante: aceite e escrita.
set local role anon;
select throws_ok('update public.products set price_cents = 1', '42501', null, 'visitante não muda preço');
select lives_ok(format('select * from public.%I', tbl), 'anon lê ' || tbl) from menu_tables order by ord;
select throws_ok(new_row, '42501', null, 'anon não insere em ' || tbl) from menu_tables order by ord;
select throws_ok(format('update public.%I set created_at = now()', tbl), '42501', null, 'anon não altera ' || tbl)
  from menu_tables order by ord;
select throws_ok(format('delete from public.%I', tbl), '42501', null, 'anon não apaga de ' || tbl)
  from menu_tables order by ord;

-- Visibilidade.
select results_eq(
  'select slug from public.categories order by 1',
  $$ values ('lanches') $$,
  'categoria inativa não aparece'
);
select results_eq(
  'select slug from public.products order by 1',
  $$ values ('combo'), ('esgotado'), ('visivel') $$,
  'produto inativo e de categoria inativa não aparecem; o esgotado aparece'
);
select results_eq(
  'select name from public.product_option_groups order by id',
  $$ values ('Visível'), ('Dividido') $$,
  'só grupo de produto visível; o dividido aparece e o sem vínculo não'
);
select results_eq(
  'select name from public.product_options order by id',
  $$ values ('Disponível'), ('Em falta'), ('Dividida') $$,
  'opções seguem o grupo; a opção em falta aparece'
);
select results_eq(
  'select right(product_id::text, 2), right(group_id::text, 2) from public.product_option_group_links order by 1, 2',
  $$ values ('a1', 'b1'), ('a1', 'b4') $$,
  'só vínculos de produto visível'
);
select results_eq(
  'select right(combo_id::text, 2), right(product_id::text, 2) from public.combo_items order by 1, 2',
  $$ values ('a5', 'a1'), ('a5', 'a2') $$,
  'só itens de combo visível, inclusive o item de produto inativo'
);
select is_empty(
  $$ select 1 from public.products where id = '00000000-0000-4000-8000-0000000000a2' $$,
  'o produto do item inativo continua escondido'
);
select results_eq(
  'select eyebrow from public.featured_slides',
  $$ values ('Hoje') $$,
  'slide inativo não aparece'
);
insert into seen select tbl, pg_temp.snapshot(tbl) from menu_tables;
reset role;

-- Conta comum: com papel none e sem perfil.
create temp table common_accounts (ord int, who text, sub text);
insert into common_accounts values
  (1, 'papel none', '00000000-0000-4000-8000-00000000000c'),
  (2, 'sem perfil', '00000000-0000-4000-8000-00000000000d');
grant select on common_accounts to authenticated;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
select is(pg_temp.affected('update public.products set price_cents = 1'), 0::bigint, 'papel none não muda preço');
select is(pg_temp.snapshot(tbl), (select data from seen where seen.tbl = m.tbl), 'papel none vê o mesmo que o visitante em ' || tbl)
  from menu_tables as m order by ord;
select throws_ok(new_row, '42501', null, 'papel none não insere em ' || tbl) from menu_tables order by ord;
select is(pg_temp.affected(format('update public.%I set created_at = ''2000-01-01''', tbl)), 0::bigint, 'papel none não altera ' || tbl)
  from menu_tables order by ord;
select is(pg_temp.affected(format('delete from public.%I', tbl)), 0::bigint, 'papel none não apaga de ' || tbl)
  from menu_tables order by ord;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000d","role":"authenticated"}', true);
select is(pg_temp.affected('update public.products set price_cents = 1'), 0::bigint, 'conta sem perfil não muda preço');
select is(pg_temp.snapshot(tbl), (select data from seen where seen.tbl = m.tbl), 'sem perfil vê o mesmo que o visitante em ' || tbl)
  from menu_tables as m order by ord;
select throws_ok(new_row, '42501', null, 'sem perfil não insere em ' || tbl) from menu_tables order by ord;
select is(pg_temp.affected(format('update public.%I set created_at = ''2000-01-01''', tbl)), 0::bigint, 'sem perfil não altera ' || tbl)
  from menu_tables order by ord;
select is(pg_temp.affected(format('delete from public.%I', tbl)), 0::bigint, 'sem perfil não apaga de ' || tbl)
  from menu_tables order by ord;
reset role;

select results_eq(
  'select distinct price_cents from public.products order by 1',
  $$ values (1000), (2000) $$,
  'os preços continuam os mesmos'
);
select is(
  jsonb_array_length(pg_temp.snapshot(tbl)), total,
  'nenhuma linha saiu de ' || tbl
) from menu_tables join totals using (tbl) order by ord;
select is_empty(
  format('select 1 from public.%I where created_at = ''2000-01-01''', tbl),
  'nenhuma linha mudou em ' || tbl
) from menu_tables order by ord;

-- Servidor: não tem nada no cardápio.
set local role service_role;
select throws_ok(format('select * from public.%I', tbl), '42501', null, 'service_role não lê ' || tbl)
  from menu_tables order by ord;
select throws_ok(new_row, '42501', null, 'service_role não insere em ' || tbl) from menu_tables order by ord;
select throws_ok(format('update public.%I set created_at = now()', tbl), '42501', null, 'service_role não altera ' || tbl)
  from menu_tables order by ord;
select throws_ok(format('delete from public.%I', tbl), '42501', null, 'service_role não apaga de ' || tbl)
  from menu_tables order by ord;
reset role;

-- Administrador.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
select is(jsonb_array_length(pg_temp.snapshot(tbl)), total, 'admin lê tudo em ' || tbl)
  from menu_tables join totals using (tbl) order by ord;
select lives_ok(new_row, 'admin insere em ' || tbl) from menu_tables order by ord;
select is(
  pg_temp.affected(format('update public.%I set created_at = ''2000-01-01'' where %s', tbl, new_key)), 1::bigint,
  'admin altera ' || tbl
) from menu_tables order by ord;
select is(pg_temp.affected(format('delete from public.%I where %s', tbl, new_key)), 1::bigint, 'admin apaga de ' || tbl)
  from menu_tables order by ord desc;
reset role;

-- Tirado o papel, a mesma sessão perde na hora.
update public.profiles set role = 'none' where id = '00000000-0000-4000-8000-00000000000a';
set local role authenticated;
select is(pg_temp.snapshot(tbl), (select data from seen where seen.tbl = m.tbl), 'ex-admin vê só o público em ' || tbl)
  from menu_tables as m order by ord;
select throws_ok(new_row, '42501', null, 'ex-admin não insere em ' || tbl) from menu_tables order by ord;
select is(pg_temp.affected(format('update public.%I set created_at = now()', tbl)), 0::bigint, 'ex-admin não altera ' || tbl)
  from menu_tables order by ord;
select is(pg_temp.affected(format('delete from public.%I', tbl)), 0::bigint, 'ex-admin não apaga de ' || tbl)
  from menu_tables order by ord;
reset role;

-- Limites. Uma linha por tabela, mexendo numa coisa de cada vez.
create temp table targets (tbl text, key text);
insert into targets values
  ('categories', $$ id = '00000000-0000-4000-8000-0000000000c1' $$),
  ('products', $$ id = '00000000-0000-4000-8000-0000000000a1' $$),
  ('product_option_groups', $$ id = '00000000-0000-4000-8000-0000000000b1' $$),
  ('product_options', $$ id = '00000000-0000-4000-8000-0000000000d1' $$),
  ('combo_items', $$ combo_id = '00000000-0000-4000-8000-0000000000a5' and product_id = '00000000-0000-4000-8000-0000000000a1' $$),
  ('featured_slides', $$ id = '00000000-0000-4000-8000-0000000000e1' $$);
create function pg_temp.change(target text, assignment text) returns text language sql as $$
  select format('update public.%I set %s where %s', tbl, assignment, key) from targets where tbl = target;
$$;

-- Foto: as três colunas ou nenhuma.
create temp table photo_tables (tbl text);
insert into photo_tables values ('products'), ('product_options'), ('featured_slides');
select lives_ok(
  pg_temp.change(tbl, 'image_path = null, image_width = null, image_height = null'), tbl || ': sem foto'
) from photo_tables;
select pg_temp.refuses(
  pg_temp.change(tbl, format('image_path = %s, image_width = %s, image_height = %s', p, w, h)),
  tbl, tbl || '_image_check', format('%s: foto incompleta (%s, %s, %s)', tbl, p, w, h)
) from photo_tables,
  (values ('''f.webp''', 'null', 'null'), ('null', '1', 'null'), ('null', 'null', '1'),
          ('''f.webp''', '1', 'null'), ('''f.webp''', 'null', '1'), ('null', '1', '1')) as v (p, w, h);
select lives_ok(
  pg_temp.change(tbl, 'image_path = ''f.webp'', image_width = 1, image_height = 1'), tbl || ': foto completa de 1 x 1'
) from photo_tables;
select pg_temp.refuses(
  pg_temp.change(tbl, col || ' = ' || bad), tbl, format('%s_%s_check', tbl, col), format('%s: %s = %s', tbl, col, bad)
) from photo_tables, unnest(array['image_width', 'image_height']) as col, unnest(array['0', '-1']) as bad;

-- Texto: obrigatório ou opcional, nunca em branco.
create temp table texts (tbl text, col text, required boolean);
insert into texts values
  ('categories', 'name', true), ('categories', 'description', true),
  ('products', 'name', true), ('products', 'description', true), ('products', 'badge', false), ('products', 'image_path', false),
  ('product_option_groups', 'name', true),
  ('product_options', 'name', true), ('product_options', 'image_path', false),
  ('featured_slides', 'eyebrow', true), ('featured_slides', 'description', true), ('featured_slides', 'primary_label', true),
  ('featured_slides', 'secondary_label', false), ('featured_slides', 'image_path', false);
select pg_temp.refuses(
  pg_temp.change(tbl, format('%I = %L', col, blank)), tbl, format('%s_%s_check', tbl, col),
  format('%s.%s recusa texto em branco %s', tbl, col, to_jsonb(blank))
) from texts, unnest(array['', '   ', E'\t', E'\n']) as blank;
select lives_ok(pg_temp.change(tbl, format('%I = %L', col, ' x ')), format('%s.%s aceita texto', tbl, col)) from texts;
select throws_ok(pg_temp.change(tbl, col || ' = null'), '23502', null, format('%s.%s é obrigatório', tbl, col))
  from texts where required;
select lives_ok(pg_temp.change(tbl, col || ' = null'), format('%s.%s é opcional', tbl, col))
  from texts where not required and col <> 'image_path';

-- Endereço (slug).
create temp table slug_tables (tbl text);
insert into slug_tables values ('categories'), ('products');
select lives_ok(pg_temp.change(tbl, format('slug = %L', good)), format('%s: slug %s', tbl, good))
  from slug_tables, unnest(array['a', '7', 'x-tudo-2']) as good;
select pg_temp.refuses(
  pg_temp.change(tbl, format('slug = %L', bad)), tbl, tbl || '_slug_check', format('%s: slug recusado %s', tbl, to_jsonb(bad))
) from slug_tables, unnest(array['', ' ', 'A', 'a b', 'a_b', 'a/b', 'ação', '-a', 'a-', 'a--b', E'a\n', E'a\nb']) as bad;
select throws_ok(pg_temp.change('categories', 'slug = ''oculta'''), '23505', null, 'slug de categoria não repete');
select throws_ok(pg_temp.change('products', 'slug = ''inativo'''), '23505', null, 'slug de produto não repete');

-- Preço e promoção.
select lives_ok(pg_temp.change('products', 'price_cents = 1'), 'preço de 1 centavo');
select pg_temp.refuses(pg_temp.change('products', 'price_cents = ' || bad), 'products', 'products_price_cents_check', 'preço ' || bad)
  from unnest(array['0', '-1']) as bad;
select lives_ok(pg_temp.change('products', 'price_cents = 1000, promo_price_cents = 1'), 'promoção de 1 centavo');
select lives_ok(pg_temp.change('products', 'promo_price_cents = 999'), 'promoção um centavo abaixo do preço');
select pg_temp.refuses(pg_temp.change('products', 'promo_price_cents = 1000'), 'products', 'products_promo_below_price_check', 'promoção igual ao preço');
select pg_temp.refuses(pg_temp.change('products', 'promo_price_cents = 1001'), 'products', 'products_promo_below_price_check', 'promoção acima do preço');
select pg_temp.refuses(pg_temp.change('products', 'promo_price_cents = ' || bad), 'products', 'products_promo_price_cents_check', 'promoção ' || bad)
  from unnest(array['0', '-1']) as bad;
select lives_ok(pg_temp.change('products', 'promo_starts_at = ''2027-01-01'''), 'promoção só com início');
select lives_ok(pg_temp.change('products', 'promo_starts_at = null, promo_ends_at = ''2027-01-01'''), 'promoção só com fim');
select lives_ok(
  pg_temp.change('products', 'promo_starts_at = ''2027-01-01 00:00:00'', promo_ends_at = ''2027-01-01 00:00:00.000001'''),
  'fim logo depois do início'
);
select pg_temp.refuses(
  pg_temp.change('products', format('promo_starts_at = ''2027-01-02'', promo_ends_at = %L', ends)),
  'products', 'products_promo_period_check', 'fim em ' || ends || ' com início em 2027-01-02'
) from unnest(array['2027-01-02', '2027-01-01']) as ends;
select lives_ok(
  pg_temp.change('products', 'promo_price_cents = null, promo_starts_at = null, promo_ends_at = null'), 'sem promoção'
);
select pg_temp.refuses(
  pg_temp.change('products', col || ' = ''2027-01-01'''), 'products', 'products_promo_dates_check', col || ' sem promoção'
) from unnest(array['promo_starts_at', 'promo_ends_at']) as col;

-- Etiqueta: até 24 letras (e não bytes).
select lives_ok(pg_temp.change('products', format('badge = %L', repeat('é', 24))), 'etiqueta de 24 letras');
select pg_temp.refuses(pg_temp.change('products', format('badge = %L', repeat('é', 25))), 'products', 'products_badge_check', 'etiqueta de 25 letras');

select lives_ok(pg_temp.change('products', 'scene = ''couve'''), 'produto com cena própria');
select lives_ok(pg_temp.change('products', 'scene = null'), 'produto sem cena');

-- Grupos.
select lives_ok(pg_temp.change('product_option_groups', format('kind = %L, min_select = %s, max_select = %s', k, lo, hi)), format('grupo %s de %s a %s', k, lo, hi))
  from (values ('extra', 0, 1), ('extra', 2, 2), ('removal', 0, 5), ('size', 1, 1)) as v (k, lo, hi);
select pg_temp.refuses(
  pg_temp.change('product_option_groups', format('kind = %L, min_select = %s, max_select = %s', k, lo, hi)),
  'product_option_groups', 'product_option_groups_' || rule, format('grupo %s de %s a %s recusado', k, lo, hi)
) from (values
  ('extra', 3, 2, 'select_range_check'),
  ('extra', -1, 1, 'min_select_check'),
  ('extra', 0, 0, 'max_select_check'),
  ('size', 0, 1, 'size_check'),
  ('size', 1, 2, 'size_check'),
  ('size', 2, 2, 'size_check')
) as v (k, lo, hi, rule);
select throws_ok(
  $$ insert into public.product_option_groups (name, kind, max_select) values ('x', 'extra', 1) $$,
  '23502', null, 'min_select não tem padrão'
);
select throws_ok(
  $$ insert into public.product_option_groups (name, kind, min_select) values ('x', 'extra', 0) $$,
  '23502', null, 'max_select não tem padrão'
);

-- Opções e combo.
select lives_ok(pg_temp.change('product_options', 'price_cents = 0'), 'opção sem acréscimo');
select pg_temp.refuses(pg_temp.change('product_options', 'price_cents = -1'), 'product_options', 'product_options_price_cents_check', 'opção com preço negativo');
create temp table quantities (tbl text, col text);
insert into quantities values ('product_options', 'max_quantity'), ('combo_items', 'quantity');
select lives_ok(pg_temp.change(tbl, col || ' = ' || good), format('%s.%s = %s', tbl, col, good))
  from quantities, unnest(array['1', '20']) as good;
select pg_temp.refuses(
  pg_temp.change(tbl, col || ' = ' || bad), tbl, format('%s_%s_check', tbl, col), format('%s.%s = %s', tbl, col, bad)
) from quantities, unnest(array['0', '21', '-1']) as bad;
select pg_temp.refuses(
  $$ insert into public.combo_items (combo_id, product_id, quantity)
     values ('00000000-0000-4000-8000-0000000000a5', '00000000-0000-4000-8000-0000000000a5', 1) $$,
  'combo_items', 'combo_items_distinct_check', 'combo não contém ele mesmo'
);
select throws_ok(
  $$ insert into public.combo_items (combo_id, product_id, quantity)
     values ('00000000-0000-4000-8000-0000000000a5', '00000000-0000-4000-8000-0000000000a1', 1) $$,
  '23505', null, 'item de combo não repete'
);
select throws_ok(
  $$ insert into public.product_option_group_links (product_id, group_id)
     values ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000b1') $$,
  '23505', null, 'vínculo não repete'
);

-- Título: 1 ou 2 linhas, numa dimensão.
select lives_ok(pg_temp.change('featured_slides', format('title = %L', good)), 'título aceito ' || good)
  from unnest(array['{Um}', '{Um,Dois}']) as good;
select pg_temp.refuses(
  pg_temp.change('featured_slides', format('title = %L', bad)), 'featured_slides', 'featured_slides_title_check',
  'título recusado ' || to_jsonb(bad)::text
) from unnest(array[
  '{Um,Dois,Três}', '{}', '{NULL}', '{Um,NULL}', '{""}', '{" "}', E'{Um,"\t"}', E'{"\n",Dois}',
  '{{Um,Dois}}', '{{Um},{Dois}}', E'{"Um\nDois\nTrês"}', E'{"Um\rDois"}'
]) as bad;
select throws_ok(pg_temp.change('featured_slides', 'title = null'), '23502', null, 'título é obrigatório');

-- Ingredientes e migalhas.
create temp table picture_columns (col text);
insert into picture_columns values ('ingredients'), ('particles');
select lives_ok(pg_temp.change('featured_slides', format('%I = %L', col, good)), format('%s aceita %s', col, good))
  from picture_columns, unnest(array[
    '[]',
    '[{"path":"a.webp","width":1,"height":1}]',
    '[{"path":"a.webp","width":2147483647,"height":2147483647}]',
    '[{"path":"a.webp","width":800,"height":600,"scale":0.01,"rotation":-30.5}]',
    '[{"path":"a.webp","width":1,"height":1,"scale":2,"rotation":0},{"path":"b.webp","width":2,"height":2}]'
  ]) as good;
select pg_temp.refuses(
  pg_temp.change('featured_slides', format('%I = %L', col, bad)), 'featured_slides', format('featured_slides_%s_check', col),
  format('%s recusa %s', col, bad)
) from picture_columns, unnest(array[
  '{}', '{"path":"a","width":1,"height":1}', '"a"', '1', 'true', 'null',
  '[1]', '["a"]', '[null]', '[[]]', '[{}]',
  '[{"width":1,"height":1}]',
  '[{"path":"a","height":1}]',
  '[{"path":"a","width":1}]',
  '[{"path":"","width":1,"height":1}]',
  '[{"path":" \t","width":1,"height":1}]',
  '[{"path":1,"width":1,"height":1}]',
  '[{"path":null,"width":1,"height":1}]',
  '[{"path":"a","width":0,"height":1}]',
  '[{"path":"a","width":-1,"height":1}]',
  '[{"path":"a","width":1.5,"height":1}]',
  '[{"path":"a","width":"10","height":1}]',
  '[{"path":"a","width":"dez","height":1}]',
  '[{"path":"a","width":null,"height":1}]',
  '[{"path":"a","width":2147483648,"height":1}]',
  '[{"path":"a","width":1,"height":2147483648}]',
  '[{"path":"a","width":1,"height":0}]',
  '[{"path":"a","width":1,"height":1.5}]',
  '[{"path":"a","width":1,"height":"10"}]',
  '[{"path":"a","width":1,"height":true}]',
  '[{"path":"a","width":1,"height":1,"scale":0}]',
  '[{"path":"a","width":1,"height":1,"scale":-1}]',
  '[{"path":"a","width":1,"height":1,"scale":"1"}]',
  '[{"path":"a","width":1,"height":1,"scale":null}]',
  '[{"path":"a","width":1,"height":1,"rotation":"1"}]',
  '[{"path":"a","width":1,"height":1,"rotation":null}]',
  '[{"path":"a","width":1,"height":1,"rotacao":10}]',
  '[{"path":"a","width":1,"height":1},{"path":"b","width":1}]'
]) as bad;
select throws_ok(pg_temp.change('featured_slides', col || ' = null'), '23502', null, col || ' não aceita vazio')
  from picture_columns;

-- Padrões.
insert into public.categories (slug, name, description, scene) values ('padrao', 'x', 'x', 'brasa');
insert into public.products (category_id, slug, name, description, price_cents)
  select id, 'padrao', 'x', 'x', 1 from public.categories where slug = 'padrao';
insert into public.product_options (group_id, name, price_cents) values ('00000000-0000-4000-8000-0000000000b5', 'Padrão', 0);
insert into public.featured_slides (scene, eyebrow, title, description, primary_label) values ('brasa', 'Padrão', array['x'], 'x', 'x');
select ok(
  (select id is not null and created_at = now() and sort_order = 0 and is_active from public.categories where slug = 'padrao'),
  'categoria nasce ativa, na ordem zero'
);
select ok(
  (select is_active and is_available and not is_featured and not is_best_seller and kind = 'simple' and scene is null
     and sort_order = 0 and created_at = now() from public.products where slug = 'padrao'),
  'produto nasce ativo, disponível, simples e sem destaque'
);
select ok(
  (select max_quantity = 1 and is_available and sort_order = 0 from public.product_options where name = 'Padrão'),
  'opção nasce disponível, uma vez só'
);
select ok(
  (select is_active and ingredients = '[]' and particles = '[]' and sort_order = 0
     from public.featured_slides where eyebrow = 'Padrão'),
  'slide nasce ativo, sem ingredientes nem migalhas'
);

-- Chaves estrangeiras: o que impede, o que leva junto e o que esvazia.
select throws_ok(
  $$ delete from public.categories where id = '00000000-0000-4000-8000-0000000000c1' $$,
  '23503', 'update or delete on table "categories" violates foreign key constraint "products_category_id_fkey" on table "products"',
  'categoria com produto não é apagada'
);
select throws_ok(
  $$ delete from public.product_option_groups where id = '00000000-0000-4000-8000-0000000000b1' $$,
  '23503', 'update or delete on table "product_option_groups" violates foreign key constraint "product_option_group_links_group_id_fkey" on table "product_option_group_links"',
  'grupo vinculado não é apagado'
);
select throws_ok(
  $$ delete from public.products where id = '00000000-0000-4000-8000-0000000000a2' $$,
  '23503', 'update or delete on table "products" violates foreign key constraint "combo_items_product_id_fkey" on table "combo_items"',
  'produto que está num combo não é apagado'
);
delete from public.product_option_groups where id = '00000000-0000-4000-8000-0000000000b5';
select is_empty(
  $$ select 1 from public.product_options where group_id = '00000000-0000-4000-8000-0000000000b5' $$,
  'apagar o grupo apaga as opções'
);
update public.featured_slides
  set product_id = '00000000-0000-4000-8000-0000000000a3', category_id = '00000000-0000-4000-8000-0000000000c2'
  where id = '00000000-0000-4000-8000-0000000000e1';
delete from public.products where id = '00000000-0000-4000-8000-0000000000a7';
select is_empty(
  $$ select 1 from public.combo_items where combo_id = '00000000-0000-4000-8000-0000000000a7' $$,
  'apagar o combo apaga os itens dele'
);
delete from public.products where id = '00000000-0000-4000-8000-0000000000a3';
select is_empty(
  $$ select 1 from public.product_option_group_links where product_id = '00000000-0000-4000-8000-0000000000a3' $$,
  'apagar o produto apaga os vínculos'
);
select ok(
  (select product_id is null and category_id is not null from public.featured_slides where id = '00000000-0000-4000-8000-0000000000e1'),
  'apagar o produto esvazia o destino do slide'
);
delete from public.categories where id = '00000000-0000-4000-8000-0000000000c2';
select ok(
  (select category_id is null from public.featured_slides where id = '00000000-0000-4000-8000-0000000000e1'),
  'apagar a categoria esvazia o destino do slide'
);

select * from finish();
rollback;
