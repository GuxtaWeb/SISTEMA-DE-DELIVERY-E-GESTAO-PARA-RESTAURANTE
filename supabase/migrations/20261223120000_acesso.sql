-- Acesso: tudo nasce fechado em `public`, e o banco sabe quem é administrador.

-- Fecha o que já existe.
revoke all on all tables in schema public from anon, authenticated, service_role;
revoke all on all sequences in schema public from anon, authenticated, service_role;
revoke all on all routines in schema public from public, anon, authenticated, service_role;

-- Fecha o que o `postgres` ainda vai criar.
alter default privileges in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges in schema public revoke all on sequences from anon, authenticated, service_role;
alter default privileges in schema public revoke all on functions from anon, authenticated, service_role;
-- O execute de PUBLIC só sai no privilégio padrão global (sem `in schema`).
alter default privileges revoke execute on functions from public;
-- Os padrões do `supabase_admin` não podem ser mudados pelo `postgres`:
-- por isso todo objeto de `public` nasce em migration, com dono `postgres`.

-- Receita para as próximas tabelas, na mesma migration:
--   1. alter table ... enable row level security;
--   2. grant só do que cada papel precisa;
--   3. políticas de administrador: to authenticated using ((select private.is_admin())).

-- Fora da API: nenhum papel dela tem USAGE neste esquema.
create schema private;

create type public.user_role as enum ('none', 'admin');

-- Conta sem linha aqui é conta comum: não precisa de trigger em auth.users.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'none',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

grant select on public.profiles to authenticated;
-- Só o servidor (chave secreta) escreve; apagar, só junto com a conta.
grant select, insert, update on public.profiles to service_role;

-- Sem chamar is_admin(): o administrador lê o próprio, e os demais não veem nada.
create policy profiles_admin_reads_own on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) and role = 'admin');

-- `security definer` para ler profiles de dentro das políticas de outras tabelas.
-- O papel é lido do banco, nunca do token: quem o perde, perde o acesso na hora.
create function private.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where profiles.id = auth.uid() and profiles.role = 'admin'::public.user_role
  );
$$;

-- A política guarda a função por OID: basta o execute, sem USAGE no esquema.
grant execute on function private.is_admin() to authenticated;
