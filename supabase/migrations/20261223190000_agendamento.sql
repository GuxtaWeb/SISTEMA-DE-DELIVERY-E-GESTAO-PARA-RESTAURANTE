-- Agendamento: o horário marcado cai sempre dentro de um turno. Antes, em "sempre aberto",
-- `is_open` dizia sim para qualquer hora, e um pedido para as 4h da manhã passava. O botão
-- manual fala de agora, não de amanhã.

-- Igual a isInShift: só os turnos, no fuso do restaurante e ao minuto, sem olhar o botão.
create function private.is_in_shift(at timestamptz) returns boolean
language sql stable set search_path = ''
as $$
  select exists (
    select 1
    from public.restaurant_settings as s
    cross join lateral (select date_trunc('minute', at at time zone s.time_zone) as local) as clock
    join public.business_hours as h on
      -- Turno de hoje.
      h.weekday = extract(dow from clock.local)
        and h.opens_at <= clock.local::time
        and (h.closes_at <= h.opens_at or clock.local::time < h.closes_at)
      -- Ou o de ontem, que passou da meia-noite.
      or h.weekday = (extract(dow from clock.local)::integer + 6) % 7
        and h.closes_at <= h.opens_at
        and clock.local::time < h.closes_at
  );
$$;

-- Igual a getStoreStatus(...).isOpen.
create or replace function private.is_open(at timestamptz) returns boolean
language sql stable set search_path = ''
as $$
  select case s.operation_mode
    when 'open' then true
    when 'closed' then false
    else private.is_in_shift(at)
  end
  from public.restaurant_settings as s;
$$;

-- Em `price_order` muda uma palavra: a conferência do horário marcado. Trocar no texto que já
-- está no banco evita repetir aqui as 250 linhas dela. Quem for reescrever `price_order` precisa
-- levar esta troca junto; supabase/tests/agendamento.test.sql acusa se faltar.
do $$
declare
  definition text := pg_get_functiondef('private.price_order(jsonb,timestamptz)'::regprocedure);
  fixed text := replace(definition, 'private.is_open(scheduled)', 'private.is_in_shift(scheduled)');
begin
  if fixed = definition then
    raise exception 'price_order não tem mais a conferência que esta migration troca';
  end if;
  execute fixed;
end $$;
