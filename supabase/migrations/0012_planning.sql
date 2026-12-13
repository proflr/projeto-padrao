-- =============================================================================
-- Horaria — Planejamentos docentes (Etapa 4)
--
-- Categorias de planejamento com identificação visual, presença obrigatória e
-- regras de dias/períodos permitidos. O total de planejamento de cada professor
-- continua em teachers.weekly_planning_periods; aqui ficam as regras
-- institucionais que o motor e a grade individual respeitarão.
--
-- Planejamento nunca aparece na grade da turma.
-- =============================================================================

create table public.planning_categories (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  name text not null,
  description text,
  color_key text not null default 'slate',
  requires_presence boolean not null default true,
  default_weekly_periods smallint,
  allowed_weekdays smallint[] not null default '{1,2,3,4,5}'::smallint[],
  allowed_periods smallint[] not null default '{1,2,3,4,5,6,7,8,9}'::smallint[],
  sort_order smallint not null default 0,
  status public.entity_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint planning_key_format
    check (key ~ '^[a-z][a-z0-9_]{1,39}$'),
  constraint planning_name_length
    check (char_length(btrim(name)) between 2 and 80),
  constraint planning_description_length
    check (description is null or char_length(description) <= 600),
  constraint planning_default_periods_range
    check (default_weekly_periods is null or default_weekly_periods between 0 and 60),
  constraint planning_weekdays_not_empty
    check (cardinality(allowed_weekdays) > 0),
  constraint planning_weekdays_valid
    check (allowed_weekdays <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]),
  constraint planning_periods_not_empty
    check (cardinality(allowed_periods) > 0),
  constraint planning_periods_valid
    check (allowed_periods <@ array[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]::smallint[])
);

create index planning_categories_status_idx
  on public.planning_categories (status, sort_order);

comment on table public.planning_categories is
  'Categorias de planejamento docente e suas regras de dias e períodos permitidos.';

create trigger planning_categories_set_updated_at
before update on public.planning_categories
for each row execute function public.set_updated_at();

alter table public.planning_categories enable row level security;

create policy planning_categories_select_authenticated
on public.planning_categories
for select
to authenticated
using (true);

create policy planning_categories_insert_staff
on public.planning_categories
for insert
to authenticated
with check (public.is_staff());

create policy planning_categories_update_staff
on public.planning_categories
for update
to authenticated
using (public.is_staff())
with check (public.is_staff());

grant select, insert, update on public.planning_categories to authenticated;
grant all privileges on public.planning_categories to service_role;

-- -----------------------------------------------------------------------------
-- Categorias institucionais previstas no projeto.
-- -----------------------------------------------------------------------------
insert into public.planning_categories (
  key,
  name,
  description,
  color_key,
  requires_presence,
  sort_order
) values
  (
    'presencial',
    'Planejamento presencial',
    'Planejamento realizado na escola, no horário do professor.',
    'brand',
    true,
    1
  ),
  (
    'coletivo',
    'Planejamento coletivo',
    'Trabalho de planejamento conjunto com o grupo docente.',
    'violet',
    true,
    2
  ),
  (
    'area',
    'Planejamento por área',
    'Planejamento por área de conhecimento.',
    'sky',
    true,
    3
  ),
  (
    'domiciliar',
    'Planejamento domiciliar',
    'Atividade de planejamento realizada fora da escola.',
    'amber',
    false,
    4
  ),
  (
    'reuniao',
    'Reuniões pedagógicas',
    'Reuniões de acompanhamento pedagógico.',
    'emerald',
    true,
    5
  ),
  (
    'livre',
    'Horários livres',
    'Períodos livres na grade individual do professor.',
    'slate',
    false,
    6
  )
on conflict (key) do nothing;

notify pgrst, 'reload schema';
