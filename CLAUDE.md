# PLATAFORMA INTELIGENTE DE MONTAGEM DE HORÁRIOS ESCOLARES

## 1. IDENTIDADE E OBJETIVO DO PROJETO

Você atuará como engenheiro de software responsável pelo desenvolvimento de uma plataforma web profissional para gestão escolar e montagem inteligente de horários.

O objetivo é construir uma aplicação completa, funcional, segura, intuitiva e preparada para utilização em instituições de ensino.

A plataforma deverá automatizar o processo de organização dos horários escolares, permitindo que a coordenação cadastre professores, turmas, disciplinas, cargas horárias, disponibilidades, ambientes e restrições.

O sistema deverá utilizar três componentes integrados:

1. **Sistema de gestão escolar:** responsável pelos cadastros, dados, usuários, permissões e armazenamento.
2. **Motor matemático de otimização:** responsável por calcular e organizar os horários respeitando as restrições.
3. **Agente de inteligência artificial:** responsável por interpretar solicitações em linguagem natural, analisar situações e solicitar operações ao sistema.

A plataforma deverá ter uma experiência moderna, inspirada funcionalmente em soluções como aSc TimeTables e Tiza.app, mas com identidade visual própria.

**IMPORTANTE:** Não desenvolver apenas um protótipo visual. O objetivo é construir um produto real, com banco de dados, autenticação, regras de negócio, operações funcionais e integração entre os módulos.

---

## 2. REGRAS FUNDAMENTAIS E DEFINITIVAS

Estas regras são obrigatórias e devem ser respeitadas durante todo o desenvolvimento.

### 2.1. Organização escolar

Configuração inicial:

- Dias letivos: segunda-feira a sexta-feira.
- Períodos por dia: 9.
- Duração de cada período: 50 minutos.
- Total inicial: 45 períodos semanais por turma.
- Cada turma possui sua própria distribuição semanal de disciplinas.
- Cada professor possui carga horária individual configurável.

Essas configurações deverão ser parametrizáveis para permitir adaptações futuras.

### 2.2. Unidade de contabilização da carga horária

**REGRA DEFINITIVA: toda a organização da carga horária utilizada na montagem dos horários será contabilizada em períodos de aula (hora-aula), cada um com duração de 50 minutos.**

O sistema deverá:

- Contabilizar aulas em períodos de 50 minutos.
- Registrar a quantidade semanal de períodos de cada professor.
- Registrar a quantidade semanal de períodos de cada disciplina.
- Registrar separadamente os períodos de regência e planejamento.
- Impedir que sejam criadas aulas fictícias para completar cargas horárias.
- Não converter automaticamente cargas em períodos utilizando arredondamentos.
- Validar inconsistências entre as cargas cadastradas e as quantidades de períodos.

O sistema poderá armazenar informações contratuais complementares, mas não deverá misturar essas informações com a unidade utilizada pelo motor de montagem.

### 2.3. Planejamento docente

O planejamento deverá aparecer exclusivamente na grade individual do professor.

É proibido apresentar atividades de planejamento na grade de horários das turmas.

Categorias:

- Regência.
- Planejamento presencial.
- Planejamento coletivo.
- Planejamento por área.
- Planejamento domiciliar.
- Reuniões pedagógicas.
- Horários livres.

Cada categoria deverá possuir identificação visual própria.

O planejamento domiciliar deverá ser diferenciado dos demais tipos de planejamento.

A coordenação poderá definir os períodos e as regras permitidas para cada categoria.

### 2.4. Distribuição de referência

O sistema deverá permitir configurar individualmente a distribuição de carga horária dos professores.

Como referência inicial, poderá existir uma configuração institucional para professores com regime contratual de 40 horas, contemplando a distribuição informada pela escola.

Essa configuração não deverá ser aplicada indiscriminadamente a todos os professores.

A quantidade efetiva de períodos deverá ser cadastrada e validada de acordo com as regras institucionais aplicáveis.

---

## 3. ARQUITETURA TECNOLÓGICA

Adotar preferencialmente a seguinte arquitetura:

### Front-end
- React.
- Next.js.
- TypeScript.
- Tailwind CSS.
- Biblioteca moderna de componentes.

### Banco de dados e autenticação
- Supabase.
- PostgreSQL.
- Supabase Auth.
- Row Level Security (RLS).

### Motor de otimização
- Python.
- Google OR-Tools.
- CP-SAT para programação por restrições.

### Agente de inteligência artificial
- Integração com modelo de linguagem por API.
- Comunicação estruturada com o backend.
- Ferramentas autorizadas para consulta, análise e solicitação de operações.

### Controle de versão
- Git.
- GitHub.

### Exportações
- Geração real de arquivos XLSX.
- Geração de documentos PDF.
- Impressão com visualização prévia.

A arquitetura deverá separar adequadamente interface, regras de negócio, banco de dados e motor de otimização.

Não concentrar toda a lógica em componentes visuais.

Não expor chaves de API, credenciais ou informações sensíveis no front-end.

---

## 4. MÓDULOS DO SISTEMA

Desenvolver os seguintes módulos:

1. Dashboard.
2. Professores.
3. Turmas.
4. Disciplinas.
5. Cargas horárias.
6. Disponibilidades.
7. Ambientes escolares.
8. Planejamentos.
9. Montagem de horários.
10. Grade por turma.
11. Grade por professor.
12. Detector de conflitos.
13. Simulação de alterações.
14. Assistente de inteligência artificial.
15. Importação de dados.
16. Exportação de horários.
17. Relatórios.
18. Usuários e permissões.
19. Configurações.
20. Histórico de versões.

Cada módulo deverá possuir operações reais e integração com o banco de dados.

---

## 5. CADASTRO DE PROFESSORES

Criar cadastro com:

- Nome completo.
- Identificação funcional.
- E-mail.
- Telefone.
- Disciplinas habilitadas.
- Turmas em que pode atuar.
- Carga horária contratual.
- Quantidade semanal de períodos de regência.
- Quantidade de períodos de planejamento.
- Categorias de planejamento.
- Disponibilidade semanal.
- Preferências.
- Restrições.
- Observações.

O cadastro deverá permitir editar, consultar, ativar e desativar professores.

Não excluir registros que possuam vínculos históricos importantes sem tratamento adequado.

### Portal do professor

Cada professor deverá possuir acesso individual.

Funcionalidades:

- Consultar seus dados.
- Informar disponibilidade semanal.
- Indicar períodos indisponíveis.
- Indicar períodos preferenciais.
- Informar restrições.
- Enviar disponibilidade para análise.
- Consultar seu horário individual.
- Consultar sua carga horária.
- Visualizar seus planejamentos.

A coordenação deverá poder aprovar, rejeitar ou solicitar ajustes nas disponibilidades.

---

## 6. CADASTRO DE TURMAS

Cada turma deverá possuir:

- Nome.
- Ano ou série.
- Turno.
- Quantidade de alunos.
- Dias letivos.
- Quantidade de períodos diários.
- Disciplinas.
- Quantidade semanal de períodos por disciplina.
- Professores responsáveis.
- Ambientes permitidos.

Cada turma terá sua própria grade semanal.

O sistema deverá verificar se a soma dos períodos cadastrados corresponde à capacidade semanal da turma.

---

## 7. CADASTRO DE DISCIPLINAS

Cada disciplina deverá possuir:

- Nome.
- Quantidade semanal de períodos.
- Professores habilitados.
- Turmas atendidas.
- Preferências de distribuição.
- Possibilidade de aulas consecutivas.
- Necessidade de ambiente específico.
- Restrições pedagógicas.

Uma disciplina poderá possuir mais de um professor, quando necessário.

O sistema deverá verificar se a quantidade de períodos atribuída à disciplina corresponde ao planejamento semanal de cada turma.

---

## 8. AMBIENTES ESCOLARES

Criar um módulo específico para cadastrar e administrar os espaços utilizados nas atividades escolares.

Cadastrar inicialmente:

1. Laboratório de Informática.
2. Laboratório de Ciências.
3. Laboratório de Redação.
4. Laboratório de Humanas.
5. Biblioteca.

Cada ambiente deverá possuir:

- Nome.
- Descrição.
- Capacidade.
- Disponibilidade semanal.
- Disciplinas elegíveis.
- Professores autorizados.
- Turmas autorizadas.
- Restrições de utilização.
- Situação: ativo ou inativo.

### Regras obrigatórias

- Um ambiente não poderá receber duas atividades simultâneas.
- Uma atividade que exige ambiente específico deverá ser alocada em espaço compatível.
- O sistema deverá respeitar a disponibilidade dos ambientes.
- A coordenação poderá cadastrar novos ambientes.
- O motor deverá considerar os ambientes durante a otimização.

---

## 9. MOTOR MATEMÁTICO DE OTIMIZAÇÃO

Utilizar preferencialmente Google OR-Tools com CP-SAT.

O motor será responsável pela montagem efetiva dos horários.

Receberá:

- Professores.
- Turmas.
- Disciplinas.
- Quantidades de períodos.
- Disponibilidades.
- Restrições.
- Preferências.
- Planejamentos.
- Ambientes.
- Configurações da escola.

### 9.1. Restrições obrigatórias (hard constraints)

As seguintes regras nunca poderão ser violadas em uma grade considerada válida:

1. Um professor não poderá ministrar aulas em duas turmas no mesmo período.
2. Uma turma não poderá receber duas disciplinas simultaneamente.
3. Um professor não poderá ser alocado em período declarado indisponível, salvo exceção formalmente autorizada.
4. Todas as aulas obrigatórias deverão ser distribuídas.
5. A quantidade de períodos de cada disciplina deverá ser respeitada.
6. A carga horária cadastrada para cada professor deverá ser respeitada.
7. Os nove períodos diários deverão ser respeitados na configuração inicial.
8. Os planejamentos deverão ser contabilizados separadamente da regência.
9. Nenhum professor poderá ultrapassar sua carga horária cadastrada.
10. Nenhum ambiente poderá ser utilizado simultaneamente por atividades diferentes.
11. As restrições de utilização dos ambientes deverão ser respeitadas.
12. Os horários bloqueados e aprovados deverão ser preservados quando a operação solicitar essa preservação.

### 9.2. Preferências (soft constraints)

São condições desejáveis, mas não obrigatórias.

Exemplos:

- Professor prefere trabalhar no período da manhã.
- Professor prefere determinado dia.
- Professor deseja evitar determinado período.
- Preferência por determinados intervalos.
- Preferência por distribuição específica das aulas.

### 9.3. Objetivos de otimização

O motor deverá tentar:

- Minimizar horários vagos dos professores.
- Evitar jornadas excessivamente fragmentadas.
- Distribuir equilibradamente as disciplinas.
- Evitar concentração excessiva de uma disciplina no mesmo dia.
- Reduzir aulas isoladas desnecessárias.
- Melhorar a distribuição dos planejamentos.
- Atender ao maior número possível de preferências.
- Preservar horários já aprovados.
- Reduzir alterações desnecessárias.

### 9.4. Sistema de prioridades

Implementar prioridades configuráveis para os critérios de otimização.

A hierarquia deverá ser:

1. Restrições obrigatórias.
2. Preferências.
3. Objetivos desejáveis.

**REGRA ABSOLUTA:** o motor nunca poderá violar uma restrição obrigatória para atender a uma preferência.

Se não existir uma solução válida, deverá informar que não encontrou uma solução viável e explicar as causas identificadas.

Não apresentar uma grade inválida como se estivesse aprovada.

### 9.5. Resultado da otimização

Apresentar:

- Grade gerada.
- Percentual de preenchimento.
- Restrições obrigatórias atendidas.
- Preferências atendidas.
- Preferências não atendidas.
- Conflitos encontrados.
- Professores com pendências.
- Turmas incompletas.
- Ambientes indisponíveis.
- Justificativas para impossibilidade de alocação.

---

## 10. SISTEMA DE SIMULAÇÃO DE ALTERAÇÕES

Criar um ambiente de simulação antes de aplicar qualquer alteração relevante em uma grade aprovada.

O funcionamento deverá ser:

1. Criar uma cópia temporária da grade atual.
2. Aplicar as alterações solicitadas somente na cópia.
3. Executar o motor de otimização.
4. Validar as restrições obrigatórias.
5. Identificar conflitos e consequências.
6. Comparar a grade original com a proposta.
7. Apresentar as alterações à coordenação.
8. Aguardar aprovação.
9. Somente após a aprovação, aplicar a nova versão.

### Regras fundamentais

- A grade original deverá permanecer intacta durante a simulação.
- Nenhuma alteração simulada poderá modificar diretamente a versão aprovada.
- A coordenação deverá visualizar o que mudou.
- O sistema deverá identificar professores, turmas e ambientes afetados.
- A simulação deverá apresentar conflitos e preferências não atendidas.
- A coordenação poderá aprovar ou rejeitar a proposta.
- A aprovação deverá gerar uma nova versão da grade.
- Toda operação deverá ser registrada no histórico.

A simulação deverá permitir comparar visualmente a grade anterior e a nova.

---

## 11. MODOS DE MONTAGEM

Disponibilizar três modalidades:

### Montagem completa

Gera todos os horários da escola automaticamente.

### Reorganização parcial

Modifica somente os horários afetados por uma alteração, preservando os demais sempre que possível.

### Ajuste manual assistido

Permite que a coordenação movimente aulas manualmente, com validação automática das regras.

Toda movimentação deverá verificar imediatamente:

- Disponibilidade do professor.
- Disponibilidade da turma.
- Disponibilidade do ambiente.
- Carga horária.
- Restrições obrigatórias.
- Horários bloqueados.

---

## 12. AGENTE DE INTELIGÊNCIA ARTIFICIAL

Criar um assistente conversacional especializado em organização de horários escolares.

A coordenação deverá poder utilizar comandos em português natural.

Exemplos:

- Monte os horários de toda a escola.
- Verifique os conflitos existentes.
- Reorganize as aulas de determinado professor.
- Tente deixar a sexta-feira livre para determinado professor.
- Distribua melhor as aulas de Português.
- Identifique professores com carga horária incompleta.
- Organize os planejamentos.
- Preserve os horários já aprovados.
- Encontre uma solução para uma disciplina sem horário disponível.
- Simule a alteração antes de aplicá-la.

### Responsabilidades

- Interpretar solicitações.
- Consultar dados reais.
- Identificar inconsistências.
- Entender as regras institucionais.
- Solicitar operações ao backend.
- Acionar o motor de otimização.
- Explicar os resultados.
- Apresentar alternativas.
- Solicitar autorização antes de alterações importantes.
- Registrar as operações.

### Segurança do agente

O agente não poderá modificar arbitrariamente o banco de dados.

Todas as operações deverão passar pelo backend, que verificará permissões, dados e regras de negócio.

O agente não poderá inventar professores, turmas, disciplinas, disponibilidades ou cargas horárias.

Quando não possuir informações suficientes, deverá solicitar esclarecimentos.

---

## 13. IMPORTAÇÃO DE DADOS POR EXCEL

Criar uma funcionalidade para importar dados escolares por arquivos Excel (.xlsx).

Permitir importar:

- Professores.
- Turmas.
- Disciplinas.
- Cargas horárias.
- Distribuição semanal de disciplinas.
- Relações entre professores, turmas e disciplinas.
- Informações de ambientes, quando aplicável.

### Fluxo obrigatório

1. Usuário seleciona o arquivo.
2. Sistema lê e identifica as planilhas.
3. Sistema verifica a estrutura das colunas.
4. Sistema valida os registros.
5. Sistema apresenta um relatório de validação.
6. Usuário visualiza os dados antes da importação.
7. Usuário confirma a operação.
8. Sistema grava os dados no banco.
9. Sistema apresenta o resultado.

### Validações

Identificar:

- Campos obrigatórios vazios.
- Professores duplicados.
- Turmas duplicadas.
- Disciplinas inexistentes.
- Professores não cadastrados.
- Turmas desconhecidas.
- Cargas horárias inconsistentes.
- Quantidades inválidas de períodos.
- Relações incompatíveis.
- Dados em formatos incorretos.

Nunca importar silenciosamente registros inválidos.

Não substituir registros existentes sem apresentar previamente o impacto da operação.

A importação deverá possuir relatório de erros, avisos e registros válidos.

---

## 14. DETECTOR DE CONFLITOS

Criar uma área específica para apresentar:

- Professores duplicados no mesmo horário.
- Turmas com aulas simultâneas.
- Disciplinas sem professor.
- Cargas horárias incompletas.
- Cargas horárias excedidas.
- Indisponibilidades desrespeitadas.
- Planejamentos não organizados.
- Ambientes em conflito.
- Aulas obrigatórias não distribuídas.

Cada ocorrência deverá apresentar:

- Descrição.
- Gravidade.
- Professor envolvido.
- Turma envolvida.
- Disciplina envolvida.
- Dia e período.
- Ambiente relacionado, quando aplicável.
- Sugestão de correção.

O agente de IA poderá analisar os conflitos e sugerir soluções.

---

## 15. INTERFACE DE MONTAGEM

Criar uma interface profissional para visualização e edição das grades.

A grade deverá apresentar:

- Segunda a sexta-feira.
- Nove períodos por dia.
- Disciplinas.
- Professores.
- Turmas.
- Ambientes, quando aplicável.

Permitir filtros por:

- Turma.
- Professor.
- Disciplina.
- Dia.
- Turno.
- Ambiente.

Permitir movimentar aulas por arrastar e soltar, desde que toda movimentação passe pela validação das regras.

### Grade individual do professor

Mostrar:

- Aulas ministradas.
- Planejamento presencial.
- Planejamento coletivo.
- Planejamento por área.
- Planejamento domiciliar.
- Reuniões.
- Horários livres.
- Carga horária.
- Quantidade de períodos.
- Pendências.

### Grade da turma

Mostrar exclusivamente as atividades destinadas aos alunos:

- Disciplinas.
- Professores.
- Ambientes.

**Nunca apresentar planejamento docente na grade da turma.**

---

## 16. DASHBOARD DA COORDENAÇÃO

Criar um painel inicial com indicadores:

- Total de professores.
- Total de turmas.
- Total de disciplinas.
- Total de ambientes.
- Disponibilidades recebidas.
- Disponibilidades pendentes.
- Percentual de horários montados.
- Conflitos identificados.
- Cargas horárias incompletas.
- Planejamentos pendentes.
- Situação da grade escolar.
- Última versão aprovada.

Apresentar atalhos para as operações mais utilizadas.

---

## 17. CONTROLE DE ACESSO

Criar quatro perfis:

### Administrador
Controle geral da plataforma.

### Coordenação
Gerencia cadastros, disponibilidades, montagem, simulações e aprovação.

### Professor
Informa disponibilidades e consulta seus próprios dados e horários.

### Gestão
Consulta horários aprovados e relatórios.

Implementar autenticação segura e permissões por funcionalidade.

Utilizar políticas de acesso no banco de dados para impedir consultas ou alterações não autorizadas.

---

## 18. EXPORTAÇÃO E IMPRESSÃO

Criar uma aba chamada **EXPORTAR HORÁRIOS**.

### PDF

Permitir exportar:

- Horário individual de cada professor.
- Horário de cada turma.
- Grade geral.
- Relatório de carga horária.
- Relatório de planejamento.
- Relatório de conflitos.

### Excel (.xlsx)

Gerar arquivos XLSX verdadeiros.

Permitir exportar:

- Todos os horários.
- Horários por professor.
- Horários por turma.
- Grade geral.
- Carga horária docente.
- Planejamento individual.

Quando necessário, organizar o arquivo em abas:

1. Horários das turmas.
2. Horários dos professores.
3. Carga horária.
4. Planejamento docente.
5. Resumo geral.

### Impressão

Oferecer visualização prévia e ajuste automático das grades às páginas.

A exportação deverá utilizar os dados da versão selecionada, identificando claramente se ela está aprovada.

---

## 19. HISTÓRICO E VERSIONAMENTO

Manter histórico das grades e operações.

Registrar:

- Data e hora.
- Usuário responsável.
- Versão anterior.
- Nova versão.
- Alterações realizadas.
- Resultado da validação.
- Situação da aprovação.

Permitir consultar e restaurar versões anteriores mediante autorização.

Nunca sobrescrever silenciosamente uma grade aprovada.

---

## 20. EXPERIÊNCIA VISUAL

Desenvolver uma interface com aparência de SaaS profissional.

Características:

- Menu lateral.
- Dashboard organizado.
- Grades semanais interativas.
- Cores suaves.
- Identificação visual das disciplinas.
- Interface responsiva.
- Animações discretas.
- Pesquisa rápida.
- Filtros.
- Indicadores de situação.
- Assistente de IA acessível nas telas administrativas.

Evitar excesso de informações.

Priorizar facilidade de utilização para coordenadores, professores e gestores.

A identidade visual deverá ser própria, consistente e profissional.

---

## 21. METODOLOGIA DE DESENVOLVIMENTO

O projeto deverá ser desenvolvido progressivamente.

Não tentar construir todos os módulos de uma só vez.

### Etapa 1 — Fundação

- Criar estrutura do projeto.
- Configurar Next.js e TypeScript.
- Configurar Tailwind.
- Configurar Supabase.
- Preparar banco de dados.
- Implementar autenticação.
- Implementar permissões.

### Etapa 2 — Gestão escolar

- Professores.
- Turmas.
- Disciplinas.
- Cargas horárias.
- Ambientes.

### Etapa 3 — Disponibilidades

- Portal do professor.
- Grade de disponibilidades.
- Preferências.
- Restrições.
- Aprovação pela coordenação.

### Etapa 4 — Planejamentos e configurações

- Nove períodos diários.
- Categorias de planejamento.
- Regras de carga horária.
- Configurações institucionais.

### Etapa 5 — Motor matemático

- Modelagem das variáveis.
- Restrições obrigatórias.
- Preferências.
- Objetivos de otimização.
- Testes de viabilidade.

### Etapa 6 — Interface de montagem

- Grade por turma.
- Grade por professor.
- Edição manual.
- Validação automática.

### Etapa 7 — Simulação e versionamento

- Cópia temporária.
- Comparação de grades.
- Aprovação.
- Histórico.
- Restauração.

### Etapa 8 — Inteligência artificial

- Assistente conversacional.
- Interpretação de comandos.
- Integração com backend.
- Integração com otimizador.

### Etapa 9 — Importação e exportação

- Importação XLSX.
- Validação de arquivos.
- Exportação XLSX.
- Exportação PDF.
- Impressão.

### Etapa 10 — Finalização

- Testes integrados.
- Segurança.
- Correções.
- Otimização de desempenho.
- Implantação.

---

## 22. REGRAS DE TRABALHO PARA O CLAUDE CODE

Estas instruções devem ser seguidas durante todas as sessões de desenvolvimento.

1. Antes de modificar qualquer código, analise a estrutura atual do projeto.
2. Leia este arquivo CLAUDE.md antes de iniciar uma tarefa.
3. Não recrie funcionalidades que já existem sem necessidade.
4. Não remova funcionalidades existentes sem autorização.
5. Desenvolva em etapas pequenas e verificáveis.
6. Explique de forma simples o que será implementado.
7. Priorize código organizado, reutilizável e tipado.
8. Separe componentes, serviços, regras de negócio e acesso ao banco.
9. Implemente tratamento de erros.
10. Valide os dados antes de gravá-los.
11. Nunca coloque credenciais diretamente no código.
12. Utilize variáveis de ambiente.
13. Crie testes para as regras críticas.
14. Execute os testes após alterações relevantes.
15. Não considere uma funcionalidade concluída apenas porque sua interface está pronta.
16. Não utilize dados fictícios como se fossem registros reais.
17. Não ignore erros de compilação ou execução.
18. Atualize a documentação quando modificar a arquitetura.
19. Informe quais arquivos foram criados ou modificados.
20. Não avance para outra etapa sem verificar a conclusão da etapa atual.

### Regra especial para o motor de otimização

As regras obrigatórias deverão ser implementadas e testadas antes dos critérios de preferência.

O sistema deverá sempre distinguir uma solução válida de uma solução impossível.

Nunca relaxar uma restrição obrigatória silenciosamente.

### Regra especial para alterações de horários

Toda alteração relevante deverá passar pelo ambiente de simulação e aguardar aprovação antes de substituir a grade aprovada.

---

## 23. RESULTADO FINAL ESPERADO

Entregar uma plataforma completa em que:

1. A coordenação cadastra a escola.
2. Os professores informam suas disponibilidades.
3. As turmas possuem suas distribuições semanais.
4. As disciplinas são relacionadas aos professores.
5. Os ambientes são cadastrados e controlados.
6. O sistema identifica as regras e restrições.
7. O agente de IA interpreta as solicitações.
8. O motor matemático calcula as combinações.
9. A plataforma apresenta uma grade válida.
10. A coordenação simula e revisa as alterações.
11. A coordenação aprova a nova versão.
12. Professores consultam seus horários individuais.
13. Turmas consultam seus horários sem informações de planejamento docente.
14. A escola exporta e imprime os resultados.
15. O sistema mantém histórico e segurança das operações.

**CONCEITO CENTRAL DO PROJETO:**

A COORDENAÇÃO DEFINE AS REGRAS, OS PROFESSORES INFORMAM SUAS DISPONIBILIDADES E A PLATAFORMA INTELIGENTE ANALISA, CALCULA, ORGANIZA, SIMULA E MONTA OS HORÁRIOS ESCOLARES.

O objetivo é reduzir significativamente o trabalho manual da coordenação, mantendo controle, transparência, confiabilidade e possibilidade de intervenção humana em todas as decisões importantes.
