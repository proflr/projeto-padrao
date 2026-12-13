-- =============================================================================
-- Horaria — Professores (Etapa 2)
--
-- Regra do projeto: a carga de trabalho é contada em PERÍODOS de aula
-- (hora-aula de 50 minutos). `contract_hours` é apenas informação contratual e
-- nunca é convertida em períodos pelo sistema.
-- =============================================================================

create table public.teachers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles (id) on delete set null,
  full_name text not null,
  functional_id text,
  email text,
  phone text,
  contract_hours numeric(5, 2),
  weekly_teaching_periods smallint not null default 0,
  weekly_planning_periods smallint not null default 0,
  notes text,
  status public.entity_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint teachers_full_name_length
    check (char_length(btrim(full_name)) between 3 and 120),
  constraint teachers_functional_id_length
    check (functional_id is null or char_length(btrim(functional_id)) between 1 and 30),
  constraint teachers_email_format
    check (email is null or email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  constraint teachers_phone_length
    check (phone is null or char_length(btrim(phone)) between 8 and 20),
  constraint teachers_contract_hours_range
    check (contract_hours is null or contract_hours between 0 and 60),
  constraint teachers_teaching_periods_range
    check (weekly_teaching_periods between 0 and 60),
  constraint teachers_planning_periods_range
    check (weekly_planning_periods between 0 and 60),
  constraint teachers_notes_length
    check (notes is null or char_length(notes) <= 600)
);

create unique index teachers_functional_id_unique_idx
  on public.teachers (lower(btrim(functional_id)))
  where functional_id is not null;
create unique index teachers_email_unique_idx
  on public.teachers (lower(btrim(email)))
  where email is not null;
create index teachers_status_idx on public.teachers (status);
create index teachers_profile_idx on public.teachers (profile_id);

comment on table public.teachers is
  'Cadastro docente. Períodos de regência e planejamento são contados em hora-aula.';
comment on column public.teachers.contract_hours is
  'Informação contratual em horas. Não é usada no cálculo de períodos.';
comment on column public.teachers.profile_id is
  'Conta de acesso vinculada (portal do professor). Opcional.';

create trigger teachers_set_updated_at
before update on public.teachers
for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Habilitações: quais disciplinas cada professor pode lecionar
-- -----------------------------------------------------------------------------
create table public.teacher_disciplines (
  teacher_id uuid not null references public.teachers (id) on delete cascade,
  discipline_id uuid not null references public.disciplines (id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (teacher_id, discipline_id)
);

create index teacher_disciplines_discipline_idx
  on public.teacher_disciplines (discipline_id);

comment on table public.teacher_disciplines is
  'Disciplinas habilitadas por professor. Base das restrições do motor de montagem.';

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.teachers enable row level security;

-- A equipe vê todos; o professor vê o próprio cadastro (portal na Etapa 3).
create policy teachers_select_staff_or_self
on public.teachers
for select
to authenticated
using (public.is_staff() or profile_id = auth.uid());

create policy teachers_insert_staff
on public.teachers
for insert
to authenticated
with check (public.is_staff());

create policy teachers_update_staff
on public.teachers
for update
to authenticated
using (public.is_staff())
with check (public.is_staff());

alter table public.teacher_disciplines enable row level security;

create policy teacher_disciplines_select_staff_or_self
on public.teacher_disciplines
for select
to authenticated
using (
  public.is_staff()
  or exists (
    select 1
    from public.teachers t
    where t.id = teacher_disciplines.teacher_id
      and t.profile_id = auth.uid()
  )
);

create policy teacher_disciplines_insert_staff
on public.teacher_disciplines
for insert
to authenticated
with check (public.is_staff());

create policy teacher_disciplines_update_staff
on public.teacher_disciplines
for update
to authenticated
using (public.is_staff())
with check (public.is_staff());

create policy teacher_disciplines_delete_staff
on public.teacher_disciplines
for delete
to authenticated
using (public.is_staff());

-- -----------------------------------------------------------------------------
-- Privilégios de tabela (a RLS continua sendo a barreira efetiva)
-- -----------------------------------------------------------------------------
grant select, insert, update on public.teachers to authenticated;
grant select, insert, update, delete on public.teacher_disciplines to authenticated;
grant all privileges on public.teachers to service_role;
grant all privileges on public.teacher_disciplines to service_role;

-- -----------------------------------------------------------------------------
-- Gravação atômica do professor + habilitações
--
-- O cadastro e a lista de disciplinas formam uma unidade: se uma habilitação
-- falhar, nada é gravado. Uma função no banco evita cadastro parcial, já que o
-- cliente HTTP não oferece transações.
-- -----------------------------------------------------------------------------
create or replace function public.save_teacher(p_payload jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_id uuid := nullif(p_payload ->> 'id', '')::uuid;
  v_teacher_id uuid;
  v_discipline_id uuid;
begin
  if not public.is_staff() then
    raise exception 'Apenas a coordenação pode salvar professores.'
      using errcode = '42501';
  end if;

  if v_id is null then
    insert into public.teachers (
      full_name,
      functional_id,
      email,
      phone,
      contract_hours,
      weekly_teaching_periods,
      weekly_planning_periods,
      profile_id,
      notes
    ) values (
      btrim(p_payload ->> 'full_name'),
      nullif(btrim(coalesce(p_payload ->> 'functional_id', '')), ''),
      nullif(btrim(coalesce(p_payload ->> 'email', '')), ''),
      nullif(btrim(coalesce(p_payload ->> 'phone', '')), ''),
      nullif(p_payload ->> 'contract_hours', '')::numeric,
      coalesce(nullif(p_payload ->> 'weekly_teaching_periods', '')::smallint, 0),
      coalesce(nullif(p_payload ->> 'weekly_planning_periods', '')::smallint, 0),
      nullif(p_payload ->> 'profile_id', '')::uuid,
      nullif(btrim(coalesce(p_payload ->> 'notes', '')), '')
    )
    returning id into v_teacher_id;
  else
    update public.teachers set
      full_name = btrim(p_payload ->> 'full_name'),
      functional_id = nullif(btrim(coalesce(p_payload ->> 'functional_id', '')), ''),
      email = nullif(btrim(coalesce(p_payload ->> 'email', '')), ''),
      phone = nullif(btrim(coalesce(p_payload ->> 'phone', '')), ''),
      contract_hours = nullif(p_payload ->> 'contract_hours', '')::numeric,
      weekly_teaching_periods =
        coalesce(nullif(p_payload ->> 'weekly_teaching_periods', '')::smallint, 0),
      weekly_planning_periods =
        coalesce(nullif(p_payload ->> 'weekly_planning_periods', '')::smallint, 0),
      profile_id = nullif(p_payload ->> 'profile_id', '')::uuid,
      notes = nullif(btrim(coalesce(p_payload ->> 'notes', '')), '')
    where id = v_id
    returning id into v_teacher_id;

    if v_teacher_id is null then
      raise exception 'Professor não encontrado.' using errcode = 'P0002';
    end if;

    delete from public.teacher_disciplines where teacher_id = v_teacher_id;
  end if;

  for v_discipline_id in
    select value::uuid
    from jsonb_array_elements_text(
      coalesce(p_payload -> 'discipline_ids', '[]'::jsonb)
    )
  loop
    insert into public.teacher_disciplines (teacher_id, discipline_id)
    values (v_teacher_id, v_discipline_id);
  end loop;

  return v_teacher_id;
end;
$$;

comment on function public.save_teacher(jsonb) is
  'Cadastra ou atualiza professor e habilitações em uma única transação.';

revoke execute on function public.save_teacher(jsonb) from public;
grant execute on function public.save_teacher(jsonb) to authenticated;
grant execute on function public.save_teacher(jsonb) to service_role;
