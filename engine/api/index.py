"""Entrypoint do motor Horaria para a Vercel (serviço interno FastAPI).

O Vercel Services expõe este módulo como um serviço interno. O serviço web
acessa-o através da URL injetada na variável de ambiente ENGINE_URL (via
binding declarada em vercel.json).
"""

from horaria.main import app

# A variável `app` é o objeto ASGI que a Vercel usa para atender requisições.
__all__ = ["app"]
