-- =============================================================================
-- Horaria — Disponibilidades docentes (Etapa 3)
--
-- O professor informa períodos indisponíveis e preferenciais na semana. A
-- coordenação analisa e aprova, rejeita ou solicita ajustes. Slots não
-- informados são considerados disponíveis.
--
-- A escrita passa exclusivamente pelas funções save_availability e
-- review_availability: as tabelas concedem apenas leitura ao papel
-- authenticated, para impedir que o professor altere o próprio status.
-- =============================================================================

create type public.availability_status as enum (
  'draft',
  'submitted',
  'approved',
  'rejected',
  'changes_requested'
);

create type public.availability_kind as enum ('preferred', 'unavailable');

create table public.availability_submissions (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null unique
    references public.teachers (id) on delete cascade,
  status public.availability_status not null default 'draft',
  notes text,
  review_notes text,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint availability_notes_length
    check (notes is null or char_length(notes) <= 600),
  constraint availability_review_notes_length
    check (review_notes is null or char_length(review_notes) <= 600),
  constraint availability_review_consistency check (
    (status = 'draft'
      and submitted_at is null
      and reviewed_at is null
      and reviewed_by is null)
    or (status = 'submitted'
      and submitted_at is not null
      and reviewed_at is null
      and reviewed_by is null)
    or (status in ('approved', 'rejected', 'changes_requested')
      and submitted_at is not null
      and reviewed_at is not null
      and reviewed_by is not null)
  )
);

create index availability_submissions_status_idx
  on public.availability_submissions (status);

comment on table public.availability_submissions is
  'Envio semanal de disponibilidade por professor, com a análise da coordenação.';

create trigger availability_submissions_set_updated_at
before update on public.availability_submissions
for each row execute function public.set_updated_at();

create table public.availability_slots (
  submission_id uuid not null
    references public.availability_submissions (id) on delete cascade,
  weekday smallint not null check (weekday between 1 and 7),
  period smallint not null check (period between 1 and 20),
  kind public.availability_kind not null,
  primary key (submission_id, weekday, period)
);

comment on table public.availability_slots is
  'Períodos indisponíveis ou preferenciais informados pelo professor.';

-- -----------------------------------------------------------------------------
-- RLS: leitura para a equipe e para o próprio professor; escrita só por RPC.
-- -----------------------------------------------------------------------------
alter table public.availability_submissions enable row level security;

create policy availability_submissions_select_staff_or_self
on public.availability_submissions
for select
to authenticated
using (
  public.is_staff()
  or exists (
    select 1
    from public.teachers t
    where t.id = availability_submissions.teacher_id
      and t.profile_id = auth.uid()
  )
);

alter table public.availability_slots enable row level security;

create policy availability_slots_select_staff_or_self
on public.availability_slots
for select
to authenticated
using (
  public.is_staff()
  or exists (
    select 1
    from public.availability_submissions s
    join public.teachers t on t.id = s.teacher_id
    where s.id = availability_slots.submission_id
      and t.profile_id = auth.uid()
  )
);

grant select on public.availability_submissions to authenticated;
grant select on public.availability_slots to authenticated;
grant all privileges on public.availability_submissions to service_role;
grant all privileges on public.availability_slots to service_role;

-- -----------------------------------------------------------------------------
-- Salvamento da disponibilidade
--
-- security definer porque a escrita não é concedida às tabelas. A função
-- confere quem está chamando: professor só grava o próprio cadastro; a equipe
-- pode gravar em nome de qualquer professor.
-- -----------------------------------------------------------------------------
create or replace function public.save_availability(payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_teacher_id uuid := nullif(payload ->> 'teacher_id', '')::uuid;
  v_submission_id uuid;
  v_submit boolean := coalesce((payload ->> 'submit')::boolean, false);
  v_weekdays smallint[];
  v_periods_per_day smallint;
  v_slot jsonb;
  v_weekday smallint;
  v_period smallint;
begin
  if auth.uid() is null then
    raise exception 'Sessão expirada. Entre novamente.'
      using errcode = '42501';
  end if;

  if not public.is_staff() then
    select t.id
    into v_teacher_id
    from public.teachers t
    where t.profile_id = auth.uid();

    if v_teacher_id is null then
      raise exception
        'Seu usuário não está vinculado a um cadastro docente.'
        using errcode = '42501';
    end if;
  elsif v_teacher_id is null then
    raise exception 'Informe o professor da disponibilidade.'
      using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.teachers t where t.id = v_teacher_id
  ) then
    raise exception 'Professor não encontrado.' using errcode = 'P0002';
  end if;

  select s.active_weekdays, s.periods_per_day
  into v_weekdays, v_periods_per_day
  from public.school_settings s
  where s.id = 1;

  for v_slot in
    select *
    from jsonb_array_elements(coalesce(payload -> 'slots', '[]'::jsonb))
  loop
    v_weekday := (v_slot ->> 'weekday')::smallint;
    v_period := (v_slot ->> 'period')::smallint;

    if v_weekday is null
      or v_period is null
      or not (v_weekday = any (v_weekdays))
      or v_period < 1
      or v_period > v_periods_per_day then
      raise exception
        'Período fora da semana letiva configurada.'
        using errcode = '23514';
    end if;

    if (v_slot ->> 'kind') not in ('preferred', 'unavailable') then
      raise exception 'Tipo de período inválido.' using errcode = '22023';
    end if;
  end loop;

  insert into public.availability_submissions (
    teacher_id,
    status,
    notes,
    submitted_at
  ) values (
    v_teacher_id,
    case when v_submit then 'submitted'::public.availability_status
      else 'draft'::public.availability_status end,
    nullif(btrim(coalesce(payload ->> 'notes', '')), ''),
    case when v_submit then now() else null end
  )
  on conflict (teacher_id) do update set
    status = excluded.status,
    notes = excluded.notes,
    submitted_at = excluded.submitted_at,
    reviewed_at = null,
    reviewed_by = null
  returning id into v_submission_id;

  delete from public.availability_slots
  where submission_id = v_submission_id;

  for v_slot in
    select *
    from jsonb_array_elements(coalesce(payload -> 'slots', '[]'::jsonb))
  loop
    insert into public.availability_slots (
      submission_id,
      weekday,
      period,
      kind
    ) values (
      v_submission_id,
      (v_slot ->> 'weekday')::smallint,
      (v_slot ->> 'period')::smallint,
      (v_slot ->> 'kind')::public.availability_kind
    );
  end loop;

  return v_submission_id;
end;
$$;

comment on function public.save_availability(jsonb) is
  'Salva a disponibilidade do professor e, opcionalmente, envia para análise.';

revoke execute on function public.save_availability(jsonb) from public;
grant execute on function public.save_availability(jsonb) to authenticated;
grant execute on function public.save_availability(jsonb) to service_role;

-- -----------------------------------------------------------------------------
-- Análise da coordenação
-- -----------------------------------------------------------------------------
create or replace function public.review_availability(payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_submission_id uuid := nullif(payload ->> 'submission_id', '')::uuid;
  v_decision public.availability_status :=
    nullif(payload ->> 'decision', '')::public.availability_status;
  v_updated uuid;
begin
  if not public.is_staff() then
    raise exception 'Apenas a coordenação pode analisar disponibilidades.'
      using errcode = '42501';
  end if;

  if v_decision not in ('approved', 'rejected', 'changes_requested') then
    raise exception 'Decisão inválida.' using errcode = '22023';
  end if;

  update public.availability_submissions set
    status = v_decision,
    review_notes = nullif(btrim(coalesce(payload ->> 'review_notes', '')), ''),
    reviewed_at = now(),
    reviewed_by = auth.uid()
  where id = v_submission_id
    and status = 'submitted'
  returning id into v_updated;

  if v_updated is null then
    raise exception
      'A disponibilidade não está aguardando análise.'
      using errcode = 'P0002';
  end if;

  return v_updated;
end;
$$;

comment on function public.review_availability(jsonb) is
  'Aprova, rejeita ou solicita ajustes em uma disponibilidade enviada.';

revoke execute on function public.review_availability(jsonb) from public;
grant execute on function public.review_availability(jsonb) to authenticated;
grant execute on function public.review_availability(jsonb) to service_role;

notify pgrst, 'reload schema';
