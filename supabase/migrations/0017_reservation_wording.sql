-- =============================================================================
-- Horaria — Vocabulário de reservas
--
-- Na reserva de ambientes a unidade é a AULA (hora-aula de 50 minutos), não o
-- "período". A regra é a mesma; muda apenas a mensagem apresentada ao usuário.
-- =============================================================================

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
    raise exception 'Aula fora das % aulas diárias da escola.', v_periods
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
