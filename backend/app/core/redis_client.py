"""
Cache das respostas da PokéAPI.

Como os dados de Pokémon praticamente nunca mudam, cachear evita bater
na PokéAPI toda vez que alguém busca ou abre um Pokémon — deixa a resposta
bem mais rápida e reduz a carga na API externa.

O Redis é OPCIONAL:
- Com REDIS_URL configurada (ex: no Docker local), usamos o Redis.
- Sem REDIS_URL (ex: no deploy gratuito), usamos um cache em memória,
  dentro do próprio processo. Ele some quando o servidor reinicia, mas
  pra dados estáticos como os da PokéAPI isso não é problema.
- Se o Redis cair no meio do caminho, seguimos sem cache em vez de dar erro.
"""

import logging
import time
from collections import OrderedDict

import redis

from app.core.config import settings

logger = logging.getLogger(__name__)


class _CacheEmMemoria:
    """Cache simples com expiração (TTL) e limite de itens (descarta os mais antigos)."""

    def __init__(self, max_itens: int = 5000):
        self._dados: OrderedDict[str, tuple[float, str]] = OrderedDict()
        self._max_itens = max_itens

    def get(self, key: str) -> str | None:
        item = self._dados.get(key)
        if item is None:
            return None
        expira_em, valor = item
        if expira_em < time.monotonic():
            del self._dados[key]
            return None
        self._dados.move_to_end(key)
        return valor

    def set(self, key: str, value: str, ex: int) -> None:
        self._dados[key] = (time.monotonic() + ex, value)
        self._dados.move_to_end(key)
        while len(self._dados) > self._max_itens:
            self._dados.popitem(last=False)


class Cache:
    def __init__(self, redis_url: str):
        self._memoria = _CacheEmMemoria()
        self._redis = redis.from_url(redis_url, decode_responses=True) if redis_url else None
        if self._redis is None:
            logger.info("REDIS_URL não configurada: usando cache em memória")

    def get(self, key: str) -> str | None:
        if self._redis is not None:
            try:
                return self._redis.get(key)
            except redis.RedisError as e:
                logger.warning("Redis indisponível, seguindo sem ele: %s", e)
        return self._memoria.get(key)

    def set(self, key: str, value: str, ex: int) -> None:
        if self._redis is not None:
            try:
                self._redis.set(key, value, ex=ex)
                return
            except redis.RedisError as e:
                logger.warning("Redis indisponível, seguindo sem ele: %s", e)
        self._memoria.set(key, value, ex)


cache = Cache(settings.redis_url)
