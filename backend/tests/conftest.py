"""
Configuração compartilhada dos testes.

- Usa um PostgreSQL de verdade (o mesmo tipo do banco de produção), apontado
  por DATABASE_URL. No GitHub Actions ele sobe como um "service" do job.
- Aplica as migrações do Alembic uma vez por execução e limpa as tabelas entre
  um teste e outro.
- Troca as chamadas à PokéAPI por dados fixos (tests/dados_pokeapi.py).
"""

import os
import uuid

# Precisa vir antes de importar o app: o Settings lê as variáveis na importação
os.environ.setdefault("DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/dexforge_test")
os.environ.setdefault("JWT_SECRET", "segredo-de-teste")
os.environ.setdefault("FRONTEND_URL", "http://localhost:3000")
os.environ["REDIS_URL"] = ""  # testes usam o cache em memória

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.core import redis_client
from app.core.security import create_access_token
from app.db.database import SessionLocal, engine
from app.main import app
from app.models.user import User
from app.services import pokeapi
from tests import dados_pokeapi

TABELAS = "masmorra_resultados, masmorra_progresso, duelo_resultados, maior_menor_recordes, grade_resultados, seguindo, dex_acertos, liga_resultados, user_conquistas, team_members, teams, user_pokemon, users"


@pytest.fixture(scope="session", autouse=True)
def banco_migrado():
    """Roda todas as migrações num banco vazio (testa as migrações também)."""
    config = Config(os.path.join(os.path.dirname(__file__), "..", "alembic.ini"))
    config.set_main_option("script_location", os.path.join(os.path.dirname(__file__), "..", "migrations"))
    command.upgrade(config, "head")
    yield


@pytest.fixture(autouse=True)
def limpar_banco_e_cache(monkeypatch):
    """Cada teste começa com banco vazio, cache vazio e a PokéAPI falsa."""
    with engine.begin() as conn:
        conn.execute(text(f"TRUNCATE {TABELAS} RESTART IDENTITY CASCADE"))
    redis_client.cache._memoria = redis_client._CacheEmMemoria()
    monkeypatch.setattr(pokeapi, "_fetch_json", dados_pokeapi.fetch)
    yield


@pytest.fixture
def client():
    return TestClient(app)


@pytest.fixture
def db():
    sessao = SessionLocal()
    yield sessao
    sessao.close()


def _criar_usuario(db, nome="Ash"):
    user = User(
        email=f"{uuid.uuid4()}@teste.com",
        nome=nome,
        provider="google",
        provider_id=str(uuid.uuid4()),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@pytest.fixture
def usuario(db):
    return _criar_usuario(db)


@pytest.fixture
def auth(usuario):
    """Headers de autenticação do usuário de teste."""
    return {"Authorization": f"Bearer {create_access_token(str(usuario.id))}"}


@pytest.fixture
def outro_auth(db):
    """Um segundo usuário, pra testar que um não vê os dados do outro."""
    user = _criar_usuario(db, nome="Gary")
    return {"Authorization": f"Bearer {create_access_token(str(user.id))}"}
