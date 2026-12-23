-- Pedidos e limite de tentativas. Só o administrador lê clientes e pedidos, e ninguém os
-- escreve pela API: o servidor grava na Fase 4.

create type public.order_status as enum ('pending', 'confirmed', 'preparing', 'ready', 'out', 'completed', 'cancelled');
create type public.order_fulfillment as enum ('delivery', 'pickup');
create type public.payment_status as enum ('pending', 'paid');

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name ~ '\S' and char_length(name) <= 80),
  phone text not null unique check (phone ~ '^[1-9]{2}(9[0-9]{8}|[2-5][0-9]{7})$'),
  created_at timestamptz not null default now()
);

create table public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id) on delete cascade,
  cep text not null check (cep ~ '^[0-9]{8}$'),
  street text not null check (street ~ '\S' and char_length(street) <= 120),
  number text not null check (number ~ '\S' and char_length(number) <= 10),
  neighborhood text not null check (neighborhood ~ '\S' and char_length(neighborhood) <= 80),
  complement text check (complement ~ '\S' and char_length(complement) <= 80),
  reference text check (reference ~ '\S' and char_length(reference) <= 120),
  created_at timestamptz not null default now()
);
create index on public.customer_addresses (customer_id);

-- Nome, telefone, região e endereço são cópias: o pedido não muda quando o cadastro muda.
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  number integer generated always as identity unique,
  public_token uuid not null unique default gen_random_uuid(),
  idempotency_key uuid not null unique,
  customer_id uuid references public.customers (id) on delete set null,
  delivery_zone_id uuid references public.delivery_zones (id) on delete set null,
  customer_name text not null check (customer_name ~ '\S' and char_length(customer_name) <= 80),
  customer_phone text not null check (customer_phone ~ '^[1-9]{2}(9[0-9]{8}|[2-5][0-9]{7})$'),
  delivery_zone_name text check (delivery_zone_name ~ '\S'),
  address_cep text check (address_cep ~ '^[0-9]{8}$'),
  address_street text check (address_street ~ '\S' and char_length(address_street) <= 120),
  address_number text check (address_number ~ '\S' and char_length(address_number) <= 10),
  address_neighborhood text check (address_neighborhood ~ '\S' and char_length(address_neighborhood) <= 80),
  address_complement text check (address_complement ~ '\S' and char_length(address_complement) <= 80),
  address_reference text check (address_reference ~ '\S' and char_length(address_reference) <= 120),
  fulfillment public.order_fulfillment not null,
  subtotal_cents integer not null check (subtotal_cents >= 0),
  discount_cents integer not null check (discount_cents >= 0),
  delivery_fee_cents integer not null check (delivery_fee_cents >= 0),
  total_cents integer not null check (total_cents >= 0),
  payment_method public.payment_method not null,
  payment_status public.payment_status not null default 'pending',
  change_for_cents integer check (change_for_cents >= 0),
  status public.order_status not null default 'pending',
  -- A etapa `pending` é o created_at.
  confirmed_at timestamptz,
  preparing_at timestamptz,
  ready_at timestamptz,
  out_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  scheduled_for timestamptz,
  created_at timestamptz not null default now(),
  constraint orders_total_check check (total_cents = subtotal_cents - discount_cents + delivery_fee_cents),
  constraint orders_discount_check check (discount_cents <= subtotal_cents),
  constraint orders_change_check
    check (change_for_cents is null or (payment_method = 'cash' and change_for_cents > total_cents)),
  -- O vínculo com a região pode faltar na entrega: ela pode ser apagada depois.
  constraint orders_fulfillment_check check (
    case fulfillment
      when 'delivery' then
        num_nulls(delivery_zone_name, address_cep, address_street, address_number, address_neighborhood) = 0
      else
        num_nonnulls(
          delivery_zone_id, delivery_zone_name, address_cep, address_street, address_number,
          address_neighborhood, address_complement, address_reference
        ) = 0 and delivery_fee_cents = 0
    end
  )
);
create index on public.orders (status, created_at);
create index on public.orders (completed_at);
create index on public.orders (customer_id);
create index on public.orders (delivery_zone_id);

-- unit_price_cents é o preço normal, sem as opções.
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  name text not null check (name ~ '\S'),
  unit_price_cents integer not null check (unit_price_cents >= 0),
  unit_discount_cents integer not null check (unit_discount_cents >= 0),
  quantity integer not null check (quantity between 1 and 20),
  note text check (note ~ '\S' and char_length(note) <= 140),
  created_at timestamptz not null default now(),
  constraint order_items_discount_check check (unit_discount_cents <= unit_price_cents)
);
create index on public.order_items (order_id);
create index on public.order_items (product_id);

create table public.order_item_options (
  id uuid primary key default gen_random_uuid(),
  order_item_id uuid not null references public.order_items (id) on delete cascade,
  option_id uuid references public.product_options (id) on delete set null,
  group_name text not null check (group_name ~ '\S'),
  kind public.option_group_kind not null,
  name text not null check (name ~ '\S'),
  price_cents integer not null check (price_cents >= 0),
  quantity integer not null check (quantity between 1 and 20),
  created_at timestamptz not null default now()
);
create index on public.order_item_options (order_item_id);
create index on public.order_item_options (option_id);

-- A chave é um resumo (64 letras hexadecimais): um IP não entra por engano.
create table public.rate_limits (
  key text not null check (key ~ '^[0-9a-f]{64}$'),
  window_start timestamptz not null,
  hits integer not null default 1 check (hits >= 1),
  created_at timestamptz not null default now(),
  -- Nesta ordem, o mesmo índice serve à limpeza por data.
  primary key (window_start, key)
);

-- TRUE: ainda pode seguir. Quem chama segue só com `true`, então erro ou nulo bloqueia.
create function public.hit_rate_limit(rate_key text, max_hits integer, window_seconds integer) returns boolean
language plpgsql volatile security invoker set search_path = ''
as $$
declare allowed boolean;
begin
  -- Teto de um dia, igual ao da limpeza: janela maior seria apagada ainda valendo.
  if coalesce(max_hits < 1 or window_seconds not between 1 and 86400, true) then
    raise exception 'parâmetros inválidos para o limite de tentativas' using errcode = '22023';
  end if;

  -- Não serve a janela desta chamada: apagaria janelas mais longas de outro uso, ainda valendo.
  delete from public.rate_limits where window_start < now() - interval '1 day';

  insert into public.rate_limits as r (key, window_start)
  values (rate_key, date_bin(make_interval(secs => window_seconds), now(), 'epoch'))
  on conflict (window_start, key) do update set hits = r.hits + 1
  returning r.hits <= max_hits into allowed;

  return allowed;
end $$;
comment on function public.hit_rate_limit(text, integer, integer) is
  'Conta uma tentativa e devolve TRUE enquanto a pessoa AINDA PODE seguir.';

alter table public.customers enable row level security;
alter table public.customer_addresses enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_item_options enable row level security;
alter table public.rate_limits enable row level security;

-- Nada para o service_role nestas cinco: a Fase 4 concede o que `create_order` precisar.
grant select on
  public.customers, public.customer_addresses, public.orders, public.order_items, public.order_item_options
  to authenticated;

create policy customers_admin_reads on public.customers
  for select to authenticated using ((select private.is_admin()));
create policy customer_addresses_admin_reads on public.customer_addresses
  for select to authenticated using ((select private.is_admin()));
create policy orders_admin_reads on public.orders
  for select to authenticated using ((select private.is_admin()));
create policy order_items_admin_reads on public.order_items
  for select to authenticated using ((select private.is_admin()));
create policy order_item_options_admin_reads on public.order_item_options
  for select to authenticated using ((select private.is_admin()));

-- O limite é só do servidor, que passa por cima da RLS: sem política.
grant select, insert, update, delete on public.rate_limits to service_role;
grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;
