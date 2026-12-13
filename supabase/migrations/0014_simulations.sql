-- =============================================================================
-- Horaria — Simulações de alterações (Etapa 7)
--
-- Uma simulação é um rascunho criado a partir de uma versão existente
-- (normalmente a aprovada). O rascunho recebe uma cópia das entradas e pode ser
-- editado, comparado e aprovado. A versão de origem permanece intacta até a
-- aprovação.
-- =============================================================================

alter table public.schedule_versions
  add column base_version_id uuid
    references public.schedule_versions (id) on delete set null;

create index schedule_versions_base_idx
  on public.schedule_versions (base_version_id);

comment on column public.schedule_versions.base_version_id is
  'Versão de origem quando o rascunho é uma simulação de alterações.';

-- -----------------------------------------------------------------------------
-- Cópia atômica da versão de origem
-- -----------------------------------------------------------------------------
create or replace function public.duplicate_schedule_version(payload jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_source uuid := nullif(payload ->> 'source_version_id', '')::uuid;
  v_source_name text;
  v_name text;
  v_new uuid;
begin
  if not public.is_staff() then
    raise exception 'Apenas a coordenação pode iniciar simulações.'
      using errcode = '42501';
  end if;

  select name into v_source_name
  from public.schedule_versions
  where id = v_source;

  if v_source_name is null then
    raise exception 'Versão de origem não encontrada.'
      using errcode = 'P0002';
  end if;

  v_name := btrim(coalesce(
    nullif(payload ->> 'name', ''),
    'Simulação de ' || v_source_name
  ));

  insert into public.schedule_versions (
    name,
    status,
    mode,
    base_version_id,
    created_by
  ) values (
    v_name,
    'draft',
    'manual',
    v_source,
    auth.uid()
  )
  returning id into v_new;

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
  )
  select
    v_new,
    kind,
    class_id,
    discipline_id,
    teacher_id,
    environment_id,
    planning_category_id,
    weekday,
    period,
    locked
  from public.schedule_entries
  where version_id = v_source;

  return v_new;
end;
$$;

comment on function public.duplicate_schedule_version(jsonb) is
  'Cria um rascunho de simulação copiando as entradas de uma versão existente.';

revoke execute on function public.duplicate_schedule_version(jsonb) from public;
grant execute on function public.duplicate_schedule_version(jsonb) to authenticated;
grant execute on function public.duplicate_schedule_version(jsonb) to service_role;

notify pgrst, 'reload schema';
