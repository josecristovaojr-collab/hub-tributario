-- Execute no SQL Editor do projeto Supabase do Hub.
create table if not exists public.hub_dados_privados (
  usuario uuid primary key references auth.users(id) on delete cascade,
  revisao bigint not null check (revisao >= 1),
  dados jsonb not null check (jsonb_typeof(dados) = 'object' and octet_length(dados::text) <= 4000000),
  alterado_em timestamptz not null default now()
);
alter table public.hub_dados_privados enable row level security;
revoke all on public.hub_dados_privados from anon, authenticated;
grant select, insert, update on public.hub_dados_privados to authenticated;
create policy hub_privado_leitura on public.hub_dados_privados for select to authenticated
  using (usuario = (select auth.uid()));
create policy hub_privado_insercao on public.hub_dados_privados for insert to authenticated
  with check (usuario = (select auth.uid()));
create policy hub_privado_alteracao on public.hub_dados_privados for update to authenticated
  using (usuario = (select auth.uid())) with check (usuario = (select auth.uid()));

create table if not exists public.hub_administradores (
  usuario uuid primary key references auth.users(id) on delete cascade
);
alter table public.hub_administradores enable row level security;
revoke all on public.hub_administradores from anon, authenticated;
grant select on public.hub_administradores to authenticated;
create policy hub_admin_identidade on public.hub_administradores for select to authenticated
  using (usuario = (select auth.uid()));
create or replace function public.hub_e_administrador()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.hub_administradores where usuario = (select auth.uid()));
$$;
revoke all on function public.hub_e_administrador() from public;
grant execute on function public.hub_e_administrador() to anon, authenticated;

create table if not exists public.hub_configuracoes (
  id bigint generated always as identity primary key,
  tipo text not null check (tipo in ('fonte', 'diretriz')),
  dados jsonb not null check (jsonb_typeof(dados) = 'object' and octet_length(dados::text) <= 16000),
  ativo boolean not null default false,
  criado_em timestamptz not null default now()
);
alter table public.hub_configuracoes enable row level security;
revoke all on public.hub_configuracoes from anon, authenticated;
grant select on public.hub_configuracoes to anon, authenticated;
grant insert, update on public.hub_configuracoes to authenticated;
create policy hub_config_leitura on public.hub_configuracoes for select
  using (ativo or (select public.hub_e_administrador()));
create policy hub_config_insercao on public.hub_configuracoes for insert to authenticated
  with check ((select public.hub_e_administrador()));
create policy hub_config_alteracao on public.hub_configuracoes for update to authenticated
  using ((select public.hub_e_administrador())) with check ((select public.hub_e_administrador()));
