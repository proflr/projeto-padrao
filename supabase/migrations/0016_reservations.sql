-- =============================================================================
-- Horaria — Reservas de ambientes (Etapa 2/4)
--
-- Professores reservam laboratórios e salas em datas letivas (segunda a
-- sexta, conforme a semana configurada), por período. A reserva é lógica: ao
-- cancelar, o registro permanece com status 'cancelled' e o período volta a
-- ficar livre.
--
-- Regras no banco:
--   - data precisa cair em dia letivo configurado e não pode ser passada;
--   - período dentro dos períodos diários da escola;
--   - ambiente e professor ativos;
--   - um ambiente não recebe duas reservas ativas no mesmo dia/período.
-- =============================================================================

insert into public.environments (name)
select 'Sala de Vídeo'
where not exists (
  select 1
  from public.environments
  where lower(btrim(name)) = lower('Sala de Vídeo')
);

create type public.reservation_status as enum ('reserved', 'cancelled');

create table public.environment_reservations (
  id uuid primary key default gen_random_uuid(),
  environment_id uuid not null
    references public.environments (id) on delete cascade,
  teacher_id uuid not null
    references public.teachers (id) on delete cascade,
  class_id uuid references public.classes (id) on delete set null,
  reservation_date date not null,
  period smallint not null check (period between 1 and 20),
  notes text,
  status public.reservation_status not null default 'reserved',
  created_by uuid references public.profiles (id) on delete set null,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint reservation_notes_length
    check (notes is null or char_length(notes) <= 400),
  constraint reservation_cancel_consistency
    check (
      (status = 'reserved' and cancelled_at is null)
      or (status = 'cancelled' and cancelled_at is not null)
    )
);

create unique index environment_reservations_slot_unique
  on public.environment_reservations (environment_id, reservation_date, period)
  where status = 'reserved';

create index environment_reservations_teacher_idx
  on public.environment_reservations (teacher_id, reservation_date);
create index environment_reservations_date_idx
  on public.environment_reservations (reservation_date);

comment on table public.environment_reservations is
  'Reservas de ambientes por professor, em datas letivas e períodos.';

create trigger environment_reservations_set_updated_at
before update on public.environment_reservations
for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Validação
-- -----------------------------------------------------------------------------
create or replace function public.protect_reservation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_weekdays smallint[];
  v_periods smallint;
begin
  select active_weekdays, periods_per_day
  into v_weekdays, v_periods
  from public.school_settings
  where id = 1;

  if not (extract(isodow from new.reservation_date)::smallint = any (v_weekdays)) then
    raise exception 'A data escolhida não é dia letivo na semana da escola.'
      using errcode = '23514';
  end if;

  if new.period < 1 or new.period > v_periods then
    raise exception 'Período fora dos % períodos diários da escola.', v_periods
      using errcode = '23514';
  end if;

  if new.status = 'reserved' and new.reservation_date < current_date then
    raise exception 'Não é possível reservar uma data passada.'
      using errcode = '23514';
  end if;

  if not exists (
    select 1 from public.environments environment
    where environment.id = new.environment_id
      and environment.status = 'active'
  ) then
    raise exception 'O ambiente está inativo.' using errcode = '23514';
  end if;

  if not exists (
    select 1 from public.teachers teacher
    where teacher.id = new.teacher_id
      and teacher.status = 'active'
  ) then
    raise exception 'O professor está inativo.' using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke execute on function public.protect_reservation() from public;

create trigger environment_reservations_protect
before insert or update on public.environment_reservations
for each row execute function public.protect_reservation();

-- -----------------------------------------------------------------------------
-- RLS: professor vê e reserva apenas em nome próprio; equipe gerencia tudo.
-- -----------------------------------------------------------------------------
alter table public.environment_reservations enable row level security;

create policy environment_reservations_select_staff_or_own
on public.environment_reservations
for select
to authenticated
using (
  public.is_staff()
  or exists (
    select 1 from public.teachers teacher
    where teacher.id = environment_reservations.teacher_id
      and teacher.profile_id = auth.uid()
  )
);

create policy environment_reservations_insert_staff_or_own
on public.environment_reservations
for insert
to authenticated
with check (
  public.is_staff()
  or (
    status = 'reserved'
    and exists (
      select 1 from public.teachers teacher
      where teacher.id = environment_reservations.teacher_id
        and teacher.profile_id = auth.uid()
    )
  )
);

create policy environment_reservations_update_staff_or_own
on public.environment_reservations
for update
to authenticated
using (
  public.is_staff()
  or exists (
    select 1 from public.teachers teacher
    where teacher.id = environment_reservations.teacher_id
      and teacher.profile_id = auth.uid()
  )
)
with check (
  public.is_staff()
  or exists (
    select 1 from public.teachers teacher
    where teacher.id = environment_reservations.teacher_id
      and teacher.profile_id = auth.uid()
  )
);

grant select, insert, update on public.environment_reservations
  to authenticated;
grant all privileges on public.environment_reservations to service_role;

notify pgrst, 'reload schema';
