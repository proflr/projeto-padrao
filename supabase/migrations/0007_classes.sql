-- =============================================================================
-- Horaria — Turmas e grade semanal (Etapa 2)
--
-- Cada turma tem sua própria configuração de dias e períodos. A capacidade
-- semanal é calculada (dias × períodos) e a soma dos períodos das disciplinas
-- precisa fechá-la exatamente. Nenhum arredondamento é aplicado.
-- =============================================================================

create type public.class_shift as enum (
  'morning',
  'afternoon',
  'evening',
  'full_time'
);

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  grade_level text not null,
  shift public.class_shift not null default 'morning',
  student_count smallint,
  days_per_week smallint not null default 5,
  periods_per_day smallint not null default 9,
  weekly_capacity integer generated always as (days_per_week * periods_per_day) stored,
  notes text,
  status public.entity_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint classes_name_length
    check (char_length(btrim(name)) between 2 and 60),
  constraint classes_grade_level_length
    check (char_length(btrim(grade_level)) between 1 and 40),
  constraint classes_student_count_range
    check (student_count is null or student_count between 0 and 999),
  constraint classes_days_range
    check (days_per_week between 1 and 7),
  constraint classes_periods_range
    check (periods_per_day between 1 and 12),
  constraint classes_notes_length
    check (notes is null or char_length(notes) <= 600)
);

create unique index classes_name_unique_idx
  on public.classes (lower(btrim(name)));
create index classes_status_idx on public.classes (status);
create index classes_shift_idx on public.classes (shift);

comment on table public.classes is
  'Turmas da escola. A capacidade semanal é dias letivos × períodos diários.';

create trigger classes_set_updated_at
before update on public.classes
for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Grade semanal: uma linha por disciplina ofertada na turma
-- -----------------------------------------------------------------------------
create table public.class_disciplines (
  class_id uuid not null references public.classes (id) on delete cascade,
  discipline_id uuid not null references public.disciplines (id) on delete restrict,
  teacher_id uuid references public.teachers (id) on delete set null,
  weekly_periods smallint not null,
  created_at timestamptz not null default now(),
  primary key (class_id, discipline_id),

  constraint class_disciplines_periods_range
    check (weekly_periods between 1 and 60)
);

create index class_disciplines_discipline_idx
  on public.class_disciplines (discipline_id);
create index class_disciplines_teacher_idx
  on public.class_disciplines (teacher_id);

comment on table public.class_disciplines is
  'Distribuição semanal de períodos por disciplina em cada turma.';

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.classes enable row level security;

create policy classes_select_authenticated
on public.classes
for select
to authenticated
using (true);

create policy classes_insert_staff
on public.classes
for insert
to authenticated
with check (public.is_staff());

create policy classes_update_staff
on public.classes
for update
to authenticated
using (public.is_staff())
with check (public.is_staff());

alter table public.class_disciplines enable row level security;

create policy class_disciplines_select_authenticated
on public.class_disciplines
for select
to authenticated
using (true);

create policy class_disciplines_insert_staff
on public.class_disciplines
for insert
to authenticated
with check (public.is_staff());

create policy class_disciplines_update_staff
on public.class_disciplines
for update
to authenticated
using (public.is_staff())
with check (public.is_staff());

create policy class_disciplines_delete_staff
on public.class_disciplines
for delete
to authenticated
using (public.is_staff());

-- -----------------------------------------------------------------------------
-- Privilégios de tabela (a RLS continua sendo a barreira efetiva)
-- -----------------------------------------------------------------------------
grant select, insert, update on public.classes to authenticated;
grant select, insert, update, delete on public.class_disciplines to authenticated;
grant all privileges on public.classes to service_role;
grant all privileges on public.class_disciplines to service_role;

-- -----------------------------------------------------------------------------
-- Gravação atômica da turma + grade semanal
--
-- Valida no banco que a soma dos períodos fecha a capacidade da turma e que o
-- professor informado é habilitado na disciplina. Se qualquer linha falhar,
-- nada é gravado.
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
    insert into public.class_disciplines (
      class_id,
      discipline_id,
      teacher_id,
      weekly_periods
    ) values (
      v_class_id,
      (v_item ->> 'discipline_id')::uuid,
      nullif(v_item ->> 'teacher_id', '')::uuid,
      (v_item ->> 'weekly_periods')::smallint
    );
  end loop;

  return v_class_id;
end;
$$;

comment on function public.save_class(jsonb) is
  'Cadastra ou atualiza turma e grade semanal em uma única transação.';

revoke execute on function public.save_class(jsonb) from public;
grant execute on function public.save_class(jsonb) to authenticated;
grant execute on function public.save_class(jsonb) to service_role;

notify pgrst, 'reload schema';
