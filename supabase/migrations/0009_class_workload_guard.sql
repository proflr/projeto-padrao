-- =============================================================================
-- Horaria — Proteção da carga em qualquer gravação da grade (Etapa 2)
--
-- A 0008 protege a carga pela função save_class e pelo trigger em teachers.
-- Como a equipe também tem privilégio de escrita direta em class_disciplines,
-- esta migração garante a mesma regra no nível da tabela: nenhuma linha da
-- grade pode fazer o professor ultrapassar a regência cadastrada.
-- =============================================================================

create or replace function public.protect_class_workload()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_load smallint;
  v_allocated integer;
begin
  if new.teacher_id is null then
    return new;
  end if;

  select t.weekly_teaching_periods
  into v_load
  from public.teachers t
  where t.id = new.teacher_id;

  if v_load is null then
    raise exception 'Professor não encontrado.'
      using errcode = '23503';
  end if;

  -- Soma os demais vínculos do professor, ignorando a própria linha quando a
  -- operação é uma atualização (a chave primária identifica o registro).
  select coalesce(sum(cd.weekly_periods), 0)
  into v_allocated
  from public.class_disciplines cd
  where cd.teacher_id = new.teacher_id
    and not (
      cd.class_id = new.class_id
      and cd.discipline_id = new.discipline_id
    );

  if v_allocated + new.weekly_periods > v_load then
    raise exception
      'A carga do professor ultrapassaria os % períodos cadastrados (já atribuídos: %).',
      v_load, v_allocated
      using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke execute on function public.protect_class_workload() from public;

drop trigger if exists class_disciplines_protect_workload
  on public.class_disciplines;

create trigger class_disciplines_protect_workload
before insert or update of teacher_id, weekly_periods
on public.class_disciplines
for each row execute function public.protect_class_workload();
