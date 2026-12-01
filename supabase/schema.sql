-- =============================================================================
-- Tô Dentro do Limite — Schema Supabase (Tabelas, RLS e Storage Privado)
-- Execute este script no SQL Editor do seu projeto Supabase.
-- =============================================================================

-- 1. Tabela de recebimentos
create table if not exists public.recebimentos (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  amount numeric(12, 2) not null check (amount > 0),
  date date not null,
  payment_method text not null check (payment_method in ('pix', 'dinheiro', 'cartao', 'transferencia')),
  client text not null default '',
  service text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists idx_recebimentos_user_date
  on public.recebimentos (user_id, date desc);

-- 2. Tabela de compras com nota (NF-e / NFC-e)
create table if not exists public.notas (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  chave char(44) not null,
  qr_url text not null default '',
  decoded jsonb not null,
  amount numeric(12, 2) not null check (amount > 0),
  date date not null,
  category text not null check (category in ('material', 'produtos', 'transporte', 'equipamento', 'outro')),
  in_my_cpf_cnpj boolean not null default true,
  photo_path text,
  created_at timestamptz not null default now(),
  primary key (user_id, id),
  constraint notas_user_chave_unique unique (user_id, chave)
);

create index if not exists idx_notas_user_date
  on public.notas (user_id, date desc);

-- 3. Tabela de configurações, perfil e apelidos de CNPJ
create table if not exists public.config (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  profile jsonb not null default '{}'::jsonb,
  settings jsonb not null default '{}'::jsonb,
  supplier_aliases jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- =============================================================================
-- Row Level Security (RLS) nas três tabelas
-- Cada pessoa só acessa e altera os próprios registros (user_id = auth.uid())
-- =============================================================================

alter table public.recebimentos enable row level security;
alter table public.notas enable row level security;
alter table public.config enable row level security;

-- Políticas para recebimentos
drop policy if exists "recebimentos_select_own" on public.recebimentos;
create policy "recebimentos_select_own"
  on public.recebimentos for select
  using (user_id = auth.uid());

drop policy if exists "recebimentos_insert_own" on public.recebimentos;
create policy "recebimentos_insert_own"
  on public.recebimentos for insert
  with check (user_id = auth.uid());

drop policy if exists "recebimentos_update_own" on public.recebimentos;
create policy "recebimentos_update_own"
  on public.recebimentos for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "recebimentos_delete_own" on public.recebimentos;
create policy "recebimentos_delete_own"
  on public.recebimentos for delete
  using (user_id = auth.uid());

-- Políticas para notas
drop policy if exists "notas_select_own" on public.notas;
create policy "notas_select_own"
  on public.notas for select
  using (user_id = auth.uid());

drop policy if exists "notas_insert_own" on public.notas;
create policy "notas_insert_own"
  on public.notas for insert
  with check (user_id = auth.uid());

drop policy if exists "notas_update_own" on public.notas;
create policy "notas_update_own"
  on public.notas for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "notas_delete_own" on public.notas;
create policy "notas_delete_own"
  on public.notas for delete
  using (user_id = auth.uid());

-- Políticas para config
drop policy if exists "config_select_own" on public.config;
create policy "config_select_own"
  on public.config for select
  using (user_id = auth.uid());

drop policy if exists "config_insert_own" on public.config;
create policy "config_insert_own"
  on public.config for insert
  with check (user_id = auth.uid());

drop policy if exists "config_update_own" on public.config;
create policy "config_update_own"
  on public.config for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "config_delete_own" on public.config;
create policy "config_delete_own"
  on public.config for delete
  using (user_id = auth.uid());

-- =============================================================================
-- Supabase Storage: bucket privado "notas" (caminho {user_id}/{chave}.jpg)
-- =============================================================================

insert into storage.buckets (id, name, public)
values ('notas', 'notas', false)
on conflict (id) do update set public = false;

drop policy if exists "notas_storage_select_own" on storage.objects;
create policy "notas_storage_select_own"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'notas'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "notas_storage_insert_own" on storage.objects;
create policy "notas_storage_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'notas'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "notas_storage_update_own" on storage.objects;
create policy "notas_storage_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'notas'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'notas'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "notas_storage_delete_own" on storage.objects;
create policy "notas_storage_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'notas'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- =============================================================================
-- Função para permitir que a própria pessoa exclua sua conta e dados
-- =============================================================================

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Usuário não autenticado';
  end if;

  delete from public.recebimentos where user_id = uid;
  delete from public.notas where user_id = uid;
  delete from public.config where user_id = uid;
  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;
