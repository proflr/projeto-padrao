-- =============================================================================
-- Horaria — Reservas no fuso da escola
--
-- O trigger comparava a data da reserva com current_date (UTC no Supabase). No
-- fim do dia em America/Sao_Paulo o UTC já está no dia seguinte e uma reserva
-- válida para hoje era recusada como "data passada". A comparação passa a usar
-- o fuso configurado em school_settings.timezone, o mesmo da interface.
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
  v_timezone text;
  v_today date;
begin
  select active_weekdays, periods_per_day, timezone
  into v_weekdays, v_periods, v_timezone
  from public.school_settings
  where id = 1;

  v_today := (now() at time zone coalesce(v_timezone, 'America/Sao_Paulo'))::date;

  if not (extract(isodow from new.reservation_date)::smallint = any (v_weekdays)) then
    raise exception 'A data escolhida não é dia letivo na semana da escola.'
      using errcode = '23514';
  end if;

  if new.period < 1 or new.period > v_periods then
    raise exception 'Aula fora das % aulas diárias da escola.', v_periods
      using errcode = '23514';
  end if;

  if new.status = 'reserved' and new.reservation_date < v_today then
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
