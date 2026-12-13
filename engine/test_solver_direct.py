#!/usr/bin/env python3
"""Teste direto do solver com debug de ambientes."""

import json
import sys
sys.path.insert(0, '.')

from horaria.models import SolveRequest
from horaria.solver import solve

with open("solve_request.json", "r", encoding="utf-8") as f:
    data = json.load(f)

request = SolveRequest(**data)

print(f"Ambientes no request: {len(request.environments)}")
for e in request.environments:
    print(f"  {e.name}: disc={[x[:8] for x in e.discipline_ids]}, class={[x[:8] for x in e.class_ids]}, teach={[x[:8] for x in e.teacher_ids]}")

result = solve(request)

print(f"\nStatus: {result.status}")
print(f"Mensagem: {result.message}")
print(f"Aulas alocadas: {len(result.lessons)}")
print(f"Diagnósticos:")
for d in result.diagnostics:
    print(f"  - {d}")
