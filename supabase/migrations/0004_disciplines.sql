-- =============================================================================
-- Horaria — Disciplinas (Etapa 2)
--
-- A carga horária de uma disciplina varia por turma: o valor autoritativo fica
-- na grade semanal de cada turma (class_disciplines, na próxima migração).
-- `default_weekly_periods` é apenas uma referência para agilizar o cadastro.
-- =============================================================================

create type public.entity_status as enum ('active', 'inactive');

create table public.disciplines (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  short_name text not null,
  color_key text not null default 'brand',
  default_weekly_periods smallint,
  allows_consecutive boolean not null default true,
  requires_environment boolean not null default false,
  pedagogical_notes text,
  status public.entity_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint disciplines_name_length
    check (char_length(btrim(name)) between 2 and 80),
  constraint disciplines_short_name_length
    check (char_length(btrim(short_name)) between 1 and 12),
  constraint disciplines_default_periods_range
    check (default_weekly_periods is null or default_weekly_periods between 1 and 60),
  constraint disciplines_color_key_allowed
    check (
      color_key in (
        'brand', 'violet', 'sky', 'emerald', 'amber',
        'rose', 'teal', 'orange', 'slate', 'fuchsia'
      )
    ),
  constraint disciplines_notes_length
    check (pedagogical_notes is null or char_length(pedagogical_notes) <= 600)
);

-- Nomes e siglas são únicos sem diferenciar maiúsculas de minúsculas.
create unique index disciplines_name_unique_idx
  on public.disciplines (lower(btrim(name)));
create unique index disciplines_short_name_unique_idx
  on public.disciplines (lower(btrim(short_name)));
create index disciplines_status_idx on public.disciplines (status);

comment on table public.disciplines is
  'Disciplinas da escola. Períodos são sempre contados em hora-aula de 50 minutos.';
comment on column public.disciplines.default_weekly_periods is
  'Referência de períodos semanais por turma. O valor efetivo fica na grade da turma.';

create trigger disciplines_set_updated_at
before update on public.disciplines
for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- RLS: toda a escola lê, apenas a equipe cadastra e edita.
-- Exclusão é lógica (status), nunca física.
-- -----------------------------------------------------------------------------
alter table public.disciplines enable row level security;

create policy disciplines_select_authenticated
on public.disciplines
for select
to authenticated
using (true);

create policy disciplines_insert_staff
on public.disciplines
for insert
to authenticated
with check (public.is_staff());

create policy disciplines_update_staff
on public.disciplines
for update
to authenticated
using (public.is_staff())
with check (public.is_staff());

-- -----------------------------------------------------------------------------
-- Privilégios de tabela (a RLS continua sendo a barreira efetiva)
-- -----------------------------------------------------------------------------
grant select, insert, update on public.disciplines to authenticated;
grant all privileges on public.disciplines to service_role;
