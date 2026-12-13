-- =============================================================================
-- Horaria — Montagem de horários (Etapas 5/6)
--
-- Uma versão guarda o resultado de uma montagem (ou ajuste manual) em rascunho.
-- Só uma versão pode estar aprovada por vez; a aprovação é explícita e registra
-- autor e data. As entradas guardam aulas e planejamentos separados:
--   - lesson:   turma + disciplina + professor (opcional) + ambiente (opcional)
--   - planning: professor + categoria; nunca tem turma
--
-- Índices únicos garantem no banco:
--   - uma turma por período;
--   - um professor por período (aula ou planejamento);
--   - um ambiente por período.
-- =============================================================================

create type public.schedule_version_status as enum (
  'draft',
  'approved',
  'superseded',
  'archived'
);

create type public.schedule_entry_kind as enum ('lesson', 'planning');

create table public.schedule_versions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  status public.schedule_version_status not null default 'draft',
  mode text not null default 'complete'
    check (mode in ('complete', 'partial', 'manual')),
  engine_status text,
  stats jsonb not null default '{}'::jsonb,
  diagnostics jsonb not null default '[]'::jsonb,
  preferences jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles (id) on delete set null,
  approved_by uuid references public.profiles (id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint schedule_version_name_length
    check (char_length(btrim(name)) between 2 and 120),
  -- Versões substituídas mantêm o registro de quando foram aprovadas.
  constraint schedule_version_approval_consistency check (
    status <> 'approved'
    or (approved_by is not null and approved_at is not null)
  )
);

create index schedule_versions_status_idx
  on public.schedule_versions (status, created_at desc);

comment on table public.schedule_versions is
  'Versões de horário: rascunhos gerados pelo motor ou por ajuste manual, com aprovação explícita.';

create trigger schedule_versions_set_updated_at
before update on public.schedule_versions
for each row execute function public.set_updated_at();

create table public.schedule_entries (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null
    references public.schedule_versions (id) on delete cascade,
  kind public.schedule_entry_kind not null,
  class_id uuid references public.classes (id) on delete cascade,
  discipline_id uuid references public.disciplines (id) on delete cascade,
  teacher_id uuid references public.teachers (id) on delete cascade,
  environment_id uuid references public.environments (id) on delete set null,
  planning_category_id uuid
    references public.planning_categories (id) on delete set null,
  weekday smallint not null check (weekday between 1 and 7),
  period smallint not null check (period between 1 and 20),
  locked boolean not null default false,
  created_at timestamptz not null default now(),

  constraint schedule_entry_shape check (
    (
      kind = 'lesson'
      and class_id is not null
      and discipline_id is not null
      and planning_category_id is null
    )
    or (
      kind = 'planning'
      and class_id is null
      and discipline_id is null
      and environment_id is null
      and teacher_id is not null
    )
  )
);

create index schedule_entries_version_idx
  on public.schedule_entries (version_id, weekday, period);

create unique index schedule_entries_class_slot_unique
  on public.schedule_entries (version_id, class_id, weekday, period)
  where kind = 'lesson';

create unique index schedule_entries_teacher_slot_unique
  on public.schedule_entries (version_id, teacher_id, weekday, period)
  where teacher_id is not null;

create unique index schedule_entries_environment_slot_unique
  on public.schedule_entries (version_id, environment_id, weekday, period)
  where environment_id is not null;

comment on table public.schedule_entries is
  'Aulas e planejamentos de uma versão. Planejamento nunca tem turma.';

-- -----------------------------------------------------------------------------
-- Regras de integridade por trigger
-- -----------------------------------------------------------------------------
create or replace function public.protect_schedule_entry()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Semana letiva configurada
  if not exists (
    select 1
    from public.school_settings s
    where s.id = 1
      and new.weekday = any (s.active_weekdays)
      and new.period between 1 and s.periods_per_day
  ) then
    raise exception 'Período fora da semana letiva configurada.'
      using errcode = '23514';
  end if;

  -- Professor indisponível não recebe aula nem planejamento
  if new.teacher_id is not null and exists (
    select 1
    from public.availability_slots slot
    join public.availability_submissions submission
      on submission.id = slot.submission_id
    where submission.teacher_id = new.teacher_id
      and slot.weekday = new.weekday
      and slot.period = new.period
      and slot.kind = 'unavailable'
  ) then
    raise exception 'O professor está indisponível neste período.'
      using errcode = '23514';
  end if;

  -- Ambiente bloqueado, incompatível ou não autorizado
  if new.environment_id is not null then
    if exists (
      select 1
      from public.environment_blocks block
      where block.environment_id = new.environment_id
        and block.weekday = new.weekday
        and block.period = new.period
    ) then
      raise exception 'O ambiente está bloqueado neste período.'
        using errcode = '23514';
    end if;

    if not exists (
      select 1
      from public.environment_disciplines link
      where link.environment_id = new.environment_id
        and link.discipline_id = new.discipline_id
    ) then
      raise exception 'A disciplina não é elegível para este ambiente.'
        using errcode = '23514';
    end if;

    if not exists (
      select 1
      from public.environment_classes link
      where link.environment_id = new.environment_id
        and link.class_id = new.class_id
    ) then
      raise exception 'A turma não está autorizada neste ambiente.'
        using errcode = '23514';
    end if;

    if new.teacher_id is not null and not exists (
      select 1
      from public.environment_teachers link
      where link.environment_id = new.environment_id
        and link.teacher_id = new.teacher_id
    ) then
      raise exception 'O professor não está autorizado neste ambiente.'
        using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

revoke execute on function public.protect_schedule_entry() from public;

create trigger schedule_entries_protect
before insert or update on public.schedule_entries
for each row execute function public.protect_schedule_entry();

-- -----------------------------------------------------------------------------
-- RLS e privilégios
-- -----------------------------------------------------------------------------
alter table public.schedule_versions enable row level security;
alter table public.schedule_entries enable row level security;

create policy schedule_versions_select_authenticated
on public.schedule_versions
for select
to authenticated
using (true);

create policy schedule_versions_insert_staff
on public.schedule_versions
for insert
to authenticated
with check (public.is_staff());

create policy schedule_versions_update_staff
on public.schedule_versions
for update
to authenticated
using (public.is_staff())
with check (public.is_staff());

create policy schedule_entries_select_authenticated
on public.schedule_entries
for select
to authenticated
using (true);

create policy schedule_entries_insert_staff
on public.schedule_entries
for insert
to authenticated
with check (public.is_staff());

create policy schedule_entries_update_staff
on public.schedule_entries
for update
to authenticated
using (public.is_staff())
with check (public.is_staff());

create policy schedule_entries_delete_staff
on public.schedule_entries
for delete
to authenticated
using (public.is_staff());

grant select, insert, update on public.schedule_versions to authenticated;
grant select, insert, update, delete on public.schedule_entries to authenticated;
grant all privileges on public.schedule_versions to service_role;
grant all privileges on public.schedule_entries to service_role;

-- -----------------------------------------------------------------------------
-- Gravação atômica da versão + entradas
-- -----------------------------------------------------------------------------
create or replace function public.save_schedule_version(payload jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_id uuid := nullif(payload ->> 'id', '')::uuid;
  v_status public.schedule_version_status;
  v_entry jsonb;
begin
  if not public.is_staff() then
    raise exception 'Apenas a coordenação pode gravar versões de horário.'
      using errcode = '42501';
  end if;

  if v_id is null then
    insert into public.schedule_versions (
      name,
      status,
      mode,
      engine_status,
      stats,
      diagnostics,
      preferences,
      created_by
    ) values (
      btrim(payload ->> 'name'),
      'draft',
      coalesce(nullif(payload ->> 'mode', ''), 'complete'),
      nullif(payload ->> 'engine_status', ''),
      coalesce(payload -> 'stats', '{}'::jsonb),
      coalesce(payload -> 'diagnostics', '[]'::jsonb),
      coalesce(payload -> 'preferences', '{}'::jsonb),
      auth.uid()
    )
    returning id into v_id;
  else
    select status into v_status
    from public.schedule_versions
    where id = v_id
    for update;

    if v_status is null then
      raise exception 'Versão não encontrada.' using errcode = 'P0002';
    end if;

    if v_status <> 'draft' then
      raise exception
        'Somente versões em rascunho podem ser alteradas. Crie uma nova montagem.'
        using errcode = '23514';
    end if;

    update public.schedule_versions set
      name = btrim(payload ->> 'name'),
      mode = coalesce(nullif(payload ->> 'mode', ''), mode),
      engine_status = nullif(payload ->> 'engine_status', ''),
      stats = coalesce(payload -> 'stats', stats),
      diagnostics = coalesce(payload -> 'diagnostics', diagnostics),
      preferences = coalesce(payload -> 'preferences', preferences)
    where id = v_id;

    delete from public.schedule_entries where version_id = v_id;
  end if;

  for v_entry in
    select *
    from jsonb_array_elements(coalesce(payload -> 'entries', '[]'::jsonb))
  loop
    insert into public.schedule_entries (
      version_id,
      kind,
      class_id,
      discipline_id,
      teacher_id,
      environment_id,
      planning_category_id,
      weekday,
      period,
      locked
    ) values (
      v_id,
      (v_entry ->> 'kind')::public.schedule_entry_kind,
      nullif(v_entry ->> 'class_id', '')::uuid,
      nullif(v_entry ->> 'discipline_id', '')::uuid,
      nullif(v_entry ->> 'teacher_id', '')::uuid,
      nullif(v_entry ->> 'environment_id', '')::uuid,
      nullif(v_entry ->> 'planning_category_id', '')::uuid,
      (v_entry ->> 'weekday')::smallint,
      (v_entry ->> 'period')::smallint,
      coalesce((v_entry ->> 'locked')::boolean, false)
    );
  end loop;

  return v_id;
end;
$$;

comment on function public.save_schedule_version(jsonb) is
  'Grava uma versão de horário e todas as suas entradas em uma única transação.';

revoke execute on function public.save_schedule_version(jsonb) from public;
grant execute on function public.save_schedule_version(jsonb) to authenticated;
grant execute on function public.save_schedule_version(jsonb) to service_role;

-- -----------------------------------------------------------------------------
-- Aprovação explícita
-- -----------------------------------------------------------------------------
create or replace function public.approve_schedule_version(payload jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_id uuid := nullif(payload ->> 'id', '')::uuid;
  v_status public.schedule_version_status;
  v_entries integer;
begin
  if not public.is_staff() then
    raise exception 'Apenas a coordenação pode aprovar horários.'
      using errcode = '42501';
  end if;

  select status into v_status
  from public.schedule_versions
  where id = v_id
  for update;

  if v_status is null then
    raise exception 'Versão não encontrada.' using errcode = 'P0002';
  end if;

  if v_status <> 'draft' then
    raise exception 'Somente versões em rascunho podem ser aprovadas.'
      using errcode = '23514';
  end if;

  select count(*)::int into v_entries
  from public.schedule_entries
  where version_id = v_id;

  if v_entries = 0 then
    raise exception 'A versão está vazia e não pode ser aprovada.'
      using errcode = '23514';
  end if;

  update public.schedule_versions
  set status = 'superseded'
  where status = 'approved';

  update public.schedule_versions
  set status = 'approved',
      approved_by = auth.uid(),
      approved_at = now()
  where id = v_id;

  return v_id;
end;
$$;

comment on function public.approve_schedule_version(jsonb) is
  'Aprova uma versão em rascunho e substitui a anterior aprovada.';

revoke execute on function public.approve_schedule_version(jsonb) from public;
grant execute on function public.approve_schedule_version(jsonb) to authenticated;
grant execute on function public.approve_schedule_version(jsonb) to service_role;

notify pgrst, 'reload schema';
