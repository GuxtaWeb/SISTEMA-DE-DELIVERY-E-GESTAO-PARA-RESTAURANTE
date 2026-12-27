-- Quem pode o quê: tenta de verdade e espera a recusa (42501), sem confiar só no catálogo.
begin;

select plan(44);

-- Guardas para as próximas migrations (antes de o teste criar qualquer objeto).
select is_empty(
  $$ select relname::text from pg_class
     where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and not relrowsecurity $$,
  'toda tabela de public tem RLS ligada'
);
select is_empty(
  $$ select relname::text from pg_class
       where relnamespace = 'public'::regnamespace and relowner <> 'postgres'::regrole
     union all
     select proname::text from pg_proc
       where pronamespace = 'public'::regnamespace and proowner <> 'postgres'::regrole
     union all
     select typname::text from pg_type
       where typnamespace = 'public'::regnamespace and typowner <> 'postgres'::regrole $$,
  'todo objeto de public é do postgres: os privilégios padrão de outro dono não foram fechados'
);
select results_eq(
  $$ select oid::regprocedure::text collate "default", proconfig::text collate "default" from pg_proc
     where prosecdef and pronamespace::regnamespace::text in ('public', 'private') order by 1 $$,
  $$ values ('create_order(jsonb)', array['search_path=""']::text), ('erase_customer(uuid)', array['search_path=""']::text),
    ('get_public_order(uuid)', array['search_path=""']::text), ('private.is_admin()', array['search_path=""']::text), ('set_order_status(uuid,order_status,order_status)', array['search_path=""']::text),
    ('set_payment_status(uuid,payment_status)', array['search_path=""']::text) $$,
  'as únicas security definer são as seis previstas, com search_path vazio'
);

-- Visão comum lê com os direitos do dono, e a materializada não tem RLS: as duas furam as políticas.
select is_empty(
  $$ select relname::text from pg_class
     where relnamespace = 'public'::regnamespace
       and (relkind = 'm' or relkind = 'v' and not coalesce(reloptions::text ~* 'security_invoker=(true|on|1)', false)) $$,
  'toda visão de public usa security_invoker, e nenhuma é materializada'
);
select is_empty(
  $$ select role_name, schema_name
     from unnest(array['anon', 'authenticated', 'service_role']) as role_name, unnest(array['public', 'private']) as schema_name
     where has_schema_privilege(role_name, schema_name, 'create')
        or schema_name = 'private' and has_schema_privilege(role_name, schema_name, 'usage') $$,
  'papel da API não cria em public nem em private, e não entra em private'
);
select set_eq(
  $$ select grantee::regrole::text, privilege_type from pg_class, aclexplode(relacl)
     where pg_class.oid = 'public.profiles'::regclass and grantee <> relowner $$,
  $$ values ('authenticated', 'SELECT'), ('service_role', 'SELECT'), ('service_role', 'INSERT'), ('service_role', 'UPDATE') $$,
  'profiles só tem os privilégios previstos'
);

-- Objetos novos nascem fechados.
create table public.probe_new (id int);
create sequence public.probe_new_seq;
create function public.probe_new_fn() returns int language sql as 'select 1';

create temp table api_roles (name text);
insert into api_roles values ('anon'), ('authenticated'), ('service_role');

select is_empty(
  $$ select name from api_roles
     where has_table_privilege(name, 'public.probe_new', 'select, insert, update, delete, truncate, references, trigger, maintain')
        or has_any_column_privilege(name, 'public.probe_new', 'select, insert, update, references') $$,
  'tabela nova nasce sem privilégio para os papéis da API'
);
select is_empty(
  $$ select name from api_roles where has_sequence_privilege(name, 'public.probe_new_seq', 'usage, select, update') $$,
  'sequência nova nasce sem privilégio para os papéis da API'
);
select is_empty(
  $$ select name from api_roles where has_function_privilege(name, 'public.probe_new_fn()', 'execute') $$,
  'função nova nasce sem execute para os papéis da API'
);
select is_empty(
  $$ select 1 from pg_proc, aclexplode(coalesce(proacl, acldefault('f', proowner))) as acl
     where pg_proc.oid = 'public.probe_new_fn()'::regprocedure and acl.grantee = 0 $$,
  'função nova nasce sem execute para PUBLIC'
);

set local role anon;
select throws_ok('select * from public.probe_new', '42501', null, 'anon não lê tabela nova');
select throws_ok($$ select nextval('public.probe_new_seq') $$, '42501', null, 'anon não usa sequência nova');
select throws_ok('select public.probe_new_fn()', '42501', null, 'anon não chama função nova');
reset role;

-- Contas de teste: duas administradoras, uma com papel none e uma sem perfil.
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'admin-a@example.com'),
  ('00000000-0000-4000-8000-00000000000b', 'admin-b@example.com'),
  ('00000000-0000-4000-8000-00000000000c', 'comum@example.com'),
  ('00000000-0000-4000-8000-00000000000d', 'sem-perfil@example.com');
insert into public.profiles (id, role) values
  ('00000000-0000-4000-8000-00000000000a', 'admin'),
  ('00000000-0000-4000-8000-00000000000b', 'admin');
insert into public.profiles (id) values ('00000000-0000-4000-8000-00000000000c');

select is(
  (select role::text from public.profiles where id = '00000000-0000-4000-8000-00000000000c'),
  'none',
  'perfil nasce sem papel'
);

-- Visitante.
set local role anon;
select throws_ok('select * from public.profiles', '42501', null, 'anon não lê profiles');
select throws_ok(
  $$ insert into public.profiles (id, role) values ('00000000-0000-4000-8000-00000000000d', 'admin') $$,
  '42501', null, 'anon não cria perfil'
);
select throws_ok($$ update public.profiles set role = 'admin' $$, '42501', null, 'anon não altera perfil');
select throws_ok('delete from public.profiles', '42501', null, 'anon não apaga perfil');
select throws_ok('select private.is_admin()', '42501', null, 'anon não chama is_admin()');
reset role;
select ok(not has_function_privilege('anon', 'private.is_admin()', 'execute'), 'anon sem execute em is_admin()');

-- Conta com papel none.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
select is((select count(*) from public.profiles), 0::bigint, 'conta comum não lê nenhum perfil');
select throws_ok(
  $$ update public.profiles set role = 'admin' where id = '00000000-0000-4000-8000-00000000000c' $$,
  '42501', null, 'conta comum não muda o próprio papel'
);
select throws_ok('delete from public.profiles', '42501', null, 'conta comum não apaga perfil');
select throws_ok('select private.is_admin()', '42501', null, 'authenticated não chama is_admin() direto');

-- Conta sem linha em profiles.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000d","role":"authenticated"}', true);
select is((select count(*) from public.profiles), 0::bigint, 'conta sem perfil não lê nenhum perfil');
select throws_ok(
  $$ insert into public.profiles (id, role) values ('00000000-0000-4000-8000-00000000000d', 'admin') $$,
  '42501', null, 'conta sem perfil não se cadastra como admin'
);
select throws_ok($$ update public.profiles set role = 'admin' $$, '42501', null, 'conta sem perfil não altera perfil');
select throws_ok('delete from public.profiles', '42501', null, 'conta sem perfil não apaga perfil');

-- Administrador.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
select results_eq(
  'select id from public.profiles',
  $$ values ('00000000-0000-4000-8000-00000000000a'::uuid) $$,
  'admin lê só o próprio perfil'
);
select throws_ok($$ update public.profiles set role = 'none' $$, '42501', null, 'admin não altera perfil');
select throws_ok(
  $$ insert into public.profiles (id, role) values ('00000000-0000-4000-8000-00000000000d', 'admin') $$,
  '42501', null, 'admin não cria perfil'
);
select throws_ok('delete from public.profiles', '42501', null, 'admin não apaga perfil');
reset role;

-- is_admin() do jeito que as próximas tabelas vão usar: dentro de uma política.
create table public.probe_policy (id int);
alter table public.probe_policy enable row level security;
grant select on public.probe_policy to authenticated;
create policy probe_admin on public.probe_policy for select to authenticated using ((select private.is_admin()));
insert into public.probe_policy values (1);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
select is((select count(*) from public.probe_policy), 0::bigint, 'política recusa conta comum');
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
select is((select count(*) from public.probe_policy), 0::bigint, 'política recusa sessão sem sub');
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated","user_role":"admin","app_metadata":{"role":"admin"},"user_metadata":{"role":"admin"}}',
  true
);
select is((select count(*) from public.probe_policy), 0::bigint, 'papel admin escrito no token não vale');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
select is((select count(*) from public.probe_policy), 1::bigint, 'política aceita admin');
reset role;

select set_config('request.jwt.claims', '{}', true);
select is(private.is_admin(), false, 'sem sessão, is_admin() é falso, não nulo');

update public.profiles set role = 'none' where id = '00000000-0000-4000-8000-00000000000a';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
select is((select count(*) from public.probe_policy), 0::bigint, 'tirado o papel, a mesma sessão perde o acesso');
select is((select count(*) from public.profiles), 0::bigint, 'e deixa de ler o próprio perfil');
reset role;

-- Servidor (chave secreta).
set local role service_role;
select lives_ok('select * from public.profiles', 'service_role lê perfis');
select lives_ok(
  $$ insert into public.profiles (id) values ('00000000-0000-4000-8000-00000000000d') $$,
  'service_role cria perfil'
);
select lives_ok(
  $$ update public.profiles set role = 'admin' where id = '00000000-0000-4000-8000-00000000000d' $$,
  'service_role altera perfil'
);
select throws_ok('delete from public.profiles', '42501', null, 'service_role não apaga perfil');
reset role;

delete from auth.users where id = '00000000-0000-4000-8000-00000000000b';
select is_empty(
  $$ select 1 from public.profiles where id = '00000000-0000-4000-8000-00000000000b' $$,
  'apagar a conta apaga o perfil'
);

select * from finish();
rollback;
