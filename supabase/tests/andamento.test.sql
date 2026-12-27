-- Andamento: a matriz de status, os horários, o pagamento, a leitura do cliente, os sinais e
-- quem pode o quê.
begin;

select plan(72);

create function pg_temp.id(n integer) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid;
$$;

insert into auth.users (id, email) values
  (pg_temp.id(70), 'admin-andamento@example.com'), (pg_temp.id(71), 'comum-andamento@example.com'),
  (pg_temp.id(72), 'ex-andamento@example.com');
insert into public.profiles (id, role) values (pg_temp.id(70), 'admin'), (pg_temp.id(72), 'none');

create function pg_temp.sign_in(n integer) returns void language sql as $$
  select set_config('request.jwt.claims',
    jsonb_build_object('sub', pg_temp.id(n), 'role', 'authenticated')::text, true);
$$;

-- Pedido já na etapa `status`, com os horários de quem avançou até ela. Para `cancelled`,
-- `last_step` é a última etapa por que passou.
create function pg_temp.order_at(
  fulfillment public.order_fulfillment, status public.order_status, last_step public.order_status default 'preparing'
) returns uuid language plpgsql as $$
declare
  created uuid := gen_random_uuid();
  reached public.order_status := case status when 'cancelled' then last_step else status end;
  stamp timestamptz := '2030-01-01 12:00:00+00';
begin
  insert into public.orders (
    id, idempotency_key, customer_name, customer_phone, fulfillment, delivery_zone_name, address_cep,
    address_street, address_number, address_neighborhood, subtotal_cents, discount_cents,
    delivery_fee_cents, total_cents, payment_method, status,
    confirmed_at, preparing_at, ready_at, out_at, completed_at, cancelled_at
  )
  select created, gen_random_uuid(), 'Pessoa de Teste', '11912345678', fulfillment,
    case when is_delivery then 'Perto' end, case when is_delivery then '01000000' end,
    case when is_delivery then 'Rua A' end, case when is_delivery then '10' end,
    case when is_delivery then 'Centro' end, 1000, 0, 0, 1000, 'cash', status,
    case when reached >= 'confirmed' then stamp end,
    case when reached >= 'preparing' then stamp end,
    case when reached >= 'ready' and not is_delivery then stamp end,
    case when reached >= 'out' and is_delivery then stamp end,
    case when reached >= 'completed' then stamp end,
    case when status = 'cancelled' then stamp end
  from (select fulfillment = 'delivery' as is_delivery) as f;
  return created;
end $$;

-- Matriz: 2 tipos de entrega, 7 status de origem e 7 de destino.
select pg_temp.sign_in(70);
create temp table matrix as
select f.fulfillment, s.status as from_status, t.status as to_status,
  pg_temp.order_at(f.fulfillment, s.status) as id, null::jsonb as answer
from unnest(enum_range(null::public.order_fulfillment)) as f (fulfillment),
  unnest(enum_range(null::public.order_status)) as s (status),
  unnest(enum_range(null::public.order_status)) as t (status);
update matrix set answer = public.set_order_status(matrix.id, matrix.from_status, matrix.to_status);

select is((select count(*) from matrix), 98::bigint, 'a matriz tem as 98 células');
-- `ready` na entrega e `out` na retirada não acontecem: de lá só se cancela.
select set_eq(
  $$ select fulfillment::text, from_status::text, to_status::text from matrix where answer ->> 'result' = 'ok' $$,
  $$ values
    ('delivery', 'pending', 'confirmed'), ('delivery', 'pending', 'cancelled'),
    ('delivery', 'confirmed', 'pending'), ('delivery', 'confirmed', 'preparing'), ('delivery', 'confirmed', 'cancelled'),
    ('delivery', 'preparing', 'confirmed'), ('delivery', 'preparing', 'out'), ('delivery', 'preparing', 'cancelled'),
    ('delivery', 'ready', 'cancelled'),
    ('delivery', 'out', 'preparing'), ('delivery', 'out', 'completed'), ('delivery', 'out', 'cancelled'),
    ('delivery', 'completed', 'out'), ('delivery', 'completed', 'cancelled'),
    ('delivery', 'cancelled', 'preparing'),
    ('pickup', 'pending', 'confirmed'), ('pickup', 'pending', 'cancelled'),
    ('pickup', 'confirmed', 'pending'), ('pickup', 'confirmed', 'preparing'), ('pickup', 'confirmed', 'cancelled'),
    ('pickup', 'preparing', 'confirmed'), ('pickup', 'preparing', 'ready'), ('pickup', 'preparing', 'cancelled'),
    ('pickup', 'ready', 'preparing'), ('pickup', 'ready', 'completed'), ('pickup', 'ready', 'cancelled'),
    ('pickup', 'out', 'cancelled'),
    ('pickup', 'completed', 'ready'), ('pickup', 'completed', 'cancelled'),
    ('pickup', 'cancelled', 'preparing') $$,
  'só as mudanças previstas passam'
);
select is_empty(
  $$ select * from matrix as m join public.orders as o on o.id = m.id
     where m.answer is distinct from jsonb_build_object(
         'result', case when m.answer ->> 'result' = 'ok' then 'ok' else 'not_allowed' end, 'status', o.status)
       or o.status <> case when m.answer ->> 'result' = 'ok' then m.to_status else m.from_status end $$,
  'a resposta traz o status que ficou, e a recusa não muda nada'
);

-- Reabrir, com cada história possível.
create temp table histories (fulfillment public.order_fulfillment, last_step public.order_status, id uuid, answers text[]);
insert into histories
select f::public.order_fulfillment, s::public.order_status,
  pg_temp.order_at(f::public.order_fulfillment, 'cancelled', s::public.order_status), null
from (values
  ('delivery', 'pending'), ('delivery', 'confirmed'), ('delivery', 'preparing'), ('delivery', 'out'),
  ('delivery', 'completed'), ('pickup', 'completed'),
  ('pickup', 'pending'), ('pickup', 'confirmed'), ('pickup', 'preparing'), ('pickup', 'ready')
) as h (f, s);
update histories as h set answers = array(
  select t::text from unnest(enum_range(null::public.order_status)) as t
  where t <> h.last_step and public.set_order_status(h.id, 'cancelled', t) ->> 'result' <> 'not_allowed'
);
select is_empty(
  $$ select * from histories where answers <> '{}' $$,
  'cancelado não volta a outra etapa que não a última'
);
select is_empty(
  $$ select * from histories as h
     where public.set_order_status(h.id, 'cancelled', h.last_step) ->> 'result' <> 'ok' $$,
  'cancelado volta à última etapa por que passou'
);

-- Horários, num pedido só. `now()` é o mesmo a transação inteira.
create temp table walk as select pg_temp.order_at('delivery', 'pending') as id;
create function pg_temp.move(from_status public.order_status, to_status public.order_status) returns text
language sql as $$
  select public.set_order_status((select id from walk), from_status, to_status) ->> 'result';
$$;
-- Para cada horário: nulo, o antigo ou o de agora.
create function pg_temp.stamps() returns text language sql as $$
  select concat_ws(' ', o.status, (
    select string_agg(case when t is null then '-' when t = now() then 'agora' else 'antes' end, ',' order by n)
    from unnest(array[o.confirmed_at, o.preparing_at, o.ready_at, o.out_at, o.completed_at, o.cancelled_at])
      with ordinality as u (t, n)
  )) from public.orders as o where o.id = (select id from walk);
$$;
create function pg_temp.age() returns void language sql as $$
  update public.orders set
    confirmed_at = '2030-01-01' where id = (select id from walk) and confirmed_at is not null;
  update public.orders set
    preparing_at = '2030-01-01' where id = (select id from walk) and preparing_at is not null;
  update public.orders set out_at = '2030-01-01' where id = (select id from walk) and out_at is not null;
$$;

select is(pg_temp.move('pending', 'confirmed') || ' ' || pg_temp.stamps(), 'ok confirmed agora,-,-,-,-,-', 'confirmar grava o horário');
select pg_temp.age();
select is(pg_temp.move('confirmed', 'preparing') || ' ' || pg_temp.stamps(), 'ok preparing antes,agora,-,-,-,-', 'preparar');
select pg_temp.age();
select is(pg_temp.move('preparing', 'out') || ' ' || pg_temp.stamps(), 'ok out antes,antes,-,agora,-,-', 'sair para entrega');
select pg_temp.age();
select is(pg_temp.move('out', 'completed') || ' ' || pg_temp.stamps(), 'ok completed antes,antes,-,antes,agora,-', 'concluir');
select is(pg_temp.move('completed', 'cancelled') || ' ' || pg_temp.stamps(), 'ok cancelled antes,antes,-,antes,agora,agora', 'cancelar o concluído guarda a conclusão');
select is(pg_temp.move('cancelled', 'completed') || ' ' || pg_temp.stamps(), 'ok completed antes,antes,-,antes,agora,-', 'e desfazer volta a ela');
select is(pg_temp.move('completed', 'out') || ' ' || pg_temp.stamps(), 'ok out antes,antes,-,antes,-,-', 'voltar apaga o horário desfeito');
select is(pg_temp.move('out', 'cancelled') || ' ' || pg_temp.stamps(), 'ok cancelled antes,antes,-,antes,-,agora', 'cancelar não apaga nenhum');
select is(pg_temp.move('cancelled', 'out') || ' ' || pg_temp.stamps(), 'ok out antes,antes,-,antes,-,-', 'reabrir mantém o horário da etapa');
select is(pg_temp.move('out', 'preparing') || ' ' || pg_temp.stamps(), 'ok preparing antes,antes,-,-,-,-', 'voltar outra vez');

select is(
  public.set_order_status((select id from walk), 'confirmed', 'preparing'),
  '{"result":"stale","status":"preparing"}'::jsonb,
  'quem viu um status antigo recebe o atual, mesmo pedindo o que já vale'
);
select is(pg_temp.stamps(), 'preparing antes,antes,-,-,-,-', 'e nada é gravado');
select throws_ok($$ select public.set_order_status(gen_random_uuid(), 'pending', 'confirmed') $$, 'P0002', null, 'pedido inexistente é erro');
select throws_ok($$ select public.set_order_status((select id from walk), 'preparing', null) $$, '22023', null, 'destino nulo é erro');
select is(
  public.set_order_status((select id from walk), null, 'confirmed') ->> 'result', 'stale', 'origem nula não vale por qualquer uma'
);

-- Pagamento, e os sinais gravados.
create function pg_temp.signals(order_id uuid) returns bigint language sql as $$
  select count(*) from realtime.messages as m
  where m.topic = 'pedido:' || (select public_token from public.orders where id = order_id);
$$;
create function pg_temp.panel_signals() returns bigint language sql as $$
  select count(*) from realtime.messages where topic = 'painel';
$$;

create temp table counted as select pg_temp.signals((select id from walk)) as mine, pg_temp.panel_signals() as panel;
select is(
  public.set_payment_status((select id from walk), 'paid'), '{"result":"ok","status":"paid"}'::jsonb, 'marca como pago'
);
select is(pg_temp.signals((select id from walk)) - (select mine from counted), 1::bigint, 'o pagamento avisa o pedido');
select is(pg_temp.panel_signals() - (select panel from counted), 1::bigint, 'e o painel');
select is(
  public.set_payment_status((select id from walk), 'paid'), '{"result":"ok","status":"paid"}'::jsonb, 'repetir é seguro'
);
update public.orders set customer_name = 'Outro Nome' where id = (select id from walk);
select is(pg_temp.signals((select id from walk)) - (select mine from counted), 1::bigint, 'repetir o pagamento ou mudar outra coluna não avisa');
select is(
  public.set_payment_status((select id from walk), 'pending') ->> 'status', 'pending', 'desfaz o pagamento'
);
select is(pg_temp.move('preparing', 'cancelled'), 'ok', 'cancelado');
select is(
  public.set_payment_status((select id from walk), 'paid') ->> 'result', 'ok', 'o pagamento não depende do status'
);
select is(pg_temp.signals((select id from walk)) - (select mine from counted), 4::bigint, 'um sinal por mudança');
select throws_ok($$ select public.set_payment_status(gen_random_uuid(), 'paid') $$, 'P0002', null, 'pagamento de pedido inexistente é erro');
select throws_ok($$ select public.set_payment_status((select id from walk), null) $$, '22023', null, 'pagamento nulo é erro');
select is(pg_temp.signals(pg_temp.order_at('pickup', 'pending')), 1::bigint, 'pedido criado avisa');
select is_empty(
  $$ select * from realtime.messages
     where (topic = 'painel' or topic like 'pedido:%')
       and (extension <> 'broadcast' or event is distinct from 'changed' or private <> (topic = 'painel')
         or payload - 'id' is distinct from '{}'::jsonb) $$,
  'o sinal não leva dado nenhum, e só o do painel é privado'
);
select is_empty(
  $$ select 1 from pg_publication_tables where pubname = 'supabase_realtime' $$,
  'nenhuma tabela é publicada no Realtime'
);
select results_eq(
  $$ select policyname::text collate "default", cmd collate "default", permissive collate "default", roles::text collate "default" from pg_policies
     where schemaname = 'realtime' and tablename = 'messages' $$,
  $$ values ('painel_admin_listens', 'SELECT', 'PERMISSIVE', '{authenticated}') $$,
  'a única política de realtime.messages é a de escuta do painel'
);

-- Os privilégios padrão tiram o execute de PUBLIC até das temporárias.
grant execute on function pg_temp.id(integer), pg_temp.sign_in(integer) to public;

-- A política, como o Realtime a confere: com o tópico na sessão.
select set_config('realtime.topic', 'painel', true);
set local role authenticated;
select ok((select count(*) > 0 from realtime.messages), 'o administrador lê o canal do painel');
select throws_ok(
  $$ insert into realtime.messages (topic, extension, event, private) values ('painel', 'broadcast', 'changed', true) $$,
  '42501', null, 'o administrador não envia'
);
select set_config('realtime.topic', 'outro', true);
select is((select count(*) from realtime.messages), 0::bigint, 'só o tópico painel');
select set_config('realtime.topic', 'painel', true);
select pg_temp.sign_in(71);
select is((select count(*) from realtime.messages), 0::bigint, 'conta comum não lê');
select pg_temp.sign_in(72);
select is((select count(*) from realtime.messages), 0::bigint, 'ex-administrador não lê');
set local role anon;
select is((select count(*) from realtime.messages), 0::bigint, 'visitante não lê');
reset role;

-- A leitura do cliente. Itens gravados fora de ordem: vale o `created_at`.
update public.restaurant_settings set
  is_demo = true, pickup_minutes = 25, pix_key = 'chave', pix_name = 'Nome', pix_city = 'Cidade';
insert into public.delivery_zones (id, name, eta_minutes) values (pg_temp.id(90), 'Perto de teste', 40);
create temp table seen as
  select pg_temp.order_at('delivery', 'pending') as delivery, pg_temp.order_at('pickup', 'pending') as pickup;
update public.orders set
  delivery_zone_id = pg_temp.id(90), payment_method = 'pix', address_complement = 'Fundos',
  address_reference = 'Portão'
where id = (select delivery from seen);
insert into public.order_items (id, order_id, name, unit_price_cents, unit_discount_cents, quantity, note, created_at)
select pg_temp.id(n), (select delivery from seen), 'Item ' || n, 500, 0, 1, null, now() + n * interval '1 microsecond'
from unnest(array[2, 1, 3]) as n;
insert into public.order_item_options (order_item_id, group_name, kind, name, price_cents, quantity, created_at)
select pg_temp.id(1), 'Grupo', 'extra', 'Opção ' || n, 0, 1, now() + n * interval '1 microsecond'
from unnest(array[2, 1]) as n;

grant select on seen to service_role, anon, authenticated;
create temp table tokens as
  select (select public_token from public.orders where id = seen.delivery) as delivery,
    (select public_token from public.orders where id = seen.pickup) as pickup
  from seen;
grant select on tokens to service_role, anon, authenticated;
create function pg_temp.public_order() returns jsonb language sql as $$
  select public.get_public_order((select delivery from tokens));
$$;
grant execute on function pg_temp.public_order() to public;

set local role service_role;
select set_eq(
  $$ select jsonb_object_keys(pg_temp.public_order()) $$,
  $$ values ('number'), ('status'), ('fulfillment'), ('created_at'), ('scheduled_for'), ('confirmed_at'),
    ('preparing_at'), ('ready_at'), ('out_at'), ('completed_at'), ('cancelled_at'), ('eta_minutes'),
    ('neighborhood'), ('items'), ('subtotal_cents'), ('discount_cents'), ('delivery_fee_cents'),
    ('total_cents'), ('payment_method'), ('payment_status'), ('change_for_cents'), ('pix') $$,
  'as chaves do pedido são só as do contrato'
);
select set_eq(
  $$ select jsonb_object_keys(item) from jsonb_array_elements(pg_temp.public_order() -> 'items') as item $$,
  $$ values ('name'), ('quantity'), ('unit_price_cents'), ('unit_discount_cents'), ('note'), ('options') $$,
  'as do item'
);
select set_eq(
  $$ select jsonb_object_keys(pg_temp.public_order() #> '{items,0,options,0}') $$,
  $$ values ('group_name'), ('name'), ('price_cents'), ('quantity') $$,
  'as da opção'
);
select set_eq(
  $$ select jsonb_object_keys(pg_temp.public_order() -> 'pix') $$,
  $$ values ('key'), ('name'), ('city') $$,
  'as do Pix'
);
select is(
  jsonb_path_query_array(pg_temp.public_order(), '$.items[*].name'),
  '["Item 1","Item 2","Item 3"]'::jsonb, 'itens na ordem'
);
select is(
  jsonb_path_query_array(pg_temp.public_order(), '$.items[0].options[*].name'),
  '["Opção 1","Opção 2"]'::jsonb, 'opções na ordem'
);
select is(pg_temp.public_order() #> '{items,1,options}', '[]'::jsonb, 'item sem opção tem lista vazia');
select is(pg_temp.public_order() ->> 'eta_minutes', '40', 'na entrega, a previsão é a da região');
select is(pg_temp.public_order() ->> 'neighborhood', 'Centro', 'o bairro do endereço');
select is(
  public.get_public_order((select pickup from tokens)) ->> 'eta_minutes', '25', 'na retirada, a das configurações'
);
select is(public.get_public_order((select pickup from tokens)) -> 'neighborhood', 'null'::jsonb, 'retirada sem bairro');
select is(public.get_public_order(gen_random_uuid()), null, 'código que não existe é nulo');
select is(
  pg_temp.public_order() -> 'pix', '{"key":"chave","name":"Nome","city":"Cidade"}'::jsonb, 'Pix pendente vem com a chave'
);
reset role;

delete from public.delivery_zones where id = pg_temp.id(90);
select is(pg_temp.public_order() -> 'eta_minutes', 'null'::jsonb, 'região apagada: sem previsão');

-- O Pix some quando qualquer condição falha.
create function pg_temp.pix_after(change text) returns jsonb language plpgsql as $$
declare
  answer jsonb;
begin
  begin
    execute change;
    answer := pg_temp.public_order() -> 'pix';
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then
    return answer;
  end;
end $$;
select is_empty(
  $$ select change from unnest(array[
       'update public.orders set payment_method = ''card'' where id = (select delivery from seen)',
       'update public.orders set payment_status = ''paid'' where id = (select delivery from seen)',
       'update public.orders set status = ''cancelled'' where id = (select delivery from seen)',
       'update public.restaurant_settings set pix_key = null',
       'update public.restaurant_settings set pix_name = null',
       'update public.restaurant_settings set pix_city = null'
     ]) as change
     where pg_temp.pix_after(change) is distinct from 'null'::jsonb $$,
  'sem Pix pendente, pedido vivo e os três dados, não há Pix'
);

-- Permissões.
select set_eq(
  $$ select p.proname::text, a.grantee::regrole::text
     from pg_proc as p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) as a
     where p.proname in ('set_order_status', 'set_payment_status', 'get_public_order', 'step_time', 'signal_order_change')
       and a.grantee <> p.proowner $$,
  $$ values ('set_order_status', 'authenticated'), ('set_payment_status', 'authenticated'),
    ('get_public_order', 'service_role') $$,
  'cada função só para quem deve'
);

create temp table before_attacks as select to_jsonb(o) as line from public.orders as o where o.id = (select delivery from seen);
create function pg_temp.status_call() returns text language sql as $$
  select 'select public.set_order_status((select delivery from seen), ''pending'', ''confirmed'')';
$$;
create function pg_temp.payment_call() returns text language sql as $$
  select 'select public.set_payment_status((select delivery from seen), ''paid'')';
$$;
create function pg_temp.read_call() returns text language sql as $$
  select 'select public.get_public_order((select delivery from tokens))';
$$;
grant execute on function pg_temp.status_call(), pg_temp.payment_call(), pg_temp.read_call() to public;

set local role anon;
select throws_ok(pg_temp.status_call(), '42501', null, 'visitante não muda o status');
select throws_ok(pg_temp.payment_call(), '42501', null, 'visitante não marca pagamento');
select throws_ok(pg_temp.read_call(), '42501', null, 'visitante não chama get_public_order');
set local role authenticated;
select pg_temp.sign_in(71);
select throws_ok(pg_temp.status_call(), '42501', null, 'conta comum não muda o status');
select throws_ok(pg_temp.payment_call(), '42501', null, 'conta comum não marca pagamento');
select throws_ok(pg_temp.read_call(), '42501', null, 'conta comum não chama get_public_order');
select pg_temp.sign_in(72);
select throws_ok(pg_temp.status_call(), '42501', null, 'ex-administrador não muda o status');
select throws_ok(pg_temp.payment_call(), '42501', null, 'ex-administrador não marca pagamento');
select throws_ok(pg_temp.read_call(), '42501', null, 'ex-administrador não chama get_public_order');
select pg_temp.sign_in(70);
select throws_ok(pg_temp.read_call(), '42501', null, 'administrador não chama get_public_order');
set local role service_role;
select throws_ok(pg_temp.status_call(), '42501', null, 'a chave secreta não muda o status');
select throws_ok(pg_temp.payment_call(), '42501', null, 'a chave secreta não marca pagamento');
reset role;
select results_eq(
  $$ select to_jsonb(o) from public.orders as o where o.id = (select delivery from seen) $$,
  'select line from before_attacks',
  'nenhuma recusa deixou efeito'
);
set local role authenticated;
select lives_ok(pg_temp.status_call(), 'o administrador muda o status');
select lives_ok(pg_temp.payment_call(), 'e o pagamento');
reset role;

select * from finish();
rollback;
