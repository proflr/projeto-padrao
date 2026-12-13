-- =============================================================================
-- Horaria — Correção da assinatura de save_teacher
--
-- A 0005 criou a função com o parâmetro `p_payload`, mas a aplicação chama a
-- RPC com a chave `payload`. O PostgREST resolve funções pelo nome do
-- parâmetro e respondia PGRST202 ("Could not find the function ... with
-- parameter payload"). Aqui a função é recriada com o parâmetro `payload`.
-- =============================================================================

drop function if exists public.save_teacher(jsonb);

create or replace function public.save_teacher(payload jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_id uuid := nullif(payload ->> 'id', '')::uuid;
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
      btrim(payload ->> 'full_name'),
      nullif(btrim(coalesce(payload ->> 'functional_id', '')), ''),
      nullif(btrim(coalesce(payload ->> 'email', '')), ''),
      nullif(btrim(coalesce(payload ->> 'phone', '')), ''),
      nullif(payload ->> 'contract_hours', '')::numeric,
      coalesce(nullif(payload ->> 'weekly_teaching_periods', '')::smallint, 0),
      coalesce(nullif(payload ->> 'weekly_planning_periods', '')::smallint, 0),
      nullif(payload ->> 'profile_id', '')::uuid,
      nullif(btrim(coalesce(payload ->> 'notes', '')), '')
    )
    returning id into v_teacher_id;
  else
    update public.teachers set
      full_name = btrim(payload ->> 'full_name'),
      functional_id = nullif(btrim(coalesce(payload ->> 'functional_id', '')), ''),
      email = nullif(btrim(coalesce(payload ->> 'email', '')), ''),
      phone = nullif(btrim(coalesce(payload ->> 'phone', '')), ''),
      contract_hours = nullif(payload ->> 'contract_hours', '')::numeric,
      weekly_teaching_periods =
        coalesce(nullif(payload ->> 'weekly_teaching_periods', '')::smallint, 0),
      weekly_planning_periods =
        coalesce(nullif(payload ->> 'weekly_planning_periods', '')::smallint, 0),
      profile_id = nullif(payload ->> 'profile_id', '')::uuid,
      notes = nullif(btrim(coalesce(payload ->> 'notes', '')), '')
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
      coalesce(payload -> 'discipline_ids', '[]'::jsonb)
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

-- Recarrega o cache de schema do PostgREST após a troca da assinatura.
notify pgrst, 'reload schema';
