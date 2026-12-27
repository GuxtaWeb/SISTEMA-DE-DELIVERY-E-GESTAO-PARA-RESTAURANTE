-- Financeiro: as despesas e as somas do período. Só para o administrador.

create type public.expense_category as enum
  ('ingredients', 'packaging', 'staff', 'rent', 'energy', 'water', 'marketing', 'other');

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name ~ '\S' and char_length(name) <= 80),
  category public.expense_category not null,
  amount_cents integer not null check (amount_cents > 0),
  -- O dia do gasto, sem hora nem fuso.
  spent_on date not null check (spent_on between '2000-01-01' and '2099-12-31'),
  description text check (description ~ '\S' and char_length(description) <= 500),
  created_at timestamptz not null default now()
);
create index on public.expenses (spent_on);
create index on public.orders (cancelled_at);

alter table public.expenses enable row level security;
grant select, insert, update, delete on public.expenses to authenticated;
create policy expenses_admin_all on public.expenses
  for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create function private.require_step(step text) returns void
language plpgsql immutable set search_path = ''
as $$
begin
  if step is null or step not in ('day', 'week', 'month') then
    raise exception 'o passo é day, week ou month' using errcode = '22023';
  end if;
end $$;

-- As mesmas somas de `sumFinance`, em lib/calculations/finance.ts: um teste confere uma com a outra.
create function public.financial_summary(from_day date, to_day date, step text) returns jsonb
language sql stable security invoker set search_path = ''
begin atomic
  select private.require_admin();
  select private.require_period(from_day, to_day);
  select private.require_step(financial_summary.step);

  with period as (
    select
      z.tz,
      -- Os instantes, e não a coluna convertida: assim os índices das datas servem.
      from_day::timestamp at time zone z.tz as starts_at,
      (to_day + 1)::timestamp at time zone z.tz as ends_at
    from (
      select coalesce((select s.time_zone from public.restaurant_settings as s), 'America/Sao_Paulo') as tz
    ) as z
  ), sold as (
    select
      date_trunc(financial_summary.step, o.completed_at at time zone (select p.tz from period as p)) as slot,
      o.subtotal_cents, o.discount_cents, o.delivery_fee_cents, o.total_cents, o.payment_method
    from public.orders as o
    where o.status = 'completed'
      and o.completed_at >= (select p.starts_at from period as p)
      and o.completed_at < (select p.ends_at from period as p)
  ), spent as (
    select date_trunc(financial_summary.step, e.spent_on::timestamp) as slot, e.category, e.amount_cents
    from public.expenses as e
    where e.spent_on between from_day and to_day
  ), moves as (
    -- Uma linha por venda ou despesa. Um join entre as duas multiplicaria os valores.
    select s.slot, 1 as orders, s.subtotal_cents, s.discount_cents, s.delivery_fee_cents, 0 as expense_cents
    from sold as s
    union all
    select s.slot, 0, 0, 0, 0, s.amount_cents from spent as s
  ), points as (
    -- Série em hora local, sem fuso; a primeira semana e o primeiro mês podem começar antes do período.
    select
      g.slot,
      coalesce(sum(m.orders), 0)::bigint as orders,
      coalesce(sum(m.subtotal_cents), 0)::bigint as gross_cents,
      coalesce(sum(m.discount_cents), 0)::bigint as discount_cents,
      coalesce(sum(m.delivery_fee_cents), 0)::bigint as delivery_fee_cents,
      coalesce(sum(m.expense_cents), 0)::bigint as expense_cents
    from generate_series(
      date_trunc(financial_summary.step, from_day::timestamp),
      to_day::timestamp,
      ('1 ' || financial_summary.step)::interval
    ) as g (slot)
    left join moves as m on m.slot = g.slot
    group by g.slot
  )
  select jsonb_build_object(
    'completed_orders', coalesce(sum(m.orders), 0),
    'cancelled_orders', (
      select count(*) from public.orders as o
      where o.status = 'cancelled'
        and o.cancelled_at >= (select p.starts_at from period as p)
        and o.cancelled_at < (select p.ends_at from period as p)
    ),
    'gross_cents', coalesce(sum(m.subtotal_cents), 0),
    'discount_cents', coalesce(sum(m.discount_cents), 0),
    'delivery_fee_cents', coalesce(sum(m.delivery_fee_cents), 0),
    'expense_cents', coalesce(sum(m.expense_cents), 0),
    'points', (
      select jsonb_agg(jsonb_build_object(
          'at', to_char(q.slot, case financial_summary.step when 'month' then 'YYYY-MM' else 'YYYY-MM-DD' end),
          'orders', q.orders, 'gross_cents', q.gross_cents, 'discount_cents', q.discount_cents,
          'delivery_fee_cents', q.delivery_fee_cents, 'expense_cents', q.expense_cents
        ) order by q.slot)
      from points as q
    ),
    'payments', coalesce((
      select jsonb_agg(to_jsonb(r) order by r.total_cents desc, r.method)
      from (
        select s.payment_method as method, count(*) as orders, sum(s.total_cents) as total_cents
        from sold as s group by s.payment_method
      ) as r
    ), '[]'),
    'categories', coalesce((
      select jsonb_agg(to_jsonb(r) order by r.amount_cents desc, r.category)
      from (select s.category, sum(s.amount_cents) as amount_cents from spent as s group by s.category) as r
    ), '[]')
  )
  from moves as m;
end;
comment on function public.financial_summary(date, date, text) is
  'Somas do financeiro entre os dois dias (inclusive), no fuso do restaurante, por day, week ou month, só para o administrador. Venda conta quando concluída; payments inclui a taxa de entrega.';

revoke execute on function private.require_step(text), public.financial_summary(date, date, text) from public, anon;
-- O execute é conferido em cada chamada, mesmo sem USAGE no esquema.
grant execute on function private.require_step(text), public.financial_summary(date, date, text) to authenticated;
