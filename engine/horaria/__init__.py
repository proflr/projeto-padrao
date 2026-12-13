"""Pacote do motor de montagem de horários (OR-Tools CP-SAT)."""

from horaria.models import SolveRequest, SolveResult
from horaria.solver import solve

__all__ = ["SolveRequest", "SolveResult", "solve"]
