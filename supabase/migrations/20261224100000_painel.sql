-- Banco do painel: as colunas que faltavam, o que o banco passa a recusar sozinho e as funções
-- que gravam em mais de uma tabela.

create type public.pix_key_type as enum ('cpf', 'cnpj', 'phone', 'email', 'random');

-- `private` não tem USAGE: uma função só alcança outra de lá com o corpo já interpretado
-- (`return` ou `begin atomic`), que guarda o OID em vez do nome.

-- Os dois verificadores, módulo 11, como em lib/pix/key.ts. Todos iguais passam na conta, mas
-- não existem.
create function private.has_check_digits(key text, max_weight integer) returns boolean
language sql immutable set search_path = ''
return key !~ '^(.)\1*$' and not exists (
  select 1
  from (values (length(key) - 2), (length(key) - 1)) as digit (size)
  cross join lateral (
    select sum((ascii(substr(key, i, 1)) - 48) * (((digit.size - i) % (max_weight - 1)) + 2)) % 11 as rest
    from generate_series(1, digit.size) as i
  ) as total
  where ascii(substr(key, digit.size + 1, 1)) - 48 <> case when total.rest < 2 then 0 else 11 - total.rest end
);

-- O formato canônico, o que normalizePixKey devolve: a loja lê a chave sem o tipo, e
-- "11900000083" seria lido como CPF, e não como telefone.
create function private.is_pix_key(kind public.pix_key_type, key text) returns boolean
language sql immutable set search_path = ''
return coalesce(case kind
  when 'cpf' then key collate "C" ~ '^[0-9]{11}$' and private.has_check_digits(key, 11)
  when 'cnpj' then key collate "C" ~ '^[0-9A-Z]{12}[0-9]{2}$' and private.has_check_digits(key, 9)
  when 'phone' then key collate "C" ~ '^\+55[1-9]{2}9[0-9]{8}$'
  when 'email' then char_length(key) <= 77
    and key collate "C" ~ '^[a-z0-9.!#$%&''*+/=?^_`{|}~-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$'
  when 'random' then key collate "C" ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
end, false);

-- Sem lista de caracteres: a loja codifica cada segmento. Só o que sairia da pasta.
create function private.is_photo_path(path text) returns boolean
language sql immutable set search_path = ''
return path <> '' and path !~ '[\\[:cntrl:]]' and not string_to_array(path, '/') && array['', '.', '..'];

-- O formato da lista é do check que já existe; aqui, só os caminhos.
create function private.has_safe_paths(list jsonb) returns boolean
language sql immutable set search_path = ''
return not exists (
  select 1 from jsonb_array_elements(case when jsonb_typeof(list) = 'array' then list else '[]' end) as item
  where not private.is_photo_path(item ->> 'path')
);

-- Os minutos da semana que o turno ocupa. Fechar na hora de abrir ou antes é no dia seguinte, e
-- o que passa do fim de sábado volta para o começo de domingo.
create function private.shift_minutes(weekday integer, opens_at time, closes_at time) returns int4multirange
language sql immutable set search_path = ''
return (
  select case
    when stop <= 10080 then int4multirange(int4range(start, stop))
    else int4multirange(int4range(start, 10080), int4range(0, stop - 10080))
  end
  from (
    select weekday * 1440 + opens as start,
      weekday * 1440 + closes + case when closes <= opens then 1440 else 0 end as stop
    from (
      select (extract(epoch from opens_at) / 60)::integer as opens,
        (extract(epoch from closes_at) / 60)::integer as closes
    ) as minutes
  ) as week
);

-- Check e índice rodam com os direitos de quem grava.
grant execute on function
  private.has_check_digits(text, integer), private.is_pix_key(public.pix_key_type, text), private.is_photo_path(text),
  private.has_safe_paths(jsonb), private.shift_minutes(integer, time, time)
  to authenticated;

alter table public.restaurant_settings
  add column name text check (name ~ '\S'),
  add column description text check (description ~ '\S'),
  add column logo_path text check (logo_path ~ '\S'),
  add column logo_width integer check (logo_width > 0),
  add column logo_height integer check (logo_height > 0),
  add column pix_key_type public.pix_key_type,
  add constraint restaurant_settings_logo_check check (num_nonnulls(logo_path, logo_width, logo_height) in (0, 3)),
  add constraint restaurant_settings_logo_path_safe_check check (private.is_photo_path(logo_path)),
  -- Sem tipo, a chave que já existe fica como está.
  add constraint restaurant_settings_pix_key_type_check
    check (pix_key_type is null or private.is_pix_key(pix_key_type, pix_key));

-- `pix_key_type` fica de fora: o visitante não lê nada do Pix.
grant select (name, description, logo_path, logo_width, logo_height) on public.restaurant_settings to anon;

-- Os nomes vêm depois de `..._image_path_check`: o texto em branco continua acusado por ele.
alter table public.products
  add constraint products_image_path_safe_check check (private.is_photo_path(image_path));
alter table public.product_options
  add constraint product_options_image_path_safe_check check (private.is_photo_path(image_path));
alter table public.featured_slides
  add constraint featured_slides_image_path_safe_check check (private.is_photo_path(image_path)),
  add constraint featured_slides_ingredients_safe_check check (private.has_safe_paths(ingredients)),
  add constraint featured_slides_particles_safe_check check (private.has_safe_paths(particles));

-- Constraint, e não conferência antes de gravar: não tem corrida.
alter table public.business_hours
  add constraint business_hours_overlap_excl
  exclude using gist (private.shift_minutes(weekday, opens_at, closes_at) with &&);

-- Combo dentro de combo. A linha do produto é travada para o tipo não mudar no meio.
create function private.check_combo_item() returns trigger
language plpgsql set search_path = ''
as $$
declare
  item_kind public.product_kind;
begin
  select p.kind into item_kind from public.products as p where p.id = new.product_id for share;
  -- O combo dentro de si mesmo fica para combo_items_distinct_check.
  if item_kind = 'combo' and new.product_id <> new.combo_id then
    raise exception 'um combo não pode ser item de outro combo' using errcode = '23514';
  end if;
  return new;
end $$;

create trigger combo_items_no_nested_combo
  before insert or update of product_id on public.combo_items
  for each row execute function private.check_combo_item();

-- O update já travou a linha: quem estava incluindo o produto num combo termina antes.
create function private.check_new_combo() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if exists (select 1 from public.combo_items as i where i.product_id = new.id) then
    raise exception 'este produto é item de um combo e não pode virar combo' using errcode = '23514';
  end if;
  return new;
end $$;

create trigger products_no_nested_combo
  before update of kind on public.products
  for each row when (new.kind = 'combo' and old.kind <> 'combo')
  execute function private.check_new_combo();

-- As funções do painel. Cada pública é uma casca de corpo interpretado, que confere quem chama
-- e o formato antes de gravar. Tudo roda com os direitos e a RLS de quem chama.

-- Por `profiles`: private.is_admin() não é alcançável daqui, e o administrador lê o próprio.
-- Sem isto, a RLS só não mostraria linhas, e gravar "nada" pareceria dar certo.
create function private.require_admin() returns void
language plpgsql set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles as p where p.id = auth.uid() and p.role = 'admin') then
    raise exception 'só para o administrador' using errcode = '42501';
  end if;
end $$;

-- Chave que falta também é recusada: esquecer `promo_price_cents` apagaria a promoção.
create function private.require_objects(list jsonb, field text, required text[], optional text[]) returns void
language plpgsql set search_path = ''
as $$
declare
  item jsonb;
  wrong text;
begin
  if jsonb_typeof(list) is distinct from 'array' then
    raise exception '% precisa ser uma lista', field using errcode = '22023';
  end if;
  for item in select value from jsonb_array_elements(list) loop
    if jsonb_typeof(item) is distinct from 'object' then
      raise exception '% precisa ser um objeto', field using errcode = '22023';
    end if;
    select key into wrong from unnest(required) as key where not item ? key limit 1;
    if found then
      raise exception 'falta o campo % em %', wrong, field using errcode = '22023';
    end if;
    select key into wrong from jsonb_object_keys(item) as key where key <> all (required || optional) limit 1;
    if found then
      raise exception 'campo desconhecido em %: %', field, wrong using errcode = '22023';
    end if;
  end loop;
end $$;

-- O que produto e combo têm em comum.
create function private.product_keys() returns text[]
language sql immutable set search_path = ''
return array['category_id', 'slug', 'name', 'description', 'image_path', 'image_width', 'image_height', 'is_active',
  'is_available', 'is_featured', 'is_best_seller', 'scene', 'price_cents', 'promo_price_cents', 'promo_starts_at',
  'promo_ends_at', 'badge'];

-- Produto e combo: a mesma linha de `products`, e cada um com as suas filhas.
create function private.save_menu_product(product jsonb, expected public.product_kind) returns uuid
language plpgsql volatile set search_path = ''
as $$
declare
  typed public.products;
  saved uuid;
  group_ids uuid[];
  item_ids uuid[];
begin
  if product ? 'kind' and product ->> 'kind' is distinct from expected::text then
    raise exception 'kind precisa ser %', expected using errcode = '22023';
  end if;
  typed := jsonb_populate_record(null::public.products, product);

  if expected = 'simple' then
    if jsonb_typeof(product -> 'group_ids') is distinct from 'array' then
      raise exception 'group_ids precisa ser uma lista' using errcode = '22023';
    end if;
    select coalesce(array_agg(e.value::uuid order by e.position), '{}') into group_ids
    from jsonb_array_elements_text(product -> 'group_ids') with ordinality as e (value, position);
    -- `count(distinct)` ignora nulos: nulo ou repetido deixam a contagem menor.
    if cardinality(group_ids) <> (select count(distinct id) from unnest(group_ids) as id) then
      raise exception 'group_ids tem item repetido ou vazio' using errcode = '22023';
    end if;
  else
    select coalesce(array_agg((e.value ->> 'product_id')::uuid), '{}') into item_ids
    from jsonb_array_elements(product -> 'items') as e;
    if cardinality(item_ids) = 0 then
      raise exception 'items precisa de ao menos um produto' using errcode = '22023';
    end if;
    if exists (select 1 from unnest(item_ids) as id where id is not null group by id having count(*) > 1) then
      raise exception 'items repete um produto' using errcode = '22023';
    end if;
    -- O combo e os itens, na ordem de id, como em save_sort_order: sem deadlock.
    perform 1 from public.products as p
    where p.id = any (item_ids || typed.id) order by p.id for no key update;
  end if;

  -- A gravação da linha principal trava o cadastro antes de mexer nas filhas: duas ao mesmo
  -- tempo passam uma de cada vez.
  if typed.id is null then
    insert into public.products (
      category_id, slug, name, description, image_path, image_width, image_height, sort_order, is_active,
      is_available, is_featured, is_best_seller, kind, scene, price_cents, promo_price_cents, promo_starts_at,
      promo_ends_at, badge
    ) values (
      typed.category_id, typed.slug, typed.name, typed.description, typed.image_path, typed.image_width,
      typed.image_height,
      coalesce(typed.sort_order, (select coalesce(max(p.sort_order) + 1, 0) from public.products as p)),
      typed.is_active, typed.is_available, typed.is_featured, typed.is_best_seller, expected, typed.scene,
      typed.price_cents, typed.promo_price_cents, typed.promo_starts_at, typed.promo_ends_at, typed.badge
    ) returning id into saved;
  else
    update public.products as p set
      (category_id, slug, name, description, image_path, image_width, image_height, sort_order, is_active,
       is_available, is_featured, is_best_seller, scene, price_cents, promo_price_cents, promo_starts_at,
       promo_ends_at, badge)
      = (typed.category_id, typed.slug, typed.name, typed.description, typed.image_path, typed.image_width,
       typed.image_height, coalesce(typed.sort_order, p.sort_order), typed.is_active, typed.is_available,
       typed.is_featured, typed.is_best_seller, typed.scene, typed.price_cents, typed.promo_price_cents,
       typed.promo_starts_at, typed.promo_ends_at, typed.badge)
    where p.id = typed.id and p.kind = expected
    returning p.id into saved;
    if not found then
      raise exception '% inexistente', case expected when 'combo' then 'combo' else 'produto' end
        using errcode = 'P0002';
    end if;
  end if;

  if expected = 'simple' then
    delete from public.product_option_group_links as l where l.product_id = saved;
    insert into public.product_option_group_links (product_id, group_id, sort_order)
    select saved, g.id, g.position - 1 from unnest(group_ids) with ordinality as g (id, position);
  else
    delete from public.combo_items as i where i.combo_id = saved;
    insert into public.combo_items (combo_id, product_id, quantity, sort_order)
    select saved, (e.value ->> 'product_id')::uuid, (e.value ->> 'quantity')::integer, e.position - 1
    from jsonb_array_elements(product -> 'items') with ordinality as e (value, position);
  end if;

  return saved;
end $$;

create function private.write_option_group(option_group jsonb) returns uuid
language plpgsql volatile set search_path = ''
as $$
declare
  typed public.product_option_groups;
  saved uuid;
  kept uuid[];
  item record;
  choice public.product_options;
begin
  typed := jsonb_populate_record(null::public.product_option_groups, option_group);
  if jsonb_array_length(option_group -> 'options') = 0 then
    raise exception 'options precisa de ao menos uma opção' using errcode = '22023';
  end if;
  select coalesce(array_agg((e.value ->> 'id')::uuid) filter (where e.value ->> 'id' is not null), '{}') into kept
  from jsonb_array_elements(option_group -> 'options') as e;
  if cardinality(kept) <> (select count(distinct id) from unnest(kept) as id) then
    raise exception 'options repete uma opção' using errcode = '22023';
  end if;

  if typed.id is null then
    insert into public.product_option_groups (name, kind, min_select, max_select)
    values (typed.name, typed.kind, typed.min_select, typed.max_select)
    returning id into saved;
  else
    -- Também trava o grupo antes de mexer nas opções.
    update public.product_option_groups as g
    set (name, kind, min_select, max_select) = (typed.name, typed.kind, typed.min_select, typed.max_select)
    where g.id = typed.id
    returning g.id into saved;
    if not found then
      raise exception 'grupo inexistente' using errcode = 'P0002';
    end if;
  end if;

  if exists (
    select 1 from unnest(kept) as k (id)
    where not exists (select 1 from public.product_options as o where o.id = k.id and o.group_id = saved)
  ) then
    raise exception 'opção que não é deste grupo' using errcode = 'P0002';
  end if;

  delete from public.product_options as o where o.group_id = saved and o.id <> all (kept);

  -- A opção mantida conserva o id: os pedidos apontam para ela.
  for item in
    select e.value, e.position - 1 as position
    from jsonb_array_elements(option_group -> 'options') with ordinality as e (value, position)
  loop
    choice := jsonb_populate_record(null::public.product_options, item.value);
    if choice.id is null then
      insert into public.product_options (
        group_id, name, price_cents, max_quantity, is_available, image_path, image_width, image_height, sort_order
      ) values (
        saved, choice.name, choice.price_cents, choice.max_quantity, choice.is_available, choice.image_path,
        choice.image_width, choice.image_height, item.position
      );
    else
      update public.product_options as o set
        (name, price_cents, max_quantity, is_available, image_path, image_width, image_height, sort_order)
        = (choice.name, choice.price_cents, choice.max_quantity, choice.is_available, choice.image_path,
          choice.image_width, choice.image_height, item.position)
      where o.id = choice.id;
    end if;
  end loop;

  return saved;
end $$;

create function private.write_business_hours(shifts jsonb) returns void
language plpgsql volatile set search_path = ''
as $$
begin
  -- Sem esta trava, duas gravações ao mesmo tempo somariam as duas semanas.
  perform 1 from public.restaurant_settings as s for update;
  -- Com `where`: a API recusa apagar sem filtro.
  delete from public.business_hours as h where h.id is not null;
  insert into public.business_hours (weekday, opens_at, closes_at)
  select s.weekday, s.opens_at, s.closes_at
  from jsonb_populate_recordset(null::public.business_hours, shifts) as s;
end $$;

create function private.write_sort_order(target text, ids uuid[]) returns void
language plpgsql volatile set search_path = ''
as $$
declare
  locked bigint;
begin
  if coalesce(target not in ('categories', 'products', 'delivery_zones', 'featured_slides'), true) then
    raise exception 'target inválido' using errcode = '22023';
  end if;
  if ids is null or cardinality(ids) <> (select count(distinct id) from unnest(ids) as id) then
    raise exception 'ids tem item repetido ou vazio' using errcode = '22023';
  end if;

  -- Travar na ordem de id evita o deadlock de duas ordenações ao mesmo tempo.
  execute format(
    'select count(*) from (select 1 from public.%I where id = any ($1) order by id for no key update) as found_rows',
    target
  ) into locked using ids;
  if locked <> cardinality(ids) then
    raise exception 'ids tem item inexistente' using errcode = 'P0002';
  end if;

  execute format(
    'update public.%I as t set sort_order = s.position - 1
     from unnest($1) with ordinality as s (id, position) where t.id = s.id',
    target
  ) using ids;
end $$;

create function public.save_product(product jsonb) returns uuid
language sql volatile security invoker set search_path = ''
begin atomic
  select private.require_admin();
  select private.require_objects(
    jsonb_build_array(product), 'product', private.product_keys() || '{group_ids}'::text[], '{id,sort_order,kind}'
  );
  select private.save_menu_product(product, 'simple');
end;
comment on function public.save_product(jsonb) is
  'Cria (sem id) ou edita um produto, só para o administrador. Recebe os campos de products e group_ids na ordem.';

create function public.save_combo(combo jsonb) returns uuid
language sql volatile security invoker set search_path = ''
begin atomic
  select private.require_admin();
  select private.require_objects(
    jsonb_build_array(combo), 'combo', private.product_keys() || '{items}'::text[], '{id,sort_order,kind}'
  );
  select private.require_objects(combo -> 'items', 'items', '{product_id,quantity}', '{}');
  select private.save_menu_product(combo, 'combo');
end;
comment on function public.save_combo(jsonb) is
  'Cria (sem id) ou edita um combo, só para o administrador. Recebe os campos de products e items [{product_id, quantity}] na ordem.';

create function public.save_option_group(option_group jsonb) returns uuid
language sql volatile security invoker set search_path = ''
begin atomic
  select private.require_admin();
  select private.require_objects(
    jsonb_build_array(option_group), 'option_group', '{name,kind,min_select,max_select,options}', '{id}'
  );
  select private.require_objects(
    option_group -> 'options', 'options',
    '{name,price_cents,max_quantity,is_available,image_path,image_width,image_height}', '{id}'
  );
  select private.write_option_group(option_group);
end;
comment on function public.save_option_group(jsonb) is
  'Cria (sem id) ou edita um grupo de opções, só para o administrador. Recebe name, kind, min_select, max_select e options na ordem; a opção que não vier é apagada.';

create function public.save_business_hours(shifts jsonb) returns void
language sql volatile security invoker set search_path = ''
begin atomic
  select private.require_admin();
  select private.require_objects(shifts, 'shifts', '{weekday,opens_at,closes_at}', '{}');
  select private.write_business_hours(shifts);
end;
comment on function public.save_business_hours(jsonb) is
  'Troca os horários, só para o administrador. Recebe a semana inteira: [{weekday, opens_at, closes_at}].';

create function public.save_sort_order(target text, ids uuid[]) returns void
language sql volatile security invoker set search_path = ''
begin atomic
  select private.require_admin();
  select private.write_sort_order(target, ids);
end;
comment on function public.save_sort_order(text, uuid[]) is
  'Grava a ordem, só para o administrador. Recebe target (categories, products, delivery_zones ou featured_slides) e os ids na ordem.';

-- O execute é conferido em cada chamada, mesmo sem USAGE no esquema.
grant execute on function
  private.require_admin(), private.require_objects(jsonb, text, text[], text[]), private.product_keys(),
  private.save_menu_product(jsonb, public.product_kind), private.write_option_group(jsonb),
  private.write_business_hours(jsonb), private.write_sort_order(text, uuid[])
  to authenticated;
grant execute on function
  public.save_product(jsonb), public.save_combo(jsonb), public.save_option_group(jsonb),
  public.save_business_hours(jsonb), public.save_sort_order(text, uuid[])
  to authenticated;
