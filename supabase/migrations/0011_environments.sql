-- =============================================================================
-- Horaria — Ambientes escolares (Etapa 2/4)
--
-- Laboratórios e biblioteca com capacidade, disciplinas elegíveis, professores
-- e turmas autorizados e bloqueios na semana. A disponibilidade do ambiente é
-- a semana letiva menos os bloqueios cadastrados.
--
-- A exclusão é lógica. A regra de não usar o mesmo ambiente em duas atividades
-- simultâneas será aplicada pelo motor e pela grade quando existirem; aqui a
-- estrutura já permite verificá-la.
-- =============================================================================

create table public.environments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  capacity smallint,
  restrictions text,
  status public.entity_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint environments_name_length
    check (char_length(btrim(name)) between 2 and 80),
  constraint environments_description_length
    check (description is null or char_length(description) <= 600),
  constraint environments_capacity_range
    check (capacity is null or capacity between 0 and 999),
  constraint environments_restrictions_length
    check (restrictions is null or char_length(restrictions) <= 600)
);

create unique index environments_name_unique_idx
  on public.environments (lower(btrim(name)));
create index environments_status_idx on public.environments (status);

comment on table public.environments is
  'Ambientes escolares. Um ambiente não pode receber duas atividades simultâneas.';

create trigger environments_set_updated_at
before update on public.environments
for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Vínculos do ambiente
-- -----------------------------------------------------------------------------
create table public.environment_disciplines (
  environment_id uuid not null
    references public.environments (id) on delete cascade,
  discipline_id uuid not null
    references public.disciplines (id) on delete cascade,
  primary key (environment_id, discipline_id)
);

create table public.environment_teachers (
  environment_id uuid not null
    references public.environments (id) on delete cascade,
  teacher_id uuid not null
    references public.teachers (id) on delete cascade,
  primary key (environment_id, teacher_id)
);

create table public.environment_classes (
  environment_id uuid not null
    references public.environments (id) on delete cascade,
  class_id uuid not null
    references public.classes (id) on delete cascade,
  primary key (environment_id, class_id)
);

comment on table public.environment_disciplines is
  'Disciplinas elegíveis para uso do ambiente.';
comment on table public.environment_teachers is
  'Professores autorizados a usar o ambiente.';
comment on table public.environment_classes is
  'Turmas autorizadas a usar o ambiente.';

create table public.environment_blocks (
  environment_id uuid not null
    references public.environments (id) on delete cascade,
  weekday smallint not null check (weekday between 1 and 7),
  period smallint not null check (period between 1 and 20),
  primary key (environment_id, weekday, period)
);

comment on table public.environment_blocks is
  'Períodos em que o ambiente está indisponível.';

-- -----------------------------------------------------------------------------
-- RLS e privilégios
-- -----------------------------------------------------------------------------
alter table public.environments enable row level security;

create policy environments_select_authenticated
on public.environments
for select
to authenticated
using (true);

create policy environments_insert_staff
on public.environments
for insert
to authenticated
with check (public.is_staff());

create policy environments_update_staff
on public.environments
for update
to authenticated
using (public.is_staff())
with check (public.is_staff());

alter table public.environment_disciplines enable row level security;
alter table public.environment_teachers enable row level security;
alter table public.environment_classes enable row level security;
alter table public.environment_blocks enable row level security;

create policy environment_disciplines_select_authenticated
on public.environment_disciplines for select to authenticated using (true);
create policy environment_disciplines_write_staff
on public.environment_disciplines for all to authenticated
using (public.is_staff()) with check (public.is_staff());

create policy environment_teachers_select_authenticated
on public.environment_teachers for select to authenticated using (true);
create policy environment_teachers_write_staff
on public.environment_teachers for all to authenticated
using (public.is_staff()) with check (public.is_staff());

create policy environment_classes_select_authenticated
on public.environment_classes for select to authenticated using (true);
create policy environment_classes_write_staff
on public.environment_classes for all to authenticated
using (public.is_staff()) with check (public.is_staff());

create policy environment_blocks_select_authenticated
on public.environment_blocks for select to authenticated using (true);
create policy environment_blocks_write_staff
on public.environment_blocks for all to authenticated
using (public.is_staff()) with check (public.is_staff());

grant select, insert, update on public.environments to authenticated;
grant select, insert, update, delete on public.environment_disciplines to authenticated;
grant select, insert, update, delete on public.environment_teachers to authenticated;
grant select, insert, update, delete on public.environment_classes to authenticated;
grant select, insert, update, delete on public.environment_blocks to authenticated;
grant all privileges on public.environments to service_role;
grant all privileges on public.environment_disciplines to service_role;
grant all privileges on public.environment_teachers to service_role;
grant all privileges on public.environment_classes to service_role;
grant all privileges on public.environment_blocks to service_role;

-- -----------------------------------------------------------------------------
-- Gravação atômica do ambiente + vínculos + bloqueios
-- -----------------------------------------------------------------------------
create or replace function public.save_environment(payload jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_id uuid := nullif(payload ->> 'id', '')::uuid;
  v_environment_id uuid;
  v_weekdays smallint[];
  v_periods_per_day smallint;
  v_block jsonb;
  v_weekday smallint;
  v_period smallint;
begin
  if not public.is_staff() then
    raise exception 'Apenas a coordenação pode salvar ambientes.'
      using errcode = '42501';
  end if;

  select s.active_weekdays, s.periods_per_day
  into v_weekdays, v_periods_per_day
  from public.school_settings s
  where s.id = 1;

  for v_block in
    select *
    from jsonb_array_elements(coalesce(payload -> 'blocks', '[]'::jsonb))
  loop
    v_weekday := (v_block ->> 'weekday')::smallint;
    v_period := (v_block ->> 'period')::smallint;

    if v_weekday is null
      or v_period is null
      or not (v_weekday = any (v_weekdays))
      or v_period < 1
      or v_period > v_periods_per_day then
      raise exception
        'Bloqueio fora da semana letiva configurada.'
        using errcode = '23514';
    end if;
  end loop;

  if v_id is null then
    insert into public.environments (
      name,
      description,
      capacity,
      restrictions
    ) values (
      btrim(payload ->> 'name'),
      nullif(btrim(coalesce(payload ->> 'description', '')), ''),
      nullif(payload ->> 'capacity', '')::smallint,
      nullif(btrim(coalesce(payload ->> 'restrictions', '')), '')
    )
    returning id into v_environment_id;
  else
    update public.environments set
      name = btrim(payload ->> 'name'),
      description = nullif(btrim(coalesce(payload ->> 'description', '')), ''),
      capacity = nullif(payload ->> 'capacity', '')::smallint,
      restrictions = nullif(btrim(coalesce(payload ->> 'restrictions', '')), '')
    where id = v_id
    returning id into v_environment_id;

    if v_environment_id is null then
      raise exception 'Ambiente não encontrado.' using errcode = 'P0002';
    end if;

    delete from public.environment_disciplines where environment_id = v_environment_id;
    delete from public.environment_teachers where environment_id = v_environment_id;
    delete from public.environment_classes where environment_id = v_environment_id;
    delete from public.environment_blocks where environment_id = v_environment_id;
  end if;

  insert into public.environment_disciplines (environment_id, discipline_id)
  select v_environment_id, value::uuid
  from jsonb_array_elements_text(
    coalesce(payload -> 'discipline_ids', '[]'::jsonb)
  );

  insert into public.environment_teachers (environment_id, teacher_id)
  select v_environment_id, value::uuid
  from jsonb_array_elements_text(
    coalesce(payload -> 'teacher_ids', '[]'::jsonb)
  );

  insert into public.environment_classes (environment_id, class_id)
  select v_environment_id, value::uuid
  from jsonb_array_elements_text(
    coalesce(payload -> 'class_ids', '[]'::jsonb)
  );

  insert into public.environment_blocks (environment_id, weekday, period)
  select
    v_environment_id,
    (item ->> 'weekday')::smallint,
    (item ->> 'period')::smallint
  from jsonb_array_elements(
    coalesce(payload -> 'blocks', '[]'::jsonb)
  ) as item;

  return v_environment_id;
end;
$$;

comment on function public.save_environment(jsonb) is
  'Cadastra ou atualiza ambiente, elegibilidades, autorizações e bloqueios em uma transação.';

revoke execute on function public.save_environment(jsonb) from public;
grant execute on function public.save_environment(jsonb) to authenticated;
grant execute on function public.save_environment(jsonb) to service_role;

-- -----------------------------------------------------------------------------
-- Ambientes iniciais previstos no projeto (sem dados inventados de capacidade).
-- A cláusula not exists mantém a migração idempotente em relação aos nomes.
-- -----------------------------------------------------------------------------
insert into public.environments (name)
select seed.name
from (
  values
    ('Laboratório de Informática'),
    ('Laboratório de Ciências'),
    ('Laboratório de Redação'),
    ('Laboratório de Humanas'),
    ('Biblioteca')
) as seed(name)
where not exists (
  select 1
  from public.environments e
  where lower(btrim(e.name)) = lower(seed.name)
);

notify pgrst, 'reload schema';
