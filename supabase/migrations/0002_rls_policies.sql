-- =============================================================================
-- Horaria — Row Level Security (Etapa 1)
-- Princípio: negar por padrão. Toda política é explícita por operação.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- profiles
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;

-- Cada usuário lê o próprio perfil; a equipe de coordenação lê todos.
create policy profiles_select_own_or_staff
on public.profiles
for select
to authenticated
using (id = auth.uid() or public.is_staff());

-- Usuário atualiza apenas o próprio registro (campos sensíveis são protegidos
-- pelo trigger profiles_protect_fields).
create policy profiles_update_own
on public.profiles
for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid());

-- Administrador gerencia papéis e situações.
create policy profiles_update_admin
on public.profiles
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- Inserção ocorre via trigger (security definer) ou service role.
-- Não há política de INSERT para usuários comuns.

-- Exclusão nunca é feita diretamente: use status = 'inactive'.
-- Não há política de DELETE.

-- -----------------------------------------------------------------------------
-- school_settings
-- -----------------------------------------------------------------------------
alter table public.school_settings enable row level security;

create policy school_settings_select_active_users
on public.school_settings
for select
to authenticated
using (public.is_active_user());

create policy school_settings_update_staff
on public.school_settings
for update
to authenticated
using (public.is_staff())
with check (public.is_staff());

-- -----------------------------------------------------------------------------
-- audit_log
-- -----------------------------------------------------------------------------
alter table public.audit_log enable row level security;

-- Apenas a equipe consulta a auditoria.
create policy audit_log_select_staff
on public.audit_log
for select
to authenticated
using (public.is_staff());

-- A equipe registra eventos em nome próprio. A chave de serviço pode inserir
-- com actor_id nulo (operações administrativas).
create policy audit_log_insert_staff
on public.audit_log
for insert
to authenticated
with check (public.is_staff() and actor_id = auth.uid());

-- Auditoria é imutável: sem UPDATE e sem DELETE.
