-- =============================================================================
-- Horaria — Inserção de perfis pela coordenação
--
-- Permite que admin e coordination criem perfis de acesso na tabela profiles
-- (usado na criação de usuários quando a chave de serviço do Supabase não está
-- configurada). A exclusão continua sendo lógica (status = 'inactive').
-- =============================================================================

create policy profiles_insert_staff
on public.profiles
for insert
to authenticated
with check (public.is_staff());
