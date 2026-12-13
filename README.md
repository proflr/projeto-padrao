# Horaria

Plataforma inteligente de montagem de horários escolares.

Monorepo com a aplicação web em `apps/web` (Next.js + TypeScript + Tailwind CSS), o
banco de dados em `supabase/migrations` (PostgreSQL + RLS) e o motor de otimização
em `engine` (Python + OR-Tools CP-SAT).

## Requisitos

- Node.js 22+ (testado com Node 26)
- npm 10+
- Um projeto Supabase (cloud) com PostgreSQL e Auth habilitados
- Python 3.12+ (somente a partir da Etapa 5)

## Configuração

1. Instale as dependências:

   ```bash
   npm install --prefix apps/web
   ```

2. Copie `apps/web/.env.example` para `apps/web/.env.local` e preencha:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://SEU-PROJETO.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   SUPABASE_SERVICE_ROLE_KEY=...
   ```

   A chave de serviço é usada apenas no servidor (criação de usuários) e nunca é
   enviada ao navegador. `ENGINE_URL` aponta para o motor de montagem (padrão
   `http://127.0.0.1:8000`). O assistente de IA usa `AI_API_KEY`, `AI_MODEL` e,
   opcionalmente, `AI_BASE_URL` (API compatível com Chat Completions); sem elas
   a janela do assistente mostra o aviso de configuração.

3. Aplique as migrações no Supabase (SQL Editor ou Supabase CLI):

   - `supabase/migrations/0001_foundation.sql`
   - `supabase/migrations/0002_rls_policies.sql`

   Em **Authentication > URL Configuration**, defina a Site URL e adicione
   `http://localhost:3000/auth/callback` (e a URL de produção) em Redirect URLs.

4. Crie o primeiro usuário no painel do Supabase (Authentication > Users) e
   promova-o a administrador:

   ```sql
   update public.profiles
   set role = 'admin', full_name = 'Seu Nome'
   where email = 'seu-email@escola.com';
   ```

5. Prepare o motor de montagem (Python 3.12+):

   ```powershell
   cd engine
   python -m venv .venv
   .venv\Scripts\python -m pip install -r requirements.txt -r requirements-dev.txt
   .venv\Scripts\python -m uvicorn horaria.main:app --host 127.0.0.1 --port 8000
   ```

6. Rode a aplicação em outro terminal:

   ```bash
   npm run dev --prefix apps/web
   ```

   Acesse http://localhost:3000.

## Scripts

| Script              | Descrição                         |
| ------------------- | --------------------------------- |
| `npm run dev`       | Servidor de desenvolvimento       |
| `npm run build`     | Build de produção                 |
| `npm run lint`      | ESLint                            |
| `npm run typecheck` | Verificação de tipos              |
| `npm test`          | Testes unitários e do banco       |

No motor: `.venv\Scripts\python -m pytest -q`.

Os testes de banco executam as migrações reais em um PostgreSQL WASM (PGlite),
com um stub mínimo do schema `auth`, e verificam triggers, RLS e a proteção do
último administrador.

## Estrutura

```
apps/web/            Aplicação Next.js (App Router)
  src/app/           Rotas e layouts
  src/components/    Componentes de interface
  src/lib/           Regras de negócio, dados, permissões e validação
  src/proxy.ts       Renovação de sessão Supabase
supabase/migrations/ Schema PostgreSQL + Row Level Security
docs/                Documentação de arquitetura
engine/              Motor de otimização (Python + OR-Tools CP-SAT)
```

## Etapas

O desenvolvimento segue o plano do `CLAUDE.md`. Já estão implementadas:

- **Etapa 1 — Fundação**: autenticação, perfis, permissões por papel,
  configurações institucionais e auditoria.
- **Etapa 2 — Gestão escolar**: disciplinas, professores, turmas, cargas
  horárias e ambientes.
- **Etapa 3/4**: disponibilidades docentes com análise da coordenação e
  categorias de planejamento.
- **Etapa 5/6**: motor CP-SAT, montagem, grades por turma e professor, ajuste
  manual em rascunho e aprovação de versões.
- **Etapa 7/8**: detector de conflitos, simulações comparadas e assistente de IA
  com ferramentas autorizadas (consulta, montagem, otimização de conflitos).
