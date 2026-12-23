-- Agendamento: o horário marcado respeita os turnos, qualquer que seja o botão manual.
-- As outras regras (desligado, passado, limite de dias) estão em criar_pedido.test.sql.
begin;

select plan(18);

-- Um item simples à venda e os turnos daqui. O rollback devolve tudo.
delete from public.business_hours;
update public.restaurant_settings set
  time_zone = 'America/Sao_Paulo', operation_mode = 'open', accepts_pickup = true, payments = '{pix}',
  scheduling_enabled = true, scheduling_max_days = 2;
insert into public.categories (id, slug, name, description, scene, is_active) values
  ('00000000-0000-4000-8000-000000000080', 'prova-agenda', 'Prova', 'x', 'brasa', true);
insert into public.products (id, category_id, slug, name, description, price_cents, kind, is_active, is_available) values
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000080', 'prova-agenda', 'Prova', 'x',
    1000, 'simple', true, true);

-- Total errado de propósito: `total_changed` quer dizer que passou por todas as recusas.
-- "Agora" é sexta, 8 de março de 2030, às 20h.
create function pg_temp.schedule(value text) returns text language sql as $$
  select coalesce(r ->> 'reason', r ->> 'result')
  from private.place_order(jsonb_build_object(
    'key', gen_random_uuid(), 'seen_total_cents', 1, 'name', 'Prova', 'phone', '11987654321',
    'fulfillment', 'pickup', 'payment', 'pix', 'scheduled_for', value,
    'items', '[{"product_id":"00000000-0000-4000-8000-000000000001","quantity":1}]'::jsonb
  ), '2030-03-08 20:00-03') as r;
$$;

select is(pg_temp.schedule('2030-03-08T21:00:00-03:00'), 'schedule', 'sem turno cadastrado, não há horário');
select is(pg_temp.schedule(null), 'total_changed', 'e o pedido para agora continua entrando');

-- Sexta e sábado, das 18h às 2h.
insert into public.business_hours (weekday, opens_at, closes_at) values (5, '18:00', '02:00'), (6, '18:00', '02:00');

create temp table cases (what, value, expected) as values
  ('dentro do turno', '2030-03-08T21:00:00-03:00', 'total_changed'),
  ('4h da manhã', '2030-03-09T04:00:00-03:00', 'schedule'),
  ('na abertura', '2030-03-09T18:00:00-03:00', 'total_changed'),
  ('um minuto antes da abertura', '2030-03-09T17:59:00-03:00', 'schedule'),
  ('depois da meia-noite, no turno da véspera', '2030-03-09T01:30:00-03:00', 'total_changed'),
  ('no fechamento, depois da meia-noite', '2030-03-09T02:00:00-03:00', 'schedule'),
  ('domingo, ainda no turno de sábado', '2030-03-10T00:30:00-03:00', 'total_changed');

select is(pg_temp.schedule(value), expected, 'sempre aberto: ' || what) from cases;
update public.restaurant_settings set operation_mode = 'schedule';
select is(pg_temp.schedule(value), expected, 'pelo horário: ' || what) from cases;

select is_empty(
  $$ select 1 from pg_proc as p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) as acl
     where p.oid in ('private.is_in_shift(timestamptz)'::regprocedure, 'private.is_open(timestamptz)'::regprocedure,
         'private.price_order(jsonb,timestamptz)'::regprocedure)
       and acl.grantee <> p.proowner $$,
  'ninguém de fora executa as funções que mudaram'
);
select is(
  (select prosrc like '%private.is_open(at)%' and prosrc not like '%private.is_open(scheduled)%'
   from pg_proc where oid = 'private.price_order(jsonb,timestamptz)'::regprocedure),
  true, 'o botão vale para agora, e os turnos, para o horário marcado'
);

select * from finish();
rollback;
