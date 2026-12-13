"""Serviço HTTP do motor de montagem.

Uso local:
    .venv\\Scripts\\python -m uvicorn horaria.main:app --port 8000

A aplicação web envia o problema em POST /solve e grava a resposta como uma
versão em rascunho. Nada é aplicado sem aprovação da coordenação.
"""

from fastapi import FastAPI

from horaria.models import SolveRequest, SolveResult
from horaria.solver import solve

app = FastAPI(title="Horaria Engine", version="0.1.0")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "engine": "horaria-cp-sat"}


@app.post("/solve", response_model=SolveResult)
def solve_endpoint(request: SolveRequest) -> SolveResult:
    return solve(request)
