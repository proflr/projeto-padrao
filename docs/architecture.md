# Arquitetura

## Visão geral

```
Navegador
   │
   ▼
Next.js (apps/web)
   ├── App Router / Server Components  → interface
   ├── Server Actions                  → comandos do usuário
   ├── Serviços (src/lib/services)     → regras de negócio
   ├── Acesso a dados (src/lib/data)   → consultas tipadas
   └── Supabase JS (server/client)     → autenticação e persistência
   │
   ▼
PostgreSQL (Supabase) + Row Level Security
   │
   ▼
Motor OR-Tools (engine/, Etapa 5) ── API interna autenticada
```

Nenhuma regra de negócio crítica vive em componentes visuais. Componentes chamam
Server Actions; Server Actions validam entrada, verificam permissões e delegam para
serviços; serviços acessam dados via clientes Supabase tipados.

## Camadas

| Camada            | Local                     | Responsabilidade                                  |
| ----------------- | ------------------------- | ------------------------------------------------- |
| Interface         | `src/app`, `src/components` | Renderização, formulários, feedback ao usuário  |
| Ações             | `src/app/**/actions.ts`   | Entrada de comandos, validação e revalidação      |
| Serviços          | `src/lib/services`        | Regras de negócio, autorização, auditoria         |
| Dados             | `src/lib/data`            | Consultas tipadas ao banco                        |
| Permissões        | `src/lib/auth`            | Sessão, papéis e capacidades                      |
| Validação         | `src/lib/validation`      | Schemas Zod compartilhados                        |
| Banco             | `supabase/migrations`     | Schema, funções, triggers e RLS                   |

## Autenticação e autorização

- Supabase Auth (e-mail + senha). Cadastro público desativado: usuários são
  criados por administradores.
- `src/proxy.ts` renova a sessão a cada requisição.
- Toda página autenticada usa `getSessionUser()`; toda Server Action usa
  `getAuthorizedSession(capability)`.
- A matriz de capacidades (`src/lib/auth/permissions.ts`) é a fonte de verdade na
  aplicação. O banco reforça o acesso com RLS e funções `security definer`.
- Quatro papéis: `admin`, `coordination`, `teacher`, `management`.

### Capacidades por papel (resumo)

| Capacidade            | Admin | Coordenação | Professor | Gestão |
| --------------------- | :---: | :---------: | :-------: | :----: |
| users.manage          |  ✅   |             |           |        |
| users.view            |  ✅   |     ✅      |           |        |
| settings.manage       |  ✅   |     ✅      |           |        |
| school.manage         |  ✅   |     ✅      |           |        |
| availability.submit   |  ✅   |     ✅      |    ✅     |        |
| availability.review   |  ✅   |     ✅      |           |        |
| schedule.manage       |  ✅   |     ✅      |           |        |
| schedule.view         |  ✅   |     ✅      |           |   ✅   |
| schedule.view.own     |  ✅   |     ✅      |    ✅     |   ✅   |
| reports.view          |  ✅   |     ✅      |           |   ✅   |
| export.manage         |  ✅   |     ✅      |           |   ✅   |
| import.manage         |  ✅   |     ✅      |           |        |
| ai.use                |  ✅   |     ✅      |           |        |
| history.view          |  ✅   |     ✅      |           |        |

## Banco de dados (Etapa 1)

- `profiles` — espelho de `auth.users` com nome, e-mail, papel e situação.
- `school_settings` — configuração institucional única (dias, períodos, duração).
- `audit_log` — trilha de auditoria de operações sensíveis.

Regras aplicadas no banco:

- Trigger em `auth.users` cria o perfil com papel `teacher` por padrão.
- Trigger impede que usuários comuns alterem papel, situação ou e-mail.
- Trigger impede remover o último administrador ativo.
- RLS: usuário lê o próprio perfil; equipe lê perfis; apenas admin atualiza
  acessos; configurações são lidas por usuários ativos e alteradas por
  admin/coordenação; auditoria é gravada e lida pela equipe.

## Banco de dados (Etapa 2 — Gestão escolar)

- `disciplines` — componentes curriculares, com sigla, cor, períodos de referência
  por turma, aulas consecutivas, exigência de ambiente e situação.
- `teachers` — cadastro docente com matrícula, contato, horas contratuais
  (informativas), períodos semanais de regência e de planejamento, vínculo
  opcional com a conta de acesso e situação.
- `teacher_disciplines` — habilitações do professor, base das restrições do motor.
- `classes` — turmas com ano/série, turno, alunos, dias letivos, períodos diários e
  capacidade semanal calculada (dias × períodos).
- `class_disciplines` — grade semanal de cada turma: períodos por disciplina e
  professor responsável (opcional).

Regras aplicadas no banco:

- Carga é sempre contada em períodos (hora-aula); o valor efetivo por disciplina
  fica na grade da turma, não em uma conversão de horas.
- `save_teacher(jsonb)` grava professor e habilitações em uma única transação.
  Se uma disciplina falhar, nada é gravado — evita cadastro parcial.
- `save_class(jsonb)` grava a turma e sua grade em uma única transação. Recusa a
  gravação quando a soma dos períodos não fecha a capacidade da turma, quando o
  professor não é habilitado na disciplina ou quando a atribuição ultrapassa a
  carga de regência cadastrada.
- O trigger `teachers_protect_workload` impede reduzir a regência de um professor
  abaixo dos períodos já atribuídos em turmas. O trigger
  `class_disciplines_protect_workload` repete a conferência em qualquer gravação
  da grade, mesmo fora da função de salvamento. O módulo **Cargas horárias**
  expõe a conferência e o ajuste, mas a regra vale para qualquer caminho.
- Nome/sigla de disciplina, matrícula, e-mail, conta vinculada e nome de turma são
  únicos.
- Exclusão é lógica: `status = inactive`. Não há `DELETE` para a equipe.
- RLS: a equipe gerencia os cadastros; o professor lê apenas o próprio cadastro
  docente e suas habilitações, e todos os usuários autenticados leem turmas e
  grades; o papel anônimo não acessa as tabelas.

## Banco de dados (Etapa 3/4 — Disponibilidades e Planejamentos)

- `availability_submissions` — um envio por professor, com situação
  (`draft`, `submitted`, `approved`, `rejected`, `changes_requested`), observações
  e registro da análise (autor e data).
- `availability_slots` — períodos marcados como `unavailable` ou `preferred` na
  semana. Período sem marcação é considerado disponível.
- `planning_categories` — categorias de planejamento com chave estável, cor,
  exigência de presença, períodos de referência e dias/períodos permitidos.

Regras:

- A escrita de disponibilidade passa apenas por `save_availability(jsonb)` e
  `review_availability(jsonb)`; as tabelas concedem somente leitura ao papel
  `authenticated`, impedindo que o professor altere a própria situação.
- `save_availability` resolve o professor pela sessão quando quem chama não é da
  equipe, valida cada período contra a semana letiva configurada e, ao reenviar,
  limpa a análise anterior.
- `review_availability` exige `is_staff()` e só decide envios em `submitted`.
- Planejamento nunca entra na grade da turma: as categorias alimentam somente a
  grade individual do professor e a contagem separada de regência/planejamento.

## Banco de dados (Etapa 2/4 — Ambientes escolares)

- `environments` — laboratórios e biblioteca, com capacidade, restrições e
  situação.
- `environment_disciplines` / `environment_teachers` / `environment_classes` —
  elegibilidade e autorizações de uso.
- `environment_blocks` — períodos em que o ambiente está indisponível; a
  disponibilidade é a semana letiva menos os bloqueios.

Regras:

- `save_environment(jsonb)` grava o ambiente, os vínculos e os bloqueios em uma
  única transação, validando os bloqueios contra a semana letiva.
- Um ambiente não pode receber duas atividades simultâneas: reservas ativas são
  exclusivas por dia e aula, e o motor trata o ambiente como recurso exclusivo
  por período.
- Exclusão é lógica: ambientes são desativados.

### Reservas de ambientes

- `environment_reservations` guarda reservas por professor, data e aula, com
  turma opcional e observações. A exclusão é lógica (`cancelled`).
- `save_reservations(jsonb)` grava uma ou várias aulas em uma única transação:
  se qualquer aula estiver ocupada ou fora das regras, nada é gravado.
- Um índice único parcial impede duas reservas ativas no mesmo ambiente, data e
  aula.
- O trigger `protect_reservation` exige dia letivo da semana configurada, data
  não passada (no fuso da escola), aula válida e ambiente/professor ativos.
- Cancelar é sempre permitido: a validação não bloqueia a exclusão lógica nem
  quando o ambiente ou o professor foi desativado depois da reserva.
- RLS: reservas ativas são visíveis a qualquer usuário autenticado, para que a
  grade mostre a ocupação real do ambiente; o histórico cancelado fica restrito
  ao dono e à equipe. O professor reserva e cancela apenas em nome próprio; a
  equipe gerencia todas. Professores acessam a janela `/reservations`, com grade
  semanal do ambiente e calendário da semana letiva.
- A "Sala de Vídeo" foi adicionada aos ambientes iniciais.

## Motor de montagem (Etapas 5/6)

- `engine/` — serviço Python com **OR-Tools CP-SAT**, exposto por FastAPI em
  `POST /solve` e `GET /health`. O contrato JSON fica em
  `engine/horaria/models.py` e é espelhado tipado em
  `apps/web/src/lib/schedule/build-request.ts`.
- A aplicação web monta o problema a partir dos dados reais (turmas, grades,
  professores, cargas, disponibilidades, ambientes e categorias de planejamento)
  e chama o motor em `ENGINE_URL` (padrão `http://127.0.0.1:8000`).
- Restrições obrigatórias do modelo: todas as aulas distribuídas; uma aula por
  turma/período; uma atividade por professor/período; indisponibilidade
  respeitada; ambiente único por período e compatível; carga de regência nunca
  ultrapassada; planejamento separado e fora da grade da turma.
- Só depois das restrições o CP-SAT otimiza preferências, janelas vazias,
  concentração de disciplinas no dia e aulas consecutivas indevidas. Sem solução
  válida, o motor devolve `infeasible` com diagnósticos e nenhuma grade.

## Banco de dados (Etapa 6 — Versões de horário)

- `schedule_versions` — cada montagem é uma versão (`draft`, `approved`,
  `superseded`, `archived`) com estatísticas, diagnósticos do motor, autor e
  registro de aprovação.
- `schedule_entries` — aulas (`lesson`) e planejamentos (`planning`) da versão.
  Planejamento não possui turma; a grade da turma filtra apenas aulas.
- Índices únicos garantem no banco: uma turma por período, um professor por
  período (aula ou planejamento) e um ambiente por período.
- O trigger `protect_schedule_entry` recusa período fora da semana letiva,
  professor indisponível, ambiente bloqueado ou sem elegibilidade/autorização.
- `save_schedule_version(jsonb)` grava a versão e todas as entradas em uma
  transação; só rascunhos podem ser alterados.
- `approve_schedule_version(jsonb)` aprova um rascunho, substitui a versão
  aprovada anterior e impede aprovação de versão vazia. Nunca há sobrescrita
  silenciosa: a aprovação é explícita e auditada.
- Ajustes manuais em rascunho passam pelas mesmas validações do banco e da
  camada de serviço; a grade aprovada só muda por nova versão.
- Versões aprovadas são imutáveis: o trigger `schedule_entries_protect_version`
  recusa qualquer inserção, alteração ou remoção de entradas fora de rascunho.
- A leitura é por papel: equipe vê tudo; gestão e professor veem apenas a versão
  aprovada; o professor vê apenas as próprias entradas. `teacher_names()` expõe
  somente id e nome para as grades, sem contato nem carga.
- A aprovação feita pela aplicação recusa versões com conflito crítico, mesmo
  que o registro exista no banco.

## Simulação e conflitos (Etapa 7)

- `schedule_versions.base_version_id` identifica uma simulação: `duplicate_schedule_version`
  copia a versão de origem para um rascunho novo em uma transação. A origem não
  é tocada; a comparação em `lib/schedule/diff.ts` mostra o que entra e o que sai.
- A simulação é editada como qualquer rascunho (mover, remover, completar) e só
  substitui a grade aprovada quando a coordenação aprova. Descartar é exclusão
  lógica (`archived`).
- `lib/schedule/conflicts.ts` concentra o detector: conflitos de cadastro
  (grade da turma, carga docente, disciplina sem professor, ambiente sem
  autorização, disponibilidade pendente) e conflitos da versão (aulas
  obrigatórias faltantes ou em excesso, indisponibilidade desrespeitada,
  ambiente bloqueado/incompatível, planejamento fora das regras, carga
  excedida). Cada ocorrência traz gravidade, entidades, dia/período e sugestão.
- A janela `/conflicts` analisa a versão escolhida (padrão: aprovada em vigor) e
  sempre exibe os conflitos de cadastro.
- A aba **Montagem** mantém a prévia completa da versão escolhida (por turma,
  por professor e a matriz geral por dia) e, após gerar, recarrega com a nova
  grade em vez de sair da página.
- O **Histórico** (`/schedule/history`) lista todas as versões com autor,
  aprovação e resultados do motor. Restaurar cria um novo rascunho a partir da
  versão escolhida: o histórico nunca é sobrescrito e a grade aprovada só muda
  por nova aprovação.

## Assistente de IA (Etapa 8)

- `lib/ai/` concentra o cliente do provedor (API compatível com Chat
  Completions), o ciclo do agente e as ferramentas autorizadas.
- O modelo nunca acessa o banco: ele só pede ferramentas, executadas no
  servidor com as mesmas permissões e regras de negócio da aplicação
  (`ai.use`).
- Ferramentas: consultar a escola, listar versões, detectar conflitos, listar
  entradas, montar horários (rascunho), criar simulação, mover atividade em
  rascunho e otimizar um rascunho com conflitos.
- **Não existe ferramenta de aprovação**: a grade oficial só muda pela ação
  humana na tela da versão. O uso do assistente e as ferramentas acionadas são
  registrados na auditoria (`assistant.used`).
- Configuração por `AI_API_KEY`, `AI_MODEL` e `AI_BASE_URL` (opcional). A
  chave fica somente no servidor; sem configuração a tela mostra o aviso e o
  assistente fica desabilitado.

## Importação, exportação e relatórios (Etapa 9)

- **Importação** (`/import`): a planilha `.xlsx` é lida em memória por `exceljs`,
  validada contra os cadastros atuais (`lib/import/validate.ts`, função pura) e
  só é gravada após confirmação explícita e sem erros. O relatório mostra
  erros, avisos e cada registro que será criado ou atualizado. Registros
  existentes de ambiente não são alterados; turmas sem grade no arquivo são
  mantidas. A gravação reusa `save_teacher`, `save_class` e `save_environment`.
- **Exportação** (`/exports` e `/api/export`): XLSX real com as abas Horários
  das turmas, Horários dos professores, Carga horária, Planejamento docente e
  Resumo geral; PDF real em A4 paisagem; escopo geral, por turma ou por
  professor. A versão exportada é identificada e pode ser qualquer uma,
  aprovada ou rascunho.
- **Impressão** (`/print/[versionId]`): visualização prévia por turma ou
  professor com layout de impressão.
- **Relatórios** (`/reports`): grade em vigor, indicadores de preenchimento,
  carga docente (coordenação) e atalhos de exportação por versão.
- Os modelos de importação são baixados em `/api/import-template`, com abas de
  exemplo e instruções.

## Testes

- Regras de permissão e schemas de validação: Vitest (`src/lib/**/*.test.ts`).
- Banco: `src/db/schema.test.ts` executa as migrações reais em PostgreSQL WASM
  (PGlite) com um stub do schema `auth`. Verifica triggers, RLS, imutabilidade da
  auditoria e a proteção do último administrador.
- Antes de concluir uma etapa: `npm run typecheck`, `npm run lint`, `npm test`
  e `npm run build`.

## Decisões

- Carga horária é sempre contada em períodos de 50 minutos (regra do projeto).
  Nenhuma conversão automática ou arredondamento será feito no banco.
- Planejamento docente nunca é exposto na grade de turma: as categorias e
  regras ficam em `planning_categories`, e o motor usará tipos de alocação
  distintos para regência e planejamento.
- Simulações sempre operam sobre cópias; a versão aprovada só muda após
  aprovação explícita (Etapa 7).
- Segredos só em variáveis de ambiente; a chave de serviço nunca cruza para o
  cliente.
