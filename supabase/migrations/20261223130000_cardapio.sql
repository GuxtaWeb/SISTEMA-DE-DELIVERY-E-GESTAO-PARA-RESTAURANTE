-- Cardápio e banner: sete tabelas. O visitante só lê o que está no ar; só o administrador escreve.

create type public.scene_id as enum ('brasa', 'milho', 'couve', 'goiaba', 'acai', 'mare');
create type public.product_kind as enum ('simple', 'combo');
create type public.option_group_kind as enum ('size', 'extra', 'removal');

-- Funções dos checks. O `case` evita cast de jsonb com tipo errado, e o `coalesce`
-- evita o NULL, que um check deixaria passar.
create function private.is_slide_title(title text[]) returns boolean
language sql immutable set search_path = ''
as $$
  select coalesce(
    array_ndims(title) = 1
    and cardinality(title) <= 2
    and not exists (select 1 from unnest(title) as line where line is null or line !~ '\S' or line ~ '[\n\r]'),
    false
  );
$$;

-- Lista de fotos: {path, width, height, scale?, rotation?}. Chave a mais é erro de digitação.
-- As medidas têm o mesmo teto das colunas `integer` das outras fotos.
create function private.is_picture_list(list jsonb) returns boolean
language sql immutable set search_path = ''
as $$
  select case
    when jsonb_typeof(list) is distinct from 'array' then false
    else not exists (
      select 1 from jsonb_array_elements(list) as item
      where not coalesce(
        case when jsonb_typeof(item) = 'object' then
          item - array['path', 'width', 'height', 'scale', 'rotation'] = '{}'::jsonb
          and jsonb_typeof(item -> 'path') = 'string' and item ->> 'path' ~ '\S'
          and case when jsonb_typeof(item -> 'width') = 'number'
                then (item ->> 'width')::numeric between 1 and 2147483647 and (item ->> 'width')::numeric % 1 = 0 end
          and case when jsonb_typeof(item -> 'height') = 'number'
                then (item ->> 'height')::numeric between 1 and 2147483647 and (item ->> 'height')::numeric % 1 = 0 end
          and case when not item ? 'scale' then true
                when jsonb_typeof(item -> 'scale') = 'number' then (item ->> 'scale')::numeric > 0 end
          and (not item ? 'rotation' or jsonb_typeof(item -> 'rotation') = 'number')
        end,
        false
      )
    )
  end;
$$;

-- O check roda com os direitos de quem grava.
grant execute on function private.is_slide_title(text[]), private.is_picture_list(jsonb) to authenticated;

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (name ~ '\S'),
  description text not null check (description ~ '\S'),
  scene public.scene_id not null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete restrict,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (name ~ '\S'),
  description text not null check (description ~ '\S'),
  image_path text check (image_path ~ '\S'),
  image_width integer check (image_width > 0),
  image_height integer check (image_height > 0),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  is_available boolean not null default true,
  is_featured boolean not null default false,
  is_best_seller boolean not null default false,
  kind public.product_kind not null default 'simple',
  scene public.scene_id,
  price_cents integer not null check (price_cents > 0),
  promo_price_cents integer check (promo_price_cents > 0),
  promo_starts_at timestamptz,
  promo_ends_at timestamptz,
  badge text check (badge ~ '\S' and char_length(badge) <= 24),
  created_at timestamptz not null default now(),
  constraint products_image_check check (num_nonnulls(image_path, image_width, image_height) in (0, 3)),
  constraint products_promo_below_price_check check (promo_price_cents < price_cents),
  constraint products_promo_dates_check
    check (promo_price_cents is not null or num_nonnulls(promo_starts_at, promo_ends_at) = 0),
  constraint products_promo_period_check check (promo_ends_at > promo_starts_at)
);
create index on public.products (category_id, sort_order);

create table public.product_option_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name ~ '\S'),
  kind public.option_group_kind not null,
  min_select integer not null check (min_select >= 0),
  max_select integer not null check (max_select >= 1),
  created_at timestamptz not null default now(),
  constraint product_option_groups_select_range_check check (min_select <= max_select),
  constraint product_option_groups_size_check check (kind <> 'size' or (min_select = 1 and max_select = 1))
);

create table public.product_options (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.product_option_groups (id) on delete cascade,
  name text not null check (name ~ '\S'),
  price_cents integer not null check (price_cents >= 0),
  max_quantity integer not null default 1 check (max_quantity between 1 and 20),
  is_available boolean not null default true,
  image_path text check (image_path ~ '\S'),
  image_width integer check (image_width > 0),
  image_height integer check (image_height > 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint product_options_image_check check (num_nonnulls(image_path, image_width, image_height) in (0, 3))
);
create index on public.product_options (group_id, sort_order);

create table public.product_option_group_links (
  product_id uuid not null references public.products (id) on delete cascade,
  group_id uuid not null references public.product_option_groups (id) on delete restrict,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (product_id, group_id)
);
create index on public.product_option_group_links (group_id);

create table public.combo_items (
  combo_id uuid not null references public.products (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  quantity integer not null check (quantity between 1 and 20),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (combo_id, product_id),
  constraint combo_items_distinct_check check (combo_id <> product_id)
);
create index on public.combo_items (product_id);

create table public.featured_slides (
  id uuid primary key default gen_random_uuid(),
  scene public.scene_id not null,
  eyebrow text not null check (eyebrow ~ '\S'),
  title text[] not null check (private.is_slide_title(title)),
  description text not null check (description ~ '\S'),
  image_path text check (image_path ~ '\S'),
  image_width integer check (image_width > 0),
  image_height integer check (image_height > 0),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  product_id uuid references public.products (id) on delete set null,
  category_id uuid references public.categories (id) on delete set null,
  primary_label text not null check (primary_label ~ '\S'),
  secondary_label text check (secondary_label ~ '\S'),
  ingredients jsonb not null default '[]' check (private.is_picture_list(ingredients)),
  particles jsonb not null default '[]' check (private.is_picture_list(particles)),
  created_at timestamptz not null default now(),
  constraint featured_slides_image_check check (num_nonnulls(image_path, image_width, image_height) in (0, 3))
);
create index on public.featured_slides (product_id);
create index on public.featured_slides (category_id);

alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_option_groups enable row level security;
alter table public.product_options enable row level security;
alter table public.product_option_group_links enable row level security;
alter table public.combo_items enable row level security;
alter table public.featured_slides enable row level security;

-- Nada para o service_role: o cardápio não passa pela chave secreta.
grant select on
  public.categories, public.products, public.product_option_groups, public.product_options,
  public.product_option_group_links, public.combo_items, public.featured_slides
  to anon;
grant select, insert, update, delete on
  public.categories, public.products, public.product_option_groups, public.product_options,
  public.product_option_group_links, public.combo_items, public.featured_slides
  to authenticated;

-- Leitura pública. A RLS vale também dentro das subconsultas: a regra de "produto
-- visível" fica escrita uma vez só, em products_public_reads.
create policy categories_public_reads on public.categories
  for select to anon, authenticated using (is_active);
create policy products_public_reads on public.products
  for select to anon, authenticated
  using (is_active and category_id in (select id from public.categories where is_active));
create policy product_option_group_links_public_reads on public.product_option_group_links
  for select to anon, authenticated using (product_id in (select id from public.products));
create policy combo_items_public_reads on public.combo_items
  for select to anon, authenticated using (combo_id in (select id from public.products));
create policy product_option_groups_public_reads on public.product_option_groups
  for select to anon, authenticated using (id in (select group_id from public.product_option_group_links));
create policy product_options_public_reads on public.product_options
  for select to anon, authenticated using (group_id in (select id from public.product_option_groups));
create policy featured_slides_public_reads on public.featured_slides
  for select to anon, authenticated using (is_active);

create policy categories_admin_all on public.categories for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy products_admin_all on public.products for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy product_option_groups_admin_all on public.product_option_groups for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy product_options_admin_all on public.product_options for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy product_option_group_links_admin_all on public.product_option_group_links for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy combo_items_admin_all on public.combo_items for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy featured_slides_admin_all on public.featured_slides for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
