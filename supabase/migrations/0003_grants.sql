-- =============================================================================
-- Horaria — Privilégios de tabela (Etapa 1)
--
-- A RLS é a barreira efetiva: sem política, a operação é negada. Ainda assim,
-- o papel `authenticated` precisa de GRANT nas tabelas e sequências para que o
-- PostgREST consiga avaliar as políticas. Sem isso o erro é
-- "permission denied for table ...", que acontece antes da RLS.
-- =============================================================================

grant usage on schema public to anon, authenticated, service_role;

-- profiles: leitura e atualização são filtradas pelas políticas da RLS.
-- INSERT acontece apenas pelo trigger (security definer) ou pela service role.
-- DELETE não é permitido: contas são desativadas, nunca apagadas.
grant select, update on public.profiles to authenticated;

-- school_settings: linha única, leitura para contas ativas e escrita para a equipe.
grant select, update on public.school_settings to authenticated;

-- audit_log: somente leitura da equipe e inserção em nome próprio.
grant select, insert on public.audit_log to authenticated;

-- A chave de serviço administra o schema (usada apenas no servidor).
grant all privileges on public.profiles to service_role;
grant all privileges on public.school_settings to service_role;
grant all privileges on public.audit_log to service_role;

-- audit_log.id é uma identity column: inserir exige uso da sequência.
grant usage, select on all sequences in schema public to authenticated, service_role;
