# Banco de dados (Supabase)

## Aplicar as migrações

Há duas formas. A primeira é a mais simples quando o projeto já está criado:

```bash
cd apps/web
DATABASE_URL="postgresql://postgres:SENHA@db.<ref>.supabase.co:5432/postgres" \
  npm run db:apply
```

O script aplica apenas as migrações pendentes, em ordem, cada uma em sua própria
transação, e registra o que já rodou em `public.schema_migrations`. A senha vem
do ambiente e nunca é gravada no repositório.

Alternativa manual: no **SQL Editor**, execute nesta ordem:

1. `migrations/0001_foundation.sql`
2. `migrations/0002_rls_policies.sql`
3. `migrations/0003_grants.sql`
4. `migrations/0004_disciplines.sql`
5. `migrations/0005_teachers.sql`
6. `migrations/0006_fix_save_teacher.sql`
7. `migrations/0007_classes.sql`
8. `migrations/0008_workload_guard.sql`
9. `migrations/0009_class_workload_guard.sql`
10. `migrations/0010_availability.sql`
11. `migrations/0011_environments.sql`
12. `migrations/0012_planning.sql`
13. `migrations/0013_schedule.sql`
14. `migrations/0014_simulations.sql`
15. `migrations/0015_schedule_integrity.sql`
16. `migrations/0016_reservations.sql`
17. `migrations/0017_reservation_wording.sql`
18. `migrations/0018_multi_reservation.sql`
19. `migrations/0019_reservation_occupancy.sql`
20. `migrations/0020_reservation_timezone.sql`
21. `migrations/0021_reservation_cancel.sql`
22. `migrations/0022_profiles_insert.sql`

Ou, com a Supabase CLI vinculada ao projeto:

```bash
supabase link --project-ref SEU_PROJECT_REF
supabase db push
```

> `0003_grants.sql` concede ao papel `authenticated` os privilégios de tabela e
> sequência que o PostgREST exige. Sem ele a aplicação recebe
> `permission denied for table profiles` — a checagem de GRANT acontece antes da
> RLS. As políticas continuam sendo a barreira efetiva: sem política, a operação
> é negada.

## Criar o primeiro administrador

Não há cadastro público. Crie a primeira conta em **Authentication > Users >
Add user** (marque o e-mail como confirmado) e promova o perfil:

```sql
update public.profiles
set role = 'admin'
where email = 'coordenacao@escola.com';
```

A partir daí, o administrador cria os demais usuários pela tela **Usuários e
permissões**.

Se o usuário foi criado antes das migrações, o perfil pode não existir. Nesse
caso, faça o backfill:

```sql
insert into public.profiles (id, full_name, email, role)
select id,
       coalesce(raw_user_meta_data ->> 'full_name', split_part(email, '@', 1)),
       lower(email),
       'admin'
from auth.users
where email = 'coordenacao@escola.com'
on conflict (id) do update set role = 'admin';
```

Em **Authentication > URL Configuration**, configure a Site URL e inclua
`/auth/callback` nas Redirect URLs para recuperação de senha.

## Modelo de segurança

- `profiles` espelha `auth.users`; o trigger `on_auth_user_created` cria o perfil
  com papel `teacher` por padrão.
- Funções `security definer` (`current_user_role`, `is_admin`, `is_staff`,
  `is_active_user`) são usadas pela RLS para evitar recursão.
- Usuário comum só altera nome/telefone do próprio perfil; papel, situação e
  e-mail são bloqueados por trigger.
- O último administrador ativo não pode ser rebaixado nem desativado.
- `audit_log` é somente inserção e leitura pela equipe; não há UPDATE/DELETE.
- A chave de serviço (`SUPABASE_SERVICE_ROLE_KEY`) só é usada no servidor para
  criação de usuários e nunca é exposta ao navegador.

## Unidade de carga horária

Todos os cálculos de horário usam **períodos de aula (hora-aula)**. A
configuração inicial é de 5 dias × 9 períodos = 45 períodos semanais por turma,
com 50 minutos cada. O banco não converte nem arredonda cargas horárias.

## Próximas migrações

A Etapa 2 adicionará professores, turmas, disciplinas, cargas horárias e
ambientes em novas migrações numeradas (`0003_...`). As migrações existentes não
devem ser editadas depois de aplicadas.
