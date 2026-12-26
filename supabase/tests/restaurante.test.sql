-- Restaurante: aceite do card, linha única, permissões por coluna e limites de cada campo.
begin;

select plan(362);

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
select enum_has_labels('public', 'operation_mode', array['schedule', 'open', 'closed'], 'modos iguais aos do código');
select enum_has_labels('public', 'payment_method', array['pix', 'cash', 'card'], 'pagamentos iguais aos do código');

-- Tipo de cada coluna; `?` marca as que aceitam vazio, como no plano.
select results_eq(
  $$ select relname::text collate "default",
       string_agg(attname || ' ' || format_type(atttypid, atttypmod) || case when attnotnull then '' else '?' end, ', ' order by attnum) collate "default"
     from pg_class join pg_attribute on attrelid = pg_class.oid and attnum > 0 and not attisdropped
     where relnamespace = 'public'::regnamespace
       and relname in ('restaurant_settings', 'business_hours', 'delivery_zones')
     group by 1 order by 1 $$,
  $$ values
    ('business_hours', 'id uuid, weekday integer, opens_at time without time zone, closes_at time without time zone, '
      'created_at timestamp with time zone'),
    ('delivery_zones', 'id uuid, name text, neighborhoods text[], cep_ranges jsonb, fee_cents integer?, '
      'min_order_cents integer?, eta_minutes integer?, sort_order integer, is_active boolean, '
      'created_at timestamp with time zone'),
    ('restaurant_settings', 'id boolean, is_demo boolean, phone text?, whatsapp text?, address text?, pickup_minutes integer?, '
      'time_zone text, operation_mode operation_mode, city_cep_ranges jsonb, default_fee_cents integer, '
      'default_min_order_cents integer, accepts_pickup boolean, payments payment_method[], pix_key text?, pix_name text?, '
      'pix_city text?, scheduling_enabled boolean, scheduling_max_days integer, created_at timestamp with time zone, '
      'name text?, description text?, logo_path text?, logo_width integer?, logo_height integer?, pix_key_type pix_key_type?') $$,
  'colunas, tipos e obrigatoriedade como no plano'
);
select results_eq(
  $$ select conrelid::regclass::text collate "default", pg_get_constraintdef(oid) collate "default" from pg_constraint
     where contype in ('p', 'u')
       and conrelid in ('public.restaurant_settings'::regclass, 'public.business_hours'::regclass, 'public.delivery_zones'::regclass)
     order by 1, 2 $$,
  $$ values ('business_hours', 'PRIMARY KEY (id)'), ('business_hours', 'UNIQUE (weekday, opens_at)'),
            ('delivery_zones', 'PRIMARY KEY (id)'), ('restaurant_settings', 'PRIMARY KEY (id)') $$,
  'chaves primárias e unicidade'
);

-- Logo depois da migration, antes de qualquer dado de teste.
select is((select count(*) from public.restaurant_settings), 1::bigint, 'existe uma linha de configurações');
-- A carga da demonstração (seed.sql) traz os dela: aí não há o que provar.
select is(
  (select count(*) from public.business_hours, public.restaurant_settings where not is_demo),
  0::bigint, 'nenhum horário vem cadastrado'
);
select is(
  (select count(*) from public.delivery_zones, public.restaurant_settings where not is_demo),
  0::bigint, 'nenhuma região vem cadastrada'
);

-- Começo próprio, com ou sem a carga; o rollback devolve tudo. Sem ela, a linha conferida
-- abaixo é a que a migration criou.
delete from public.business_hours;
delete from public.delivery_zones;
delete from public.restaurant_settings where is_demo;
insert into public.restaurant_settings default values on conflict do nothing;

select is(
  (select to_jsonb(s) - 'created_at' from public.restaurant_settings as s),
  '{"id": true, "is_demo": false, "phone": null, "whatsapp": null, "address": null, "pickup_minutes": null,
    "time_zone": "America/Sao_Paulo", "operation_mode": "closed", "city_cep_ranges": [],
    "default_fee_cents": 0, "default_min_order_cents": 0, "accepts_pickup": true, "payments": ["cash", "card"],
    "pix_key": null, "pix_name": null, "pix_city": null, "scheduling_enabled": false, "scheduling_max_days": 2,
    "name": null, "description": null, "logo_path": null, "logo_width": null, "logo_height": null, "pix_key_type": null}'::jsonb,
  'cada configuração nasce com o padrão do plano'
);
select col_default_is('public', 'restaurant_settings', 'created_at', 'now()', 'a linha nasce com a data de criação');

-- A loja nasce fechada. O que roda abaixo é a própria migration, como ficou registrada no banco.
create function pg_temp.mode_after_migration(changes text) returns text language plpgsql as $$
declare stmt text; result text;
begin
  execute 'update public.restaurant_settings set ' || changes;
  for stmt in
    select unnest(statements) from supabase_migrations.schema_migrations where version = '20261226120000'
  loop
    execute stmt;
  end loop;
  select operation_mode into strict result from public.restaurant_settings;
  update public.restaurant_settings
    set is_demo = false, name = null, phone = null, operation_mode = default;
  return result;
end $$;

select is(pg_temp.mode_after_migration($$ operation_mode = 'schedule' $$), 'closed',
  'loja sem cadastro passa a fechada');
select is(pg_temp.mode_after_migration($$ operation_mode = 'schedule', name = 'Cantina', phone = '1133334444' $$), 'schedule',
  'restaurante cadastrado não é fechado');
select is(pg_temp.mode_after_migration($$ operation_mode = 'schedule', name = 'Cantina' $$), 'schedule',
  'restaurante só com nome não é fechado');
select is(pg_temp.mode_after_migration($$ operation_mode = 'schedule', phone = '1133334444' $$), 'schedule',
  'restaurante só com telefone não é fechado');
select is(pg_temp.mode_after_migration($$ operation_mode = 'open', name = 'Cantina', phone = '1133334444' $$), 'open',
  'restaurante aberto pelo botão continua aberto');
select is(pg_temp.mode_after_migration($$ operation_mode = 'schedule', is_demo = true $$), 'schedule',
  'a demonstração segue os horários');

-- Linha única.
select throws_ok('insert into public.restaurant_settings default values', '23505', null, 'segunda linha é recusada');
select pg_temp.refuses(
  'insert into public.restaurant_settings (id) values (false)',
  'restaurant_settings', 'restaurant_settings_id_check', 'segunda linha com id falso é recusada'
);
select throws_ok('insert into public.restaurant_settings (id) values (null)', '23502', null, 'segunda linha sem id é recusada');

-- Privilégios exatos, de tabela e de coluna.
create temp table restaurant_tables (ord int, tbl text);
insert into restaurant_tables values (1, 'restaurant_settings'), (2, 'business_hours'), (3, 'delivery_zones');

select set_eq(
  $$ select relname::text, grantee::regrole::text, privilege_type from pg_class, aclexplode(relacl)
     where pg_class.oid in (select format('public.%I', tbl)::regclass from restaurant_tables) and grantee <> relowner $$,
  $$ values ('restaurant_settings', 'authenticated', 'SELECT'), ('restaurant_settings', 'authenticated', 'UPDATE')
     union all
     select tbl, 'anon', 'SELECT' from restaurant_tables where tbl <> 'restaurant_settings'
     union all
     select tbl, 'authenticated', x from restaurant_tables, unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE']) as x
       where tbl <> 'restaurant_settings' $$,
  'privilégios de tabela previstos'
);

-- O que o visitante lê, coluna a coluna. Coluna nova precisa entrar aqui de propósito.
create temp table public_columns (name text);
insert into public_columns
  select 'restaurant_settings.' || col from unnest(array[
    'id', 'is_demo', 'phone', 'whatsapp', 'address', 'pickup_minutes', 'time_zone', 'operation_mode', 'city_cep_ranges',
    'default_fee_cents', 'default_min_order_cents', 'accepts_pickup', 'payments', 'scheduling_enabled',
    'scheduling_max_days', 'created_at', 'name', 'description', 'logo_path', 'logo_width', 'logo_height']) as col
  union all
  select 'business_hours.' || col from unnest(array['id', 'weekday', 'opens_at', 'closes_at', 'created_at']) as col
  union all
  select 'delivery_zones.' || col from unnest(array[
    'id', 'name', 'neighborhoods', 'cep_ranges', 'fee_cents', 'min_order_cents', 'eta_minutes', 'sort_order',
    'is_active', 'created_at']) as col;

create temp view restaurant_columns as
  select tbl, attname::text as col, tbl || '.' || attname as name, attrelid, attnum
  from restaurant_tables join pg_attribute on attrelid = format('public.%I', tbl)::regclass
  where attnum > 0 and not attisdropped;
create temp view anon_reads as
  select name from restaurant_columns where has_column_privilege('anon', attrelid, attnum, 'select');

select set_eq('select name from anon_reads', 'select name from public_columns', 'anon lê exatamente as colunas públicas');
select set_eq(
  $$ select c.name, acl.grantee::regrole::text, acl.privilege_type
     from restaurant_columns as c join pg_attribute as a using (attrelid, attnum), aclexplode(a.attacl) as acl $$,
  $$ select name, 'anon'::text as r, 'SELECT'::text as p from public_columns where name like 'restaurant_settings.%' $$,
  'só há privilégio de coluna para a leitura do visitante nas configurações'
);
select is_empty(
  $$ select name from restaurant_columns where has_column_privilege('anon', attrelid, attnum, 'insert, update, references') $$,
  'anon não escreve nem referencia coluna nenhuma'
);
select is_empty(
  $$ select name from restaurant_columns
     where has_column_privilege('service_role', attrelid, attnum, 'select, insert, update, references') $$,
  'service_role não tem nada em coluna nenhuma'
);

-- A guarda acusa: coluna nova liberada e coluna do Pix liberada. O resultado vai para uma
-- variável do psql, que sobrevive ao rollback (o contador do pgTAP não sobreviveria).
savepoint probe;
alter table public.restaurant_settings add column probe integer;
grant select (probe) on public.restaurant_settings to anon;
select coalesce(string_agg(name, ', '), '') as leaked from anon_reads where name not in (select name from public_columns) \gset
rollback to savepoint probe;
select is(:'leaked'::text, 'restaurant_settings.probe', 'a guarda acusa coluna nova liberada');

savepoint probe;
grant select (pix_key) on public.restaurant_settings to anon;
select coalesce(string_agg(name, ', '), '') as leaked from anon_reads where name not in (select name from public_columns) \gset
rollback to savepoint probe;
select is(:'leaked'::text, 'restaurant_settings.pix_key', 'a guarda acusa pix_key liberada');
select set_eq('select name from anon_reads', 'select name from public_columns', 'e a prova foi desfeita');

-- Dados de teste. Ids: f = horário, 9 = região.
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'admin@example.com'),
  ('00000000-0000-4000-8000-00000000000c', 'comum@example.com'),
  ('00000000-0000-4000-8000-00000000000d', 'sem-perfil@example.com');
insert into public.profiles (id, role) values
  ('00000000-0000-4000-8000-00000000000a', 'admin'),
  ('00000000-0000-4000-8000-00000000000c', 'none');
update public.restaurant_settings set pix_key = 'chave-de-teste', pix_name = 'Loja Teste', pix_city = 'Cidade';
insert into public.business_hours (id, weekday, opens_at, closes_at) values
  ('00000000-0000-4000-8000-0000000000f1', 2, '18:00', '23:00');
insert into public.delivery_zones (id, name, is_active) values
  ('00000000-0000-4000-8000-000000000091', 'Ativa', true),
  ('00000000-0000-4000-8000-000000000092', 'Inativa', false);

-- Uma linha nova válida em cada tabela que aceita criar.
create temp table new_rows (ord int, tbl text, new_row text, new_key text);
insert into new_rows values
  (2, 'business_hours',
   $$ insert into public.business_hours (id, weekday, opens_at, closes_at) values ('00000000-0000-4000-8000-0000000000f9', 5, '11:00', '14:00') $$,
   $$ id = '00000000-0000-4000-8000-0000000000f9' $$),
  (3, 'delivery_zones',
   $$ insert into public.delivery_zones (id, name, neighborhoods, cep_ranges) values ('00000000-0000-4000-8000-000000000099', 'Nova', '{Centro}', '[{"from":"01000000","to":"01999999"}]') $$,
   $$ id = '00000000-0000-4000-8000-000000000099' $$);
create temp table before as select tbl, pg_temp.snapshot(tbl) as data from restaurant_tables;
create temp table seen (tbl text, data jsonb);
grant select on restaurant_tables, new_rows, public_columns, before to anon, authenticated, service_role;
grant select, insert on seen to anon, authenticated;

-- Visitante.
set local role anon;
select results_eq(
  'select time_zone, payments::text, default_fee_cents from public.restaurant_settings',
  $$ values ('America/Sao_Paulo', '{cash,card}', 0) $$,
  'visitante lê as configurações'
);
select lives_ok(
  (select format('select %s from public.restaurant_settings', string_agg(split_part(name, '.', 2), ', '))
   from public_columns where name like 'restaurant_settings.%'),
  'visitante lê todas as colunas públicas de uma vez'
);
select throws_ok(format('select %I from public.restaurant_settings', col), '42501', null, 'visitante não lê ' || col)
  from unnest(array['pix_key', 'pix_name', 'pix_city', 'pix_key_type']) as col;
select throws_ok('select * from public.restaurant_settings', '42501', null, 'visitante não lê tudo com *');
select throws_ok('select s from public.restaurant_settings as s', '42501', null, 'visitante não lê a linha inteira');
select throws_ok(
  $$ select id from public.restaurant_settings where pix_key like '%' $$, '42501', null, 'visitante não filtra pela chave Pix'
);
select throws_ok('select id from public.restaurant_settings order by pix_key', '42501', null, 'visitante não ordena pela chave Pix');
select throws_ok('select count(pix_key) from public.restaurant_settings', '42501', null, 'visitante não conta a chave Pix');
select results_eq('select weekday from public.business_hours', $$ values (2) $$, 'visitante lê os horários');
select results_eq('select name from public.delivery_zones', $$ values ('Ativa') $$, 'visitante não vê região inativa');
select throws_ok('insert into public.restaurant_settings default values', '42501', null, 'anon não insere em restaurant_settings');
select throws_ok(new_row, '42501', null, 'anon não insere em ' || tbl) from new_rows order by ord;
select throws_ok(format('update public.%I set created_at = now()', tbl), '42501', null, 'anon não altera ' || tbl)
  from restaurant_tables order by ord;
select throws_ok(format('delete from public.%I', tbl), '42501', null, 'anon não apaga de ' || tbl)
  from restaurant_tables order by ord;
insert into seen select tbl, pg_temp.snapshot(tbl) from restaurant_tables where tbl <> 'restaurant_settings';
reset role;

-- Conta comum: com papel none e sem perfil.
create temp table common_accounts (ord int, who text, sub text);
insert into common_accounts values
  (1, 'papel none', '00000000-0000-4000-8000-00000000000c'),
  (2, 'sem perfil', '00000000-0000-4000-8000-00000000000d');
grant select on common_accounts to authenticated;

create function pg_temp.common_account(who text, sub text) returns setof text language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', sub, 'role', 'authenticated')::text, true);
  return query select is((select count(*) from public.restaurant_settings), 0::bigint, who || ' não enxerga as configurações');
  return query select is((select count(*) from public.restaurant_settings where pix_key like '%'), 0::bigint, who || ' não acha a linha filtrando pela chave Pix');
  return query select is(pg_temp.snapshot(tbl), (select data from seen where seen.tbl = t.tbl), who || ' vê o mesmo que o visitante em ' || t.tbl)
    from restaurant_tables as t where t.tbl <> 'restaurant_settings' order by ord;
  return query select throws_ok('insert into public.restaurant_settings default values', '42501', null, who || ' não cria configurações');
  return query select throws_ok('delete from public.restaurant_settings', '42501', null, who || ' não apaga configurações');
  return query select throws_ok(n.new_row, '42501', null, who || ' não insere em ' || n.tbl) from new_rows as n order by ord;
  return query select is(pg_temp.affected(format('update public.%I set created_at = ''2000-01-01''', t.tbl)), 0::bigint, who || ' não altera ' || t.tbl)
    from restaurant_tables as t order by ord;
  return query select is(pg_temp.affected(format('delete from public.%I', n.tbl)), 0::bigint, who || ' não apaga de ' || n.tbl)
    from new_rows as n order by ord;
end $$;
grant execute on function pg_temp.common_account(text, text) to authenticated;

set local role authenticated;
select pg_temp.common_account(who, sub) from common_accounts order by ord;
reset role;

select is(pg_temp.snapshot(tbl), data, 'os dados continuam iguais em ' || tbl)
  from before join restaurant_tables using (tbl) order by ord;

-- Servidor: não tem nada aqui.
set local role service_role;
select throws_ok(format('select * from public.%I', tbl), '42501', null, 'service_role não lê ' || tbl)
  from restaurant_tables order by ord;
select throws_ok('insert into public.restaurant_settings default values', '42501', null, 'service_role não insere em restaurant_settings');
select throws_ok(new_row, '42501', null, 'service_role não insere em ' || tbl) from new_rows order by ord;
select throws_ok(format('update public.%I set created_at = now()', tbl), '42501', null, 'service_role não altera ' || tbl)
  from restaurant_tables order by ord;
select throws_ok(format('delete from public.%I', tbl), '42501', null, 'service_role não apaga de ' || tbl)
  from restaurant_tables order by ord;
reset role;

-- Administrador.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
select results_eq(
  'select pix_key, pix_name, pix_city from public.restaurant_settings',
  $$ values ('chave-de-teste', 'Loja Teste', 'Cidade') $$,
  'admin lê o Pix'
);
select is(pg_temp.snapshot(tbl), data, 'admin lê tudo em ' || tbl) from before join restaurant_tables using (tbl) order by ord;
select results_eq(
  'select name from public.delivery_zones order by id', $$ values ('Ativa'), ('Inativa') $$, 'admin vê região inativa'
);
select is(
  pg_temp.affected($$ update public.restaurant_settings set pix_key = 'outra-chave', pix_name = 'Outra', pix_city = 'Outra',
    payments = '{pix,cash}', city_cep_ranges = '[{"from":"01000000","to":"01999999"}]' $$),
  1::bigint, 'admin altera as configurações, inclusive o Pix'
);
select results_eq('select pix_key from public.restaurant_settings', $$ values ('outra-chave') $$, 'o Pix novo ficou gravado');
select throws_ok('insert into public.restaurant_settings default values', '42501', null, 'admin não cria configurações');
select throws_ok('delete from public.restaurant_settings', '42501', null, 'admin não apaga configurações');
select lives_ok(new_row, 'admin insere em ' || tbl) from new_rows order by ord;
select is(
  pg_temp.affected(format('update public.%I set created_at = ''2000-01-01'' where %s', tbl, new_key)), 1::bigint,
  'admin altera ' || tbl
) from new_rows order by ord;
select is(pg_temp.affected(format('delete from public.%I where %s', tbl, new_key)), 1::bigint, 'admin apaga de ' || tbl)
  from new_rows order by ord;
reset role;

-- Tirado o papel, a mesma sessão perde na hora.
update public.profiles set role = 'none' where id = '00000000-0000-4000-8000-00000000000a';
set local role authenticated;
select pg_temp.common_account('ex-admin', '00000000-0000-4000-8000-00000000000a');
reset role;

-- Limites. Uma linha por tabela, mexendo numa coisa de cada vez.
create temp table targets (tbl text, key text);
insert into targets values
  ('restaurant_settings', 'id'),
  ('business_hours', $$ id = '00000000-0000-4000-8000-0000000000f1' $$),
  ('delivery_zones', $$ id = '00000000-0000-4000-8000-000000000091' $$);
create function pg_temp.change(target text, assignment text) returns text language sql as $$
  select format('update public.%I set %s where %s', tbl, assignment, key) from targets where tbl = target;
$$;
update public.restaurant_settings set payments = '{cash,card}';

-- Obrigatórias.
select throws_ok(pg_temp.change(tbl, col || ' = null'), '23502', null, format('%s.%s é obrigatório', tbl, col))
  from restaurant_columns join pg_attribute using (attrelid, attnum) where attnotnull order by tbl, attnum;

-- Texto: nunca em branco.
create temp table texts (tbl text, col text, required boolean);
insert into texts values
  ('restaurant_settings', 'phone', false), ('restaurant_settings', 'whatsapp', false), ('restaurant_settings', 'address', false),
  ('restaurant_settings', 'pix_key', false), ('restaurant_settings', 'pix_name', false), ('restaurant_settings', 'pix_city', false),
  ('restaurant_settings', 'name', false), ('restaurant_settings', 'description', false),
  ('delivery_zones', 'name', true);
select pg_temp.refuses(
  pg_temp.change(tbl, format('%I = %L', col, blank)), tbl, format('%s_%s_check', tbl, col),
  format('%s.%s recusa texto em branco %s', tbl, col, to_jsonb(blank))
) from texts, unnest(array['', '   ', E'\t', E'\n']) as blank;
select lives_ok(pg_temp.change(tbl, format('%I = %L', col, ' x ')), format('%s.%s aceita texto', tbl, col)) from texts;
select lives_ok(pg_temp.change(tbl, col || ' = null'), format('%s.%s é opcional', tbl, col)) from texts where not required;

-- Números.
create temp table numbers (tbl text, col text, good text[], bad text[]);
insert into numbers values
  ('restaurant_settings', 'pickup_minutes', '{1,NULL}', '{0,-1}'),
  ('restaurant_settings', 'default_fee_cents', '{0,1}', '{-1}'),
  ('restaurant_settings', 'default_min_order_cents', '{0,1}', '{-1}'),
  ('restaurant_settings', 'scheduling_max_days', '{1,2}', '{0,-1}'),
  ('delivery_zones', 'fee_cents', '{0,1,NULL}', '{-1}'),
  ('delivery_zones', 'min_order_cents', '{0,1,NULL}', '{-1}'),
  ('delivery_zones', 'eta_minutes', '{1,NULL}', '{0,-1}');
select lives_ok(
  pg_temp.change(tbl, format('%I = %L', col, value)), format('%s.%s aceita %s', tbl, col, coalesce(value, 'vazio'))
) from numbers, unnest(good) as value;
select pg_temp.refuses(
  pg_temp.change(tbl, format('%I = %L', col, value)), tbl, format('%s_%s_check', tbl, col),
  format('%s.%s recusa %s', tbl, col, value)
) from numbers, unnest(bad) as value;

-- Fuso: só os do Brasil, escritos por inteiro.
select lives_ok(pg_temp.change('restaurant_settings', format('time_zone = %L', 'America/' || city)), 'fuso aceito America/' || city)
  from unnest(array[
    'Araguaina', 'Bahia', 'Belem', 'Boa_Vista', 'Campo_Grande', 'Cuiaba', 'Eirunepe', 'Fortaleza', 'Maceio', 'Manaus',
    'Noronha', 'Porto_Velho', 'Recife', 'Rio_Branco', 'Santarem', 'Sao_Paulo'
  ]) as city;
select pg_temp.refuses(
  pg_temp.change('restaurant_settings', format('time_zone = %L', bad)),
  'restaurant_settings', 'restaurant_settings_time_zone_check', 'fuso recusado ' || to_jsonb(bad)::text
) from unnest(array[
  'BRT', 'UTC-3', 'ABC3', 'posix/America/Sao_Paulo', 'America/Nao_Existe', 'america/sao_paulo', '', 'America/Sao_Paulo ',
  'UTC', 'Europe/Lisbon', 'America/New_York'
]) as bad;

select lives_ok(pg_temp.change('restaurant_settings', format('operation_mode = %L', mode)), 'modo ' || mode)
  from unnest(array['open', 'closed', 'schedule']) as mode;

-- Horários.
select lives_ok(pg_temp.change('business_hours', 'weekday = ' || good), 'dia ' || good) from unnest(array['0', '6']) as good;
select pg_temp.refuses(
  pg_temp.change('business_hours', 'weekday = ' || bad), 'business_hours', 'business_hours_weekday_check', 'dia recusado ' || bad
) from unnest(array['-1', '7']) as bad;
select lives_ok(pg_temp.change('business_hours', format('%I = %L', col, good)), format('%s = %s', col, good))
  from unnest(array['opens_at', 'closes_at']) as col, unnest(array['00:00', '23:59']) as good;
select pg_temp.refuses(
  pg_temp.change('business_hours', format('%I = %L', col, bad)), 'business_hours', format('business_hours_%s_check', col),
  format('%s recusa %s', col, bad)
) from unnest(array['opens_at', 'closes_at']) as col,
  unnest(array['24:00', '18:00:01', '18:00:00.5', '23:59:59.9999999']) as bad;

select lives_ok(pg_temp.change('business_hours', 'weekday = 2, opens_at = ''18:00'', closes_at = ''18:00'''), 'fecha na hora de abrir: vira o dia');
select lives_ok(pg_temp.change('business_hours', 'closes_at = ''02:00'''), 'fecha antes de abrir: vira o dia');
select throws_ok(
  $$ insert into public.business_hours (weekday, opens_at, closes_at) values (2, '18:00', '22:00') $$,
  '23505', null, 'mesmo dia e abertura não repetem'
);
select lives_ok(
  $$ insert into public.business_hours (weekday, opens_at, closes_at) values (3, '18:00', '22:00') $$,
  'mesma abertura em outro dia'
);
select lives_ok(
  $$ insert into public.business_hours (weekday, opens_at, closes_at) values (2, '11:00', '14:00') $$,
  'outra abertura no mesmo dia'
);
select ok(
  (select bool_and(id is not null and created_at = now()) from public.business_hours),
  'horário nasce com id e data'
);

-- Faixas de CEP, nas duas colunas.
create temp table range_columns (tbl text, col text);
insert into range_columns values ('restaurant_settings', 'city_cep_ranges'), ('delivery_zones', 'cep_ranges');
select lives_ok(pg_temp.change(tbl, format('%I = %L', col, good)), format('%s aceita %s', col, good))
  from range_columns, unnest(array[
    '[]',
    '[{"from":"01000000","to":"01000000"}]',
    '[{"from":"01000000","to":"01999999"}]',
    '[{"from":"01000000","to":"01999999"},{"from":"08000000","to":"08499999"}]'
  ]) as good;
select pg_temp.refuses(
  pg_temp.change(tbl, format('%I = %L', col, bad)), tbl, format('%s_%s_check', tbl, col), format('%s recusa %s', col, bad)
) from range_columns, unnest(array[
  '[{"from":"01999999","to":"01000000"}]',
  '[{"from":"10000000","to":"09999999"}]',
  '[{"from":"0100000","to":"01999999"}]',
  '[{"from":"01000000","to":"019999999"}]',
  '[{"from":"01000-000","to":"01999999"}]',
  '[{"from":1000000,"to":"01999999"}]',
  '[{"from":10000000,"to":"19999999"}]',
  '[{"from":"01000000","to":19999999}]',
  '[{"from":"0100000a","to":"01999999"}]',
  '[{"from":null,"to":"01999999"}]',
  '[{"from":"01000000","to":null}]',
  '[{"from":"01000000","to":"01999999","name":"x"}]',
  '[{"from":"01000000"}]',
  '[{"to":"01999999"}]',
  '[{}]', '[1]', '["01000000"]', '[null]', '[[]]',
  '{"from":"01000000","to":"01999999"}', '{}', '"a"', 'null',
  '[{"from":"01000000\n","to":"01999999"}]',
  '[{"from":"01000000","to":"01999999\n"}]',
  '[{"from":"01000000","to":"01999999"},{"from":"02000000","to":"01000000"}]'
]) as bad;

-- Bairros.
select lives_ok(pg_temp.change('delivery_zones', format('neighborhoods = %L', good)), 'bairros aceitos ' || good)
  from unnest(array['{}', '{Centro}', '{Centro,"Bela Vista"}']) as good;
select pg_temp.refuses(
  pg_temp.change('delivery_zones', format('neighborhoods = %L', bad)),
  'delivery_zones', 'delivery_zones_neighborhoods_check', 'bairros recusados ' || to_jsonb(bad)::text
) from unnest(array[
  '{NULL}', '{""}', '{" "}', E'{"\t"}', '{Centro,NULL}', '{Centro,""}', '{{Centro,Liberdade}}', '{{Centro},{Liberdade}}'
]) as bad;

-- Formas de pagamento. Com o Pix recadastrado, `pix` passa.
update public.restaurant_settings set pix_key = 'k', pix_name = 'n', pix_city = 'c';
select lives_ok(pg_temp.change('restaurant_settings', format('payments = %L', good)), 'pagamentos aceitos ' || good)
  from unnest(array['{pix}', '{cash}', '{card}', '{pix,cash,card}']) as good;
select pg_temp.refuses(
  pg_temp.change('restaurant_settings', format('payments = %L', bad)),
  'restaurant_settings', 'restaurant_settings_payments_check', 'pagamentos recusados ' || bad
) from unnest(array['{}', '{NULL}', '{cash,NULL}', '{cash,cash}', '{{cash,card}}', '{{cash},{card}}']) as bad;

-- Pix: chave, nome e cidade, salvo na demonstração.
select lives_ok(
  pg_temp.change('restaurant_settings', 'payments = ''{cash,card}'', pix_key = null, pix_name = null, pix_city = null'),
  'sem pix, os três podem ficar vazios'
);
select pg_temp.refuses(
  pg_temp.change('restaurant_settings', 'payments = ''{pix}'''),
  'restaurant_settings', 'restaurant_settings_pix_check', 'pix sem chave é recusado'
);
select pg_temp.refuses(
  pg_temp.change('restaurant_settings', format('payments = ''{cash,pix}'', pix_key = %s, pix_name = %s, pix_city = %s', k, n, c)),
  'restaurant_settings', 'restaurant_settings_pix_check', 'pix incompleto: falta ' || missing
) from (values
  ('a chave', 'null', '''n''', '''c'''),
  ('o nome', '''k''', 'null', '''c'''),
  ('a cidade', '''k''', '''n''', 'null')
) as v (missing, k, n, c);
select lives_ok(
  pg_temp.change('restaurant_settings', 'payments = ''{pix}'', pix_key = ''k'', pix_name = ''n'', pix_city = ''c'''),
  'pix completo é aceito'
);
select lives_ok(
  pg_temp.change('restaurant_settings', 'is_demo = true, pix_key = null, pix_name = null, pix_city = null'),
  'na demonstração, pix sem chave é aceito'
);
select pg_temp.refuses(
  pg_temp.change('restaurant_settings', 'is_demo = false'),
  'restaurant_settings', 'restaurant_settings_pix_check', 'sair da demonstração com pix e sem chave é recusado'
);

-- Padrões da região.
insert into public.delivery_zones (name) values ('Padrão');
select ok(
  (select id is not null and neighborhoods = '{}' and cep_ranges = '[]' and fee_cents is null and min_order_cents is null
     and eta_minutes is null and sort_order = 0 and is_active and created_at = now()
     from public.delivery_zones where name = 'Padrão'),
  'região nasce ativa, sem bairros, faixas nem valores próprios'
);

select * from finish();
rollback;
