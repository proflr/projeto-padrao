-- =============================================================================
-- Horaria — Endurecimento do acesso e da integridade dos horários
--
-- Corrige três brechas encontradas na revisão:
--   1. Qualquer usuário autenticado lia TODAS as versões e entradas, inclusive
--      rascunhos de outras pessoas. Agora professor/gestão leem apenas a versão
--      aprovada; professor vê apenas as próprias entradas.
--   2. Entradas de uma versão aprovada podiam ser inseridas/alteradas/apagadas
--      diretamente por quem tem escrita na tabela. Agora só rascunhos mudam.
--   3. A grade por turma precisa do nome dos professores, mas `teachers` é
--      restrita. `teacher_names()` expõe somente id e nome, respeitando papel.
-- =============================================================================

drop policy if exists schedule_versions_select_authenticated
  on public.schedule_versions;
drop policy if exists schedule_entries_select_authenticated
  on public.schedule_entries;

create policy schedule_versions_select_by_role
on public.schedule_versions
for select
to authenticated
using (
  public.is_staff()
  or (
    status = 'approved'
    and public.has_role(
      array['management', 'teacher']::public.user_role[]
    )
  )
);

create policy schedule_entries_select_by_role
on public.schedule_entries
for select
to authenticated
using (
  public.is_staff()
  or exists (
    select 1
    from public.schedule_versions version
    where version.id = schedule_entries.version_id
      and version.status = 'approved'
      and (
        public.has_role(array['management']::public.user_role[])
        or exists (
          select 1
          from public.teachers teacher
          where teacher.id = schedule_entries.teacher_id
            and teacher.profile_id = auth.uid()
        )
      )
  )
);

-- -----------------------------------------------------------------------------
-- Nomes de professor para grades e relatórios (sem contato, sem carga).
-- -----------------------------------------------------------------------------
create or replace function public.teacher_names()
returns table (id uuid, full_name text)
language sql
stable
security definer
set search_path = public
as $$
  select teacher.id, teacher.full_name
  from public.teachers teacher
  where public.is_staff()
    or public.has_role(array['management']::public.user_role[])
    or teacher.profile_id = auth.uid()
$$;

comment on function public.teacher_names() is
  'Somente id e nome do professor, respeitando o papel de quem consulta.';

revoke execute on function public.teacher_names() from public;
grant execute on function public.teacher_names() to authenticated;
grant execute on function public.teacher_names() to service_role;

-- -----------------------------------------------------------------------------
-- Versão aprovada é imutável: qualquer mudança precisa de nova simulação.
-- -----------------------------------------------------------------------------
create or replace function public.protect_schedule_version_entries()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_version_id uuid := coalesce(new.version_id, old.version_id);
  v_status public.schedule_version_status;
begin
  select status into v_status
  from public.schedule_versions
  where id = v_version_id;

  if v_status is not null and v_status <> 'draft' then
    raise exception
      'Horários aprovados não podem ser alterados. Crie uma nova simulação.'
      using errcode = '23514';
  end if;

  return coalesce(new, old);
end;
$$;

revoke execute on function public.protect_schedule_version_entries()
  from public;

drop trigger if exists schedule_entries_protect_version
  on public.schedule_entries;

create trigger schedule_entries_protect_version
before insert or update or delete on public.schedule_entries
for each row execute function public.protect_schedule_version_entries();

notify pgrst, 'reload schema';
