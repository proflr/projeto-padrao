-- =============================================================================
-- Horaria — Etapa 1 (fundação)
-- Tabelas base, funções auxiliares, triggers e dados iniciais.
-- Executar no SQL Editor do Supabase ou via `supabase db push`.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Tipos
-- -----------------------------------------------------------------------------
create type public.user_role as enum ('admin', 'coordination', 'teacher', 'management');
create type public.profile_status as enum ('active', 'inactive');

-- -----------------------------------------------------------------------------
-- Perfis (espelho de auth.users)
-- -----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) between 2 and 200),
  email text not null,
  role public.user_role not null default 'teacher',
  status public.profile_status not null default 'active',
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index profiles_email_lower_idx on public.profiles (lower(email));
create index profiles_role_status_idx on public.profiles (role, status);

comment on table public.profiles is
  'Perfis de acesso vinculados a auth.users. O papel define capacidades na aplicação e na RLS.';

-- -----------------------------------------------------------------------------
-- Configuração institucional (linha única)
-- -----------------------------------------------------------------------------
create table public.school_settings (
  id smallint primary key default 1 check (id = 1),
  school_name text not null default 'Nova Escola'
    check (char_length(trim(school_name)) between 2 and 120),
  timezone text not null default 'America/Sao_Paulo',
  lesson_minutes smallint not null default 50
    check (lesson_minutes between 20 and 120),
  days_per_week smallint not null default 5
    check (days_per_week between 1 and 7),
  periods_per_day smallint not null default 9
    check (periods_per_day between 1 and 20),
  active_weekdays smallint[] not null default '{1,2,3,4,5}'
    check (
      cardinality(active_weekdays) = days_per_week
      and active_weekdays <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]
    ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.school_settings is
  'Configuração única da escola. Carga horária é sempre contada em períodos de aula (hora-aula).';

insert into public.school_settings (id) values (1)
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- Trilha de auditoria
-- -----------------------------------------------------------------------------
create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index audit_log_created_at_idx on public.audit_log (created_at desc);
create index audit_log_actor_idx on public.audit_log (actor_id);

comment on table public.audit_log is
  'Registro imutável de operações sensíveis: quem, o quê, quando e o que mudou.';

-- -----------------------------------------------------------------------------
-- updated_at
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger school_settings_set_updated_at
before update on public.school_settings
for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Criação automática de perfil ao criar usuário no Auth
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email, role)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      split_part(coalesce(new.email, 'usuario'), '@', 1)
    ),
    lower(coalesce(new.email, new.id::text || '@sem-email.local')),
    'teacher'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- Proteção de campos privilegiados do perfil
-- Usuários comuns só alteram nome e telefone do próprio perfil.
-- -----------------------------------------------------------------------------
create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  actor_role public.user_role;
begin
  -- Operações com service role não têm auth.uid(); são administrativas.
  if auth.uid() is null then
    return new;
  end if;

  actor_role := public.current_user_role();

  if actor_role = 'admin' then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.role is distinct from old.role
     or new.status is distinct from old.status
     or new.email is distinct from old.email then
    raise exception 'Somente administradores podem alterar papel, situação, e-mail ou identificador.';
  end if;

  return new;
end;
$$;

create trigger profiles_protect_fields
before update on public.profiles
for each row execute function public.protect_profile_fields();

-- -----------------------------------------------------------------------------
-- Proteção do último administrador ativo
-- -----------------------------------------------------------------------------
create or replace function public.protect_last_admin()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.role = 'admin'
     and old.status = 'active'
     and (new.role <> 'admin' or new.status <> 'active')
     and not exists (
       select 1
       from public.profiles p
       where p.role = 'admin'
         and p.status = 'active'
         and p.id <> old.id
     ) then
    raise exception 'Não é possível remover o último administrador ativo.';
  end if;

  return new;
end;
$$;

create trigger profiles_protect_last_admin
before update on public.profiles
for each row execute function public.protect_last_admin();

-- -----------------------------------------------------------------------------
-- Funções de autorização usadas pela RLS
-- security definer evita recursão de políticas ao consultar profiles.
-- -----------------------------------------------------------------------------
create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = auth.uid()
    and p.status = 'active'
$$;

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.status = 'active'
  )
$$;

create or replace function public.has_role(allowed public.user_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_user_role() = any (allowed), false)
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_role(array['admin']::public.user_role[])
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_role(array['admin', 'coordination']::public.user_role[])
$$;

revoke execute on function public.current_user_role() from anon;
revoke execute on function public.is_active_user() from anon;
revoke execute on function public.has_role(public.user_role[]) from anon;
revoke execute on function public.is_admin() from anon;
revoke execute on function public.is_staff() from anon;
