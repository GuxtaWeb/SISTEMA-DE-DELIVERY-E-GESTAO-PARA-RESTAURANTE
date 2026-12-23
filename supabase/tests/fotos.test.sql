-- Fotos: o bucket `cardapio` e quem pode o quê em storage.objects.
begin;

select plan(38);

select results_eq(
  $$ select public, file_size_limit, allowed_mime_types::text from storage.buckets where id = 'cardapio' $$,
  $$ values (true, 10485760::bigint, '{image/webp,image/avif,image/jpeg,image/png}') $$,
  'bucket público, com o teto e os tipos previstos'
);
select ok((select relrowsecurity from pg_class where oid = 'storage.objects'::regclass), 'storage.objects com RLS ligada');
-- Política nova, de qualquer bucket, precisa entrar aqui de propósito.
select results_eq(
  $$ select policyname::text collate "default", cmd collate "default", roles::text collate "default" from pg_policies where schemaname = 'storage' and tablename = 'objects' $$,
  $$ values ('cardapio_photos_admin_all', 'ALL', '{authenticated}') $$,
  'uma única política, a do administrador'
);

-- O Storage barra `delete` por SQL com um gatilho; sem ele, a RLS é exercitada.
set local storage.allow_delete_query = 'true';

-- Linhas que o comando alcançou, com os direitos de quem chama.
create function pg_temp.affected(stmt text) returns bigint language plpgsql as $$
declare total bigint;
begin
  execute stmt;
  get diagnostics total = row_count;
  return total;
end $$;
grant execute on function pg_temp.affected(text) to anon, authenticated;

-- Dados de teste: um segundo bucket, com uma foto em cada um. O nome `teste/` não toca nas fotos de exemplo.
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'admin@example.com'),
  ('00000000-0000-4000-8000-00000000000c', 'comum@example.com'),
  ('00000000-0000-4000-8000-00000000000d', 'sem-perfil@example.com');
insert into public.profiles (id, role) values
  ('00000000-0000-4000-8000-00000000000a', 'admin'),
  ('00000000-0000-4000-8000-00000000000c', 'none');
insert into storage.buckets (id, name) values ('outro-teste', 'outro-teste');
insert into storage.objects (bucket_id, name) values ('cardapio', 'teste/a.webp'), ('outro-teste', 'teste/a.webp');

-- Quem não é administrador não vê, não insere, não altera e não apaga, em nenhum bucket.
create function pg_temp.outsider(who text) returns setof text language plpgsql as $$
begin
  return query select is((select count(*) from storage.objects), 0::bigint, who || ' não vê foto nenhuma');
  return query select throws_ok(
    format('insert into storage.objects (bucket_id, name) values (%L, ''teste/nova.webp'')', bucket),
    '42501', null, who || ' não insere em ' || bucket
  ) from unnest(array['cardapio', 'outro-teste']) as bucket;
  return query select is(pg_temp.affected('update storage.objects set name = ''teste/trocada.webp'''), 0::bigint, who || ' não altera');
  return query select is(pg_temp.affected('delete from storage.objects'), 0::bigint, who || ' não apaga');
end $$;
grant execute on function pg_temp.outsider(text) to anon, authenticated;

set local role anon;
select pg_temp.outsider('visitante');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
select pg_temp.outsider('conta comum');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000d","role":"authenticated"}', true);
select pg_temp.outsider('conta sem perfil');

-- Administrador: só em `cardapio`.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
select results_eq(
  $$ select distinct bucket_id from storage.objects $$, $$ values ('cardapio') $$, 'admin vê só o cardapio'
);
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('cardapio', 'teste/nova.webp') $$, 'admin insere'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('outro-teste', 'teste/nova.webp') $$,
  '42501', null, 'admin não insere no outro bucket'
);
select is(
  pg_temp.affected($$ update storage.objects set name = 'teste/trocada.webp' where name = 'teste/nova.webp' $$),
  1::bigint, 'admin altera'
);
select throws_ok(
  $$ update storage.objects set bucket_id = 'outro-teste' where name = 'teste/trocada.webp' $$,
  '42501', null, 'admin não move para o outro bucket'
);
select is(
  pg_temp.affected($$ update storage.objects set name = 'teste/b.webp' where bucket_id = 'outro-teste' $$),
  0::bigint, 'admin não altera o outro bucket'
);
select is(
  pg_temp.affected($$ delete from storage.objects where bucket_id = 'outro-teste' $$),
  0::bigint, 'admin não apaga do outro bucket'
);
select is(
  pg_temp.affected($$ delete from storage.objects where name = 'teste/trocada.webp' $$),
  1::bigint, 'admin apaga'
);

-- O limite de tipos do bucket não vale em toda rota da API (cópia, envio em partes): a política repete a lista.
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, metadata) values ('cardapio', 'teste/x.svg', '{"mimetype":"image/svg+xml"}') $$,
  '42501', null, 'admin não insere SVG'
);
select throws_ok(
  $$ update storage.objects set metadata = '{"mimetype":"image/svg+xml"}' where bucket_id = 'cardapio' and name = 'teste/a.webp' $$,
  '42501', null, 'admin não transforma uma foto em SVG'
);
select lives_ok(
  format(
    $$ update storage.objects set metadata = '{"mimetype":"%s"}' where bucket_id = 'cardapio' and name = 'teste/a.webp' $$,
    type
  ),
  'admin grava ' || type
) from unnest(array['image/webp', 'image/avif', 'image/jpeg', 'image/png']) as type;

-- Tirado o papel, a mesma sessão perde na hora.
reset role;
update public.profiles set role = 'none' where id = '00000000-0000-4000-8000-00000000000a';
set local role authenticated;
select pg_temp.outsider('ex-admin');
reset role;

select results_eq(
  $$ select bucket_id, name from storage.objects where name like 'teste/%' order by 1 $$,
  $$ values ('cardapio', 'teste/a.webp'), ('outro-teste', 'teste/a.webp') $$,
  'as duas fotos de teste continuam como nasceram'
);

select * from finish();
rollback;
