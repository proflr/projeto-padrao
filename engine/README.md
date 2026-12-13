# Motor de montagem (Horaria Engine)

Serviço Python que resolve a montagem dos horários escolares com **OR-Tools
CP-SAT**. Ele recebe o problema em JSON, trata primeiro todas as restrições
obrigatórias e só depois otimiza preferências e objetivos.

## Instalação

```powershell
cd engine
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt -r requirements-dev.txt
```

## Execução local

```powershell
.venv\Scripts\python -m uvicorn horaria.main:app --host 127.0.0.1 --port 8000
```

- `GET /health` — confirma que o serviço está no ar.
- `POST /solve` — recebe o problema e devolve a grade.

A aplicação web usa `ENGINE_URL` (padrão `http://127.0.0.1:8000`) para chamar o
serviço. Em produção, o motor deve rodar como serviço interno, sem exposição
pública.

## Testes

```powershell
.venv\Scripts\python -m pytest -q
```

## Restrições obrigatórias do modelo

1. Todas as aulas da grade de cada turma são distribuídas.
2. Uma turma recebe no máximo uma aula por período.
3. Um professor recebe no máximo uma atividade (aula ou planejamento) por período.
4. Professor nunca é alocado em período indisponível.
5. Nenhum ambiente recebe duas atividades no mesmo período.
6. Disciplinas que exigem ambiente só usam espaços elegíveis e autorizados.
7. A carga de regência cadastrada do professor nunca é ultrapassada.
8. Planejamento é contado separadamente e nunca entra na grade da turma.

## Objetivos (soft)

- Atender preferências de período dos professores.
- Reduzir janelas vazias na jornada.
- Espalhar cada disciplina pelos dias.
- Evitar aulas consecutivas quando a disciplina não permite.

Se não houver solução válida, a resposta traz `status: "infeasible"` e uma lista
de causas prováveis em `diagnostics`. O motor **nunca** devolve uma grade que
viole uma restrição obrigatória.
