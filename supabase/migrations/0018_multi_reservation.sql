-- =============================================================================
-- Horaria — Reserva de várias aulas
--
-- Uma reserva pode abranger mais de uma aula do dia. A gravação é atômica: se
-- qualquer aula estiver ocupada ou fora das regras, nenhuma é gravada.
-- =============================================================================

create or replace function public.save_reservations(payload jsonb)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_period smallint;
  v_count integer := 0;
begin
  for v_period in
    select distinct value::smallint
    from jsonb_array_elements_text(
      coalesce(payload -> 'periods', '[]'::jsonb)
    )
    order by value::smallint
  loop
    insert into public.environment_reservations (
      environment_id,
      teacher_id,
      class_id,
      reservation_date,
      period,
      notes,
      created_by
    ) values (
      nullif(payload ->> 'environment_id', '')::uuid,
      nullif(payload ->> 'teacher_id', '')::uuid,
      nullif(payload ->> 'class_id', '')::uuid,
      (payload ->> 'reservation_date')::date,
      v_period,
      nullif(btrim(coalesce(payload ->> 'notes', '')), ''),
      auth.uid()
    );

    v_count := v_count + 1;
  end loop;

  if v_count = 0 then
    raise exception 'Selecione ao menos uma aula.'
      using errcode = '22023';
  end if;

  return v_count;
end;
$$;

comment on function public.save_reservations(jsonb) is
  'Reserva uma ou mais aulas do mesmo ambiente/dia em uma única transação.';

revoke execute on function public.save_reservations(jsonb) from public;
grant execute on function public.save_reservations(jsonb) to authenticated;
grant execute on function public.save_reservations(jsonb) to service_role;
