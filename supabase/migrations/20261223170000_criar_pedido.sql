-- Criar pedido: `create_order` relê do banco tudo o que vale dinheiro, confere as regras da
-- loja e grava em uma transação. Do pedido de fora só entram escolhas, nunca valores.
--
-- Horário, região, disponibilidade e preço repetem o que a loja faz em TypeScript:
-- tests/db/criar-pedido.test.ts compara os dois lados.

-- Igual a plainText. O Postgres não tem o `\p{Diacritic}` do JavaScript: a lista traz a parte
-- dele que acompanha letra latina. Além dos acentos, há sinais soltos como ^ ` ¨ ´, que somem
-- em vez de virar espaço.
-- Collate "C": só o ASCII muda de caixa, e é só ele que sobra.
create function private.plain_text(typed text) returns text
language sql immutable set search_path = ''
as $$
  select btrim(regexp_replace(
    lower(regexp_replace(normalize(typed, NFD), '[\u005e\u0060\u00a8\u00af\u00b4\u00b7\u00b8\u02b0-\u034e\u0350-\u0357\u035d-\u0362]', '', 'g') collate "C"),
    '[^a-z0-9]+', ' ', 'g'
  ));
$$;

-- Igual a normalizeNeighborhood: a abreviação só vale na primeira palavra.
create function private.normalize_neighborhood(typed text) returns text
language sql immutable set search_path = ''
as $$
  select case split_part(plain, ' ', 1)
      when 'jd' then 'jardim'
      when 'pq' then 'parque'
      when 'res' then 'residencial'
      when 'sta' then 'santa'
      when 'sto' then 'santo'
      when 'vl' then 'vila'
      else split_part(plain, ' ', 1)
    end || substr(plain, length(split_part(plain, ' ', 1)) + 1)
  from (select private.plain_text(typed) as plain) as cleaned;
$$;

-- Igual a getStoreStatus(...).isOpen, no fuso do restaurante e ao minuto.
create function private.is_open(at timestamptz) returns boolean
language sql stable set search_path = ''
as $$
  select case s.operation_mode
    when 'open' then true
    when 'closed' then false
    else exists (
      select 1
      from (select date_trunc('minute', at at time zone s.time_zone) as local) as clock
      join public.business_hours as h on
        -- Turno de hoje.
        h.weekday = extract(dow from clock.local)
          and h.opens_at <= clock.local::time
          and (h.closes_at <= h.opens_at or clock.local::time < h.closes_at)
        -- Ou o de ontem, que passou da meia-noite.
        or h.weekday = (extract(dow from clock.local)::integer + 6) % 7
          and h.closes_at <= h.opens_at
          and clock.local::time < h.closes_at
    )
  end
  from public.restaurant_settings as s;
$$;

-- Igual a quoteDelivery: o CEP manda (a faixa mais estreita), e o nome do bairro só decide
-- dentro da faixa da cidade. Sem linha quando não atende.
create function private.find_zone(cep text, neighborhood text)
returns table (id uuid, name text, fee_cents integer, min_order_cents integer)
language sql stable set search_path = ''
as $$
  with by_cep as (
    select z.id, 1 as step,
      row_number() over (
        order by (r.range ->> 'to')::bigint - (r.range ->> 'from')::bigint, z.sort_order, z.created_at, z.id
      ) as position
    from public.delivery_zones as z, jsonb_array_elements(z.cep_ranges) as r (range)
    where z.is_active
      and find_zone.cep collate "C" between r.range ->> 'from' and r.range ->> 'to'
  ),
  by_name as (
    select z.id, 2 as step, row_number() over (order by z.sort_order, z.created_at, z.id) as position
    from public.delivery_zones as z
    where z.is_active
      and private.normalize_neighborhood(find_zone.neighborhood) <> ''
      and exists (
        select 1 from unnest(z.neighborhoods) as known
        where private.normalize_neighborhood(known) = private.normalize_neighborhood(find_zone.neighborhood)
      )
      and exists (
        select 1 from public.restaurant_settings as s, jsonb_array_elements(s.city_cep_ranges) as r (range)
        where find_zone.cep collate "C" between r.range ->> 'from' and r.range ->> 'to'
      )
  ),
  found as (
    select * from by_cep union all select * from by_name
    order by step, position
    limit 1
  )
  select z.id, z.name, coalesce(z.fee_cents, s.default_fee_cents), coalesce(z.min_order_cents, s.default_min_order_cents)
  from found
  join public.delivery_zones as z on z.id = found.id
  cross join public.restaurant_settings as s;
$$;

-- Igual ao isAvailable de catalog-rows, só com o que o visitante vê: produto e categoria
-- ativos. `path` são os combos já abertos: voltar a um deles é ciclo.
create function private.is_product_available(product uuid, path uuid[] default '{}') returns boolean
language plpgsql stable set search_path = ''
as $$
declare found_product record;
begin
  select p.kind, p.is_available into found_product
  from public.products as p
  join public.categories as c on c.id = p.category_id
  where p.id = product and p.is_active and c.is_active;

  if not found or not found_product.is_available then return false; end if;
  if found_product.kind <> 'combo' then return true; end if;
  if product = any (path) then return false; end if;

  return exists (select 1 from public.combo_items as i where i.combo_id = product)
    and not exists (
      select 1 from public.combo_items as i
      where i.combo_id = product and not private.is_product_available(i.product_id, path || product)
    );
end $$;

-- Texto de uma linha: controle vira espaço, pontas aparadas (o `\s` dos checks), vazio é nulo.
create function private.clean_line(typed text) returns text
language sql immutable set search_path = ''
as $$
  select nullif(regexp_replace(regexp_replace(typed, '[\u0001-\u001f\u007f-\u009f]+', ' ', 'g'), '^\s+|\s+$', '', 'g'), '');
$$;

-- Texto obrigatório ou opcional dentro do limite da coluna. Conferido antes de gravar porque
-- o erro de um check leva a linha inteira, com os dados do cliente, no detalhe.
create function private.is_line(value jsonb, max_length integer, required boolean) returns boolean
language sql immutable set search_path = ''
as $$
  select case
    when value is null or jsonb_typeof(value) = 'null' then not required
    when jsonb_typeof(value) = 'string' then
      coalesce(char_length(private.clean_line(value #>> '{}')) <= max_length, not required)
    else false
  end;
$$;

-- Inteiro em JSON, dentro dos limites. `case`: o cast só acontece com número.
create function private.is_whole(value jsonb, lowest numeric, highest numeric default 'Infinity') returns boolean
language sql immutable set search_path = ''
as $$
  select coalesce(
    case when jsonb_typeof(value) = 'number' then
      (value #>> '{}')::numeric % 1 = 0 and (value #>> '{}')::numeric between lowest and highest
    end,
    false
  );
$$;

-- Confere o formato e as regras, e calcula. STABLE de propósito: todas as leituras daqui e
-- das funções chamadas usam a mesma fotografia do banco, então o que foi conferido é
-- exatamente o que é cobrado, mesmo com o cardápio mudando ao mesmo tempo.
-- Devolve a recusa ({result: "refused", …}) ou o pedido pronto ({result: "ok", …}).
create function private.price_order(request jsonb, at timestamptz) returns jsonb
language plpgsql stable set search_path = ''
as $$
declare
  settings public.restaurant_settings;
  -- Soltas, e não um `record`: na retirada ele nunca seria preenchido, e lê-lo daria erro.
  zone_id uuid;
  zone_name text;
  zone_fee integer;
  zone_min integer;
  items jsonb;
  bad_field text;
  delivery boolean;
  scheduled timestamptz;
  refused_products jsonb;
  lines jsonb;
  subtotal bigint;
  discount bigint;
  fee bigint := 0;
  total bigint;
  change numeric;
begin
  -- Formato. A mensagem nomeia o campo, nunca o valor.
  bad_field := case
    when jsonb_typeof(request) is distinct from 'object' then 'request'
    when not private.is_whole(request -> 'seen_total_cents', 0) then 'seen_total_cents'
    when not private.is_line(request -> 'name', 80, true) then 'name'
    when jsonb_typeof(request -> 'phone') is distinct from 'string'
      or request ->> 'phone' !~ '^[1-9]{2}(9[0-9]{8}|[2-5][0-9]{7})$' then 'phone'
    when coalesce(request ->> 'fulfillment' not in ('delivery', 'pickup'), true) then 'fulfillment'
    when coalesce(request ->> 'payment' not in ('pix', 'cash', 'card'), true) then 'payment'
    when coalesce(jsonb_typeof(request -> 'change_for_cents'), 'null') <> 'null'
      and (request ->> 'payment' <> 'cash' or not private.is_whole(request -> 'change_for_cents', 0))
      then 'change_for_cents'
    -- Sem o fuso no texto, valeria o do servidor; e o cast aceitaria "now" e "infinity".
    when coalesce(jsonb_typeof(request -> 'scheduled_for'), 'null') <> 'null'
      and (jsonb_typeof(request -> 'scheduled_for') <> 'string'
        or request ->> 'scheduled_for' !~ '^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)$')
      then 'scheduled_for'
    when jsonb_typeof(request -> 'items') is distinct from 'array' or request -> 'items' = '[]' then 'items'
  end;

  delivery := request ->> 'fulfillment' = 'delivery';
  if bad_field is null then
    bad_field := case
      when not delivery then
        case when coalesce(jsonb_typeof(request -> 'address'), 'null') <> 'null' then 'address' end
      when jsonb_typeof(request -> 'address') is distinct from 'object' then 'address'
      when jsonb_typeof(request -> 'address' -> 'cep') is distinct from 'string'
        or request -> 'address' ->> 'cep' !~ '^[0-9]{8}$' then 'address.cep'
      when not private.is_line(request -> 'address' -> 'street', 120, true) then 'address.street'
      when not private.is_line(request -> 'address' -> 'number', 10, true) then 'address.number'
      when not private.is_line(request -> 'address' -> 'neighborhood', 80, true) then 'address.neighborhood'
      when not private.is_line(request -> 'address' -> 'complement', 80, false) then 'address.complement'
      when not private.is_line(request -> 'address' -> 'reference', 120, false) then 'address.reference'
    end;
  end if;

  if bad_field is null and exists (
    select 1 from jsonb_array_elements(request -> 'items') as i (item)
    where jsonb_typeof(item) <> 'object'
      or jsonb_typeof(item -> 'product_id') is distinct from 'string'
      or not private.is_whole(item -> 'quantity', 1, 20)
      or not private.is_line(item -> 'note', 140, false)
      or coalesce(jsonb_typeof(item -> 'options'), 'array') <> 'array'
  ) then
    bad_field := 'items';
  end if;

  if bad_field is null and exists (
    select 1
    from jsonb_array_elements(request -> 'items') as i (item),
      jsonb_array_elements(coalesce(item -> 'options', '[]')) as o (chosen)
    where jsonb_typeof(chosen) <> 'object'
      or jsonb_typeof(chosen -> 'option_id') is distinct from 'string'
      or not private.is_whole(chosen -> 'quantity', 1)
  ) then
    bad_field := 'items.options';
  end if;

  if bad_field is null and exists (
    select 1
    from jsonb_array_elements(request -> 'items') with ordinality as i (item, position),
      jsonb_array_elements(coalesce(item -> 'options', '[]')) as o (chosen)
    group by position, (chosen ->> 'option_id')::uuid
    having count(*) > 1
  ) then
    bad_field := 'items.options';
  end if;

  if bad_field is not null then
    raise exception 'pedido malformado: %', bad_field using errcode = '22023';
  end if;

  items := request -> 'items';
  scheduled := (request ->> 'scheduled_for')::timestamptz;
  change := (request ->> 'change_for_cents')::numeric;
  select * into strict settings from public.restaurant_settings;

  -- As recusas, na ordem do contrato.
  if settings.operation_mode = 'closed' or scheduled is null and not private.is_open(at) then
    return jsonb_build_object('result', 'refused', 'reason', 'closed');
  end if;

  with item as (
    select position, (item ->> 'product_id')::uuid as product_id, coalesce(item -> 'options', '[]') as options
    from jsonb_array_elements(items) with ordinality as i (item, position)
  ),
  chosen as (
    select item.position, item.product_id, (o ->> 'option_id')::uuid as option_id, (o ->> 'quantity')::numeric as quantity
    from item, jsonb_array_elements(item.options) as o
  ),
  bad as (
    -- Fora do cardápio, esgotado ou combo incompleto.
    select position, product_id from item where not private.is_product_available(product_id)
    union all
    -- Opção que não é deste produto, esgotada ou repetida demais.
    select c.position, c.product_id from chosen as c
    where not exists (
      select 1 from public.product_options as o
      join public.product_option_group_links as l on l.group_id = o.group_id
      where o.id = c.option_id and l.product_id = c.product_id and o.is_available and c.quantity <= o.max_quantity
    )
    union all
    -- Grupo do produto com escolhas de menos (até nenhuma) ou de mais.
    select item.position, item.product_id
    from item
    join public.product_option_group_links as l on l.product_id = item.product_id
    join public.product_option_groups as g on g.id = l.group_id
    cross join lateral (
      select coalesce(sum(c.quantity), 0) as total
      from chosen as c
      join public.product_options as o on o.id = c.option_id
      where c.position = item.position and o.group_id = g.id
    ) as picked
    where picked.total not between g.min_select and g.max_select
  )
  select jsonb_agg(product_id order by position) into refused_products
  from (select product_id, min(position) as position from bad group by product_id) as first_time;

  if refused_products is not null then
    return jsonb_build_object('result', 'refused', 'reason', 'items', 'product_ids', refused_products);
  end if;

  -- Uma linha por item, com os preços de agora e as opções na ordem do cardápio.
  with priced as (
    select i.position, i.item, p.id as product_id, p.name, p.price_cents::bigint as price,
      -- Promoção: vale no início e já não vale no fim. Sem data, sem limite daquele lado.
      case when (p.promo_starts_at is null or p.promo_starts_at <= price_order.at)
          and (p.promo_ends_at is null or price_order.at < p.promo_ends_at)
        then greatest(0, p.price_cents - coalesce(p.promo_price_cents, p.price_cents))
        else 0
      end::bigint as unit_discount,
      (i.item ->> 'quantity')::numeric::integer as quantity,
      picked.options, picked.total as options_total
    from jsonb_array_elements(items) with ordinality as i (item, position)
    join public.products as p on p.id = (i.item ->> 'product_id')::uuid
    cross join lateral (
      select
        coalesce(jsonb_agg(
          jsonb_build_object(
            'option_id', o.id, 'group_name', g.name, 'kind', g.kind, 'name', o.name,
            'price_cents', o.price_cents, 'quantity', (c ->> 'quantity')::numeric::integer
          )
          order by l.sort_order, l.created_at, l.group_id, o.sort_order, o.created_at, o.id
        ), '[]') as options,
        coalesce(sum(o.price_cents * (c ->> 'quantity')::numeric::bigint), 0)::bigint as total
      from jsonb_array_elements(coalesce(i.item -> 'options', '[]')) as c
      join public.product_options as o on o.id = (c ->> 'option_id')::uuid
      join public.product_option_groups as g on g.id = o.group_id
      join public.product_option_group_links as l on l.group_id = g.id and l.product_id = p.id
    ) as picked
  )
  select
    jsonb_agg(
      jsonb_build_object(
        'product_id', product_id, 'name', name, 'unit_price_cents', price, 'unit_discount_cents', unit_discount,
        'quantity', quantity, 'note', private.clean_line(item ->> 'note'), 'options', options
      )
      order by position
    ),
    sum((price + options_total) * quantity),
    sum(unit_discount * quantity)
  into lines, subtotal, discount
  from priced;

  if delivery then
    select z.id, z.name, z.fee_cents, z.min_order_cents into zone_id, zone_name, zone_fee, zone_min
    from private.find_zone(request -> 'address' ->> 'cep', request -> 'address' ->> 'neighborhood') as z;
    if not found then
      return jsonb_build_object('result', 'refused', 'reason', 'not_served');
    end if;
    -- O mínimo é em produtos, já com desconto: a taxa não conta.
    if subtotal - discount < zone_min then
      return jsonb_build_object(
        'result', 'refused', 'reason', 'below_minimum', 'missing_cents', zone_min - (subtotal - discount)
      );
    end if;
    fee := zone_fee;
  end if;

  if not delivery and not settings.accepts_pickup then
    return jsonb_build_object('result', 'refused', 'reason', 'pickup');
  end if;

  if not (request ->> 'payment')::public.payment_method = any (settings.payments) then
    return jsonb_build_object('result', 'refused', 'reason', 'payment');
  end if;

  total := subtotal - discount + fee;
  -- 20000 é o LARGEST_NOTE_CENTS do checkout: troco desse tamanho é erro de digitação.
  if change < total or change - total >= 20000 then
    return jsonb_build_object('result', 'refused', 'reason', 'change', 'total_cents', total);
  end if;

  if scheduled is not null and not coalesce(
    settings.scheduling_enabled
      and scheduled > at
      and private.is_open(scheduled)
      -- Dias de calendário no fuso do restaurante, e não blocos de 24 horas.
      and (scheduled at time zone settings.time_zone)::date - (at at time zone settings.time_zone)::date
        <= settings.scheduling_max_days,
    false
  ) then
    return jsonb_build_object('result', 'refused', 'reason', 'schedule');
  end if;

  return jsonb_build_object(
    'result', 'ok',
    'subtotal_cents', subtotal, 'discount_cents', discount, 'delivery_fee_cents', fee, 'total_cents', total,
    -- Pagar certinho não precisa de troco.
    'change_for_cents', case when change > total then change::bigint end,
    'delivery_zone_id', zone_id,
    'delivery_zone_name', zone_name,
    'scheduled_for', scheduled,
    'lines', lines
  );
end $$;

create function private.place_order(request jsonb, at timestamptz) returns jsonb
language plpgsql volatile set search_path = ''
as $$
declare
  key uuid := (request ->> 'key')::uuid;
  existing record;
  priced jsonb;
  address jsonb;
  customer uuid;
  created record;
  clean_name text;
  clean_street text;
  clean_number text;
  clean_neighborhood text;
  clean_complement text;
  clean_reference text;
begin
  if key is null then
    raise exception 'pedido malformado: key' using errcode = '22023';
  end if;

  -- Uma chamada por chave de cada vez: a segunda espera e acha o pedido da primeira.
  perform pg_advisory_xact_lock(hashtextextended(key::text, 0));

  -- Antes de qualquer outra conferência: quem repete o envio recebe o mesmo pedido, mesmo que
  -- a loja já tenha fechado ou o cardápio tenha mudado.
  select o.number, o.public_token into existing from public.orders as o where o.idempotency_key = key;
  if found then
    return jsonb_build_object('result', 'existing', 'number', existing.number, 'public_token', existing.public_token);
  end if;

  priced := private.price_order(request, at);
  if priced ->> 'result' = 'refused' then
    return priced;
  end if;
  -- O total visto pelo cliente só serve para comparar: nada de fora é gravado.
  if (priced ->> 'total_cents')::numeric <> (request ->> 'seen_total_cents')::numeric then
    return jsonb_build_object('result', 'total_changed', 'total_cents', (priced -> 'total_cents'));
  end if;

  clean_name := private.clean_line(request ->> 'name');

  -- O `do update` não muda nada (o nome do cadastro é o primeiro), mas devolve o id e trava a
  -- linha: dois pedidos do mesmo telefone passam um de cada vez, e o endereço não duplica.
  insert into public.customers as c (name, phone) values (clean_name, request ->> 'phone')
  on conflict (phone) do update set phone = excluded.phone
  returning c.id into customer;

  if request ->> 'fulfillment' = 'delivery' then
    address := request -> 'address';
    clean_street := private.clean_line(address ->> 'street');
    clean_number := private.clean_line(address ->> 'number');
    clean_neighborhood := private.clean_line(address ->> 'neighborhood');
    clean_complement := private.clean_line(address ->> 'complement');
    clean_reference := private.clean_line(address ->> 'reference');

    insert into public.customer_addresses (customer_id, cep, street, number, neighborhood, complement, reference)
    select customer, address ->> 'cep', clean_street, clean_number, clean_neighborhood, clean_complement, clean_reference
    where not exists (
      select 1 from public.customer_addresses as a
      where a.customer_id = customer
        and (a.cep, a.street, a.number, a.neighborhood, a.complement, a.reference)
          is not distinct from
          (address ->> 'cep', clean_street, clean_number, clean_neighborhood, clean_complement, clean_reference)
    );
  end if;

  insert into public.orders as o (
    idempotency_key, customer_id, delivery_zone_id, customer_name, customer_phone, delivery_zone_name,
    address_cep, address_street, address_number, address_neighborhood, address_complement, address_reference,
    fulfillment, subtotal_cents, discount_cents, delivery_fee_cents, total_cents,
    payment_method, change_for_cents, scheduled_for
  ) values (
    key, customer, (priced ->> 'delivery_zone_id')::uuid, clean_name, request ->> 'phone',
    priced ->> 'delivery_zone_name',
    address ->> 'cep', clean_street, clean_number, clean_neighborhood, clean_complement, clean_reference,
    (request ->> 'fulfillment')::public.order_fulfillment,
    (priced ->> 'subtotal_cents')::integer, (priced ->> 'discount_cents')::integer,
    (priced ->> 'delivery_fee_cents')::integer, (priced ->> 'total_cents')::integer,
    (request ->> 'payment')::public.payment_method, (priced ->> 'change_for_cents')::integer,
    (priced ->> 'scheduled_for')::timestamptz
  )
  returning o.id, o.number, o.public_token into created;

  -- Itens e opções não têm coluna de ordem: o `created_at` avança um microssegundo por
  -- posição, para o painel não os mostrar embaralhados.
  with line as (
    select gen_random_uuid() as id, data, position
    from jsonb_array_elements(priced -> 'lines') with ordinality as l (data, position)
  ),
  items as (
    insert into public.order_items (
      id, order_id, product_id, name, unit_price_cents, unit_discount_cents, quantity, note, created_at
    )
    select id, created.id, (data ->> 'product_id')::uuid, data ->> 'name', (data ->> 'unit_price_cents')::integer,
      (data ->> 'unit_discount_cents')::integer, (data ->> 'quantity')::integer, data ->> 'note',
      now() + position * interval '1 microsecond'
    from line
  )
  insert into public.order_item_options (
    order_item_id, option_id, group_name, kind, name, price_cents, quantity, created_at
  )
  select line.id, (o.data ->> 'option_id')::uuid, o.data ->> 'group_name', (o.data ->> 'kind')::public.option_group_kind,
    o.data ->> 'name', (o.data ->> 'price_cents')::integer, (o.data ->> 'quantity')::integer,
    now() + o.position * interval '1 microsecond'
  from line, jsonb_array_elements(line.data -> 'options') with ordinality as o (data, position);

  return jsonb_build_object('result', 'created', 'number', created.number, 'public_token', created.public_token);
end $$;

-- `security definer` para a chave secreta continuar sem poder escrever direto nas tabelas:
-- nem um defeito do servidor grava um valor que não passou pela conferência.
create function public.create_order(request jsonb) returns jsonb
language sql volatile security definer set search_path = ''
as $$
  select private.place_order(request, now());
$$;
comment on function public.create_order(jsonb) is
  'Confere, calcula com os preços do banco e grava o pedido. A mesma chave devolve o mesmo pedido.';

grant execute on function public.create_order(jsonb) to service_role;
