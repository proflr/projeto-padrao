-- =============================================================================
-- Horaria — Proteção da carga horária docente (Etapa 2)
--
-- Regra do projeto: nenhum professor pode ultrapassar a carga de regência
-- cadastrada. Além disso, a carga não pode ser reduzida abaixo do que já está
-- atribuído em turmas — isso esconderia uma sobrecarga real.
--
-- A verificação é feita em dois pontos:
--   1. save_class: ao atribuir períodos a um professor em uma turma;
--   2. trigger em teachers: ao reduzir a carga pela edição do professor ou
--      pelo módulo de cargas horárias.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Trigger de proteção da carga registrada
-- -----------------------------------------------------------------------------
create or replace function public.protect_teacher_workload()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_allocated integer;
begin
  select coalesce(sum(cd.weekly_periods), 0)
  into v_allocated
  from public.class_disciplines cd
  where cd.teacher_id = new.id;

  if new.weekly_teaching_periods < v_allocated then
    raise exception
      'A carga de regência não pode ser menor que os % períodos já atribuídos em turmas.',
      v_allocated
      using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke execute on function public.protect_teacher_workload() from public;

drop trigger if exists teachers_protect_workload on public.teachers;

create trigger teachers_protect_workload
before update of weekly_teaching_periods on public.teachers
for each row execute function public.protect_teacher_workload();

-- -----------------------------------------------------------------------------
-- save_class com verificação de sobrecarga
-- -----------------------------------------------------------------------------
create or replace function public.save_class(payload jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_id uuid := nullif(payload ->> 'id', '')::uuid;
  v_class_id uuid;
  v_days smallint := (payload ->> 'days_per_week')::smallint;
  v_periods smallint := (payload ->> 'periods_per_day')::smallint;
  v_capacity integer;
  v_total integer;
  v_item jsonb;
  v_discipline_id uuid;
  v_teacher_id uuid;
  v_teacher_name text;
  v_teacher_load smallint;
  v_allocated integer;
begin
  if not public.is_staff() then
    raise exception 'Apenas a coordenação pode salvar turmas.'
      using errcode = '42501';
  end if;

  v_capacity := v_days * v_periods;

  select coalesce(sum((item ->> 'weekly_periods')::integer), 0)
  into v_total
  from jsonb_array_elements(
    coalesce(payload -> 'disciplines', '[]'::jsonb)
  ) as item;

  if v_total <> v_capacity then
    raise exception
      'A grade possui % períodos, mas a capacidade da turma é %.',
      v_total, v_capacity
      using errcode = '23514';
  end if;

  for v_item in
    select *
    from jsonb_array_elements(
      coalesce(payload -> 'disciplines', '[]'::jsonb)
    )
  loop
    v_discipline_id := (v_item ->> 'discipline_id')::uuid;
    v_teacher_id := nullif(v_item ->> 'teacher_id', '')::uuid;

    if v_teacher_id is not null and not exists (
      select 1
      from public.teacher_disciplines td
      where td.teacher_id = v_teacher_id
        and td.discipline_id = v_discipline_id
    ) then
      raise exception
        'O professor selecionado não está habilitado para a disciplina informada.'
        using errcode = '23514';
    end if;
  end loop;

  if v_id is null then
    insert into public.classes (
      name,
      grade_level,
      shift,
      student_count,
      days_per_week,
      periods_per_day,
      notes
    ) values (
      btrim(payload ->> 'name'),
      btrim(payload ->> 'grade_level'),
      (payload ->> 'shift')::public.class_shift,
      nullif(payload ->> 'student_count', '')::smallint,
      v_days,
      v_periods,
      nullif(btrim(coalesce(payload ->> 'notes', '')), '')
    )
    returning id into v_class_id;
  else
    update public.classes set
      name = btrim(payload ->> 'name'),
      grade_level = btrim(payload ->> 'grade_level'),
      shift = (payload ->> 'shift')::public.class_shift,
      student_count = nullif(payload ->> 'student_count', '')::smallint,
      days_per_week = v_days,
      periods_per_day = v_periods,
      notes = nullif(btrim(coalesce(payload ->> 'notes', '')), '')
    where id = v_id
    returning id into v_class_id;

    if v_class_id is null then
      raise exception 'Turma não encontrada.' using errcode = 'P0002';
    end if;

    delete from public.class_disciplines where class_id = v_class_id;
  end if;

  for v_item in
    select *
    from jsonb_array_elements(
      coalesce(payload -> 'disciplines', '[]'::jsonb)
    )
  loop
    v_teacher_id := nullif(v_item ->> 'teacher_id', '')::uuid;

    if v_teacher_id is not null then
      select t.full_name, t.weekly_teaching_periods
      into v_teacher_name, v_teacher_load
      from public.teachers t
      where t.id = v_teacher_id;

      select coalesce(sum(cd.weekly_periods), 0)
      into v_allocated
      from public.class_disciplines cd
      where cd.teacher_id = v_teacher_id;

      if v_allocated + (v_item ->> 'weekly_periods')::integer
        > coalesce(v_teacher_load, 0) then
        raise exception
          'A carga de % ultrapassaria os % períodos cadastrados (já atribuídos: %).',
          v_teacher_name, v_teacher_load, v_allocated
          using errcode = '23514';
      end if;
    end if;

    insert into public.class_disciplines (
      class_id,
      discipline_id,
      teacher_id,
      weekly_periods
    ) values (
      v_class_id,
      (v_item ->> 'discipline_id')::uuid,
      v_teacher_id,
      (v_item ->> 'weekly_periods')::smallint
    );
  end loop;

  return v_class_id;
end;
$$;

comment on function public.save_class(jsonb) is
  'Cadastra ou atualiza turma e grade semanal em uma única transação, sem exceder a carga docente.';

revoke execute on function public.save_class(jsonb) from public;
grant execute on function public.save_class(jsonb) to authenticated;
grant execute on function public.save_class(jsonb) to service_role;

notify pgrst, 'reload schema';
