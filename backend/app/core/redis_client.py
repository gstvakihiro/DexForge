"""
Conexão com o Redis, usada como cache das respostas da PokéAPI.

Como os dados de Pokémon praticamente nunca mudam, cachear evita bater
na PokéAPI toda vez que alguém busca ou abre um Pokémon — deixa a resposta
bem mais rápida e reduz a carga na API externa.
"""

import redis

from app.core.config import settings

redis_client = redis.from_url(settings.redis_url, decode_responses=True)
