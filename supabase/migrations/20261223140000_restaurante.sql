-- Restaurante: configurações (linha única), horários e regiões de entrega. O visitante
-- não lê o Pix; só o administrador escreve.

create type public.operation_mode as enum ('schedule', 'open', 'closed');
create type public.payment_method as enum ('pix', 'cash', 'card');

-- Funções dos checks, no padrão de private.is_picture_list: `case` e `coalesce` porque
-- um check deixaria passar o NULL.

-- Faixas {from, to} com 8 dígitos em texto. Chave a mais é erro de digitação.
create function private.is_cep_range_list(list jsonb) returns boolean
language sql immutable set search_path = ''
as $$
  select case
    when jsonb_typeof(list) is distinct from 'array' then false
    else not exists (
      select 1 from jsonb_array_elements(list) as item
      where not coalesce(
        case when jsonb_typeof(item) = 'object' then
          item - array['from', 'to'] = '{}'::jsonb
          and jsonb_typeof(item -> 'from') = 'string' and item ->> 'from' ~ '^[0-9]{8}$'
          and jsonb_typeof(item -> 'to') = 'string' and item ->> 'to' ~ '^[0-9]{8}$'
          and (item ->> 'from') collate "C" <= (item ->> 'to')
        end,
        false
      )
    )
  end;
$$;

create function private.is_neighborhood_list(list text[]) returns boolean
language sql immutable set search_path = ''
as $$
  select coalesce(
    cardinality(list) = 0
    or array_ndims(list) = 1
    and not exists (select 1 from unnest(list) as name where name is null or name !~ '\S'),
    false
  );
$$;

-- `count(distinct)` ignora nulos: nulo ou repetido deixam a contagem menor que o total.
create function private.is_payment_list(list public.payment_method[]) returns boolean
language sql immutable set search_path = ''
as $$
  select coalesce(
    array_ndims(list) = 1
    and cardinality(list) = (select count(distinct method) from unnest(list) as method),
    false
  );
$$;

-- O check roda com os direitos de quem grava.
grant execute on function
  private.is_cep_range_list(jsonb), private.is_neighborhood_list(text[]), private.is_payment_list(public.payment_method[])
  to authenticated;

create table public.restaurant_settings (
  id boolean primary key default true check (id),
  is_demo boolean not null default false,
  phone text check (phone ~ '\S'),
  whatsapp text check (whatsapp ~ '\S'),
  address text check (address ~ '\S'),
  pickup_minutes integer check (pickup_minutes > 0),
  -- Lista fechada: o Postgres aceita nomes que o `Intl` da loja recusa, e a entrega é
  -- por CEP, só no Brasil.
  time_zone text not null default 'America/Sao_Paulo' check (time_zone in (
    'America/Araguaina', 'America/Bahia', 'America/Belem', 'America/Boa_Vista', 'America/Campo_Grande',
    'America/Cuiaba', 'America/Eirunepe', 'America/Fortaleza', 'America/Maceio', 'America/Manaus',
    'America/Noronha', 'America/Porto_Velho', 'America/Recife', 'America/Rio_Branco', 'America/Santarem',
    'America/Sao_Paulo'
  )),
  operation_mode public.operation_mode not null default 'schedule',
  city_cep_ranges jsonb not null default '[]' check (private.is_cep_range_list(city_cep_ranges)),
  default_fee_cents integer not null default 0 check (default_fee_cents >= 0),
  default_min_order_cents integer not null default 0 check (default_min_order_cents >= 0),
  accepts_pickup boolean not null default true,
  payments public.payment_method[] not null default '{cash,card}' check (private.is_payment_list(payments)),
  pix_key text check (pix_key ~ '\S'),
  pix_name text check (pix_name ~ '\S'),
  pix_city text check (pix_city ~ '\S'),
  scheduling_enabled boolean not null default false,
  scheduling_max_days integer not null default 2 check (scheduling_max_days > 0),
  created_at timestamptz not null default now(),
  constraint restaurant_settings_pix_check
    check (not payments @> '{pix}' or is_demo or num_nonnulls(pix_key, pix_name, pix_city) = 3)
);
insert into public.restaurant_settings default values;

-- Fechar na hora de abrir ou antes significa que o turno termina no dia seguinte.
create table public.business_hours (
  id uuid primary key default gen_random_uuid(),
  weekday integer not null check (weekday between 0 and 6),
  opens_at time not null check (opens_at < '24:00' and extract(second from opens_at) = 0),
  closes_at time not null check (closes_at < '24:00' and extract(second from closes_at) = 0),
  created_at timestamptz not null default now(),
  unique (weekday, opens_at)
);

create table public.delivery_zones (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name ~ '\S'),
  neighborhoods text[] not null default '{}' check (private.is_neighborhood_list(neighborhoods)),
  cep_ranges jsonb not null default '[]' check (private.is_cep_range_list(cep_ranges)),
  fee_cents integer check (fee_cents >= 0),
  min_order_cents integer check (min_order_cents >= 0),
  eta_minutes integer check (eta_minutes > 0),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.restaurant_settings enable row level security;
alter table public.business_hours enable row level security;
alter table public.delivery_zones enable row level security;

-- Nada para o service_role. O visitante lê as configurações coluna a coluna, sem o Pix:
-- coluna nova só aparece para ele se entrar nesta lista.
grant select (
  id, is_demo, phone, whatsapp, address, pickup_minutes, time_zone, operation_mode, city_cep_ranges,
  default_fee_cents, default_min_order_cents, accepts_pickup, payments, scheduling_enabled,
  scheduling_max_days, created_at
) on public.restaurant_settings to anon;
grant select, update on public.restaurant_settings to authenticated;
grant select on public.business_hours, public.delivery_zones to anon;
grant select, insert, update, delete on public.business_hours, public.delivery_zones to authenticated;

-- A leitura pública das configurações é só do `anon`: administrador e conta comum são o
-- mesmo papel (`authenticated`), que lê todas as colunas, e a conta comum leria o Pix.
create policy restaurant_settings_public_reads on public.restaurant_settings
  for select to anon using (true);
create policy business_hours_public_reads on public.business_hours
  for select to anon, authenticated using (true);
create policy delivery_zones_public_reads on public.delivery_zones
  for select to anon, authenticated using (is_active);

create policy restaurant_settings_admin_all on public.restaurant_settings for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy business_hours_admin_all on public.business_hours for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy delivery_zones_admin_all on public.delivery_zones for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
