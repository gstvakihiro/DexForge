"""Cache: expiração, limite de itens, fallback sem Redis e mapa de tipos."""

from app.core.redis_client import Cache, _CacheEmMemoria


def test_cache_em_memoria_expira():
    c = Cache("")
    c.set("a", "1", ex=60)
    c.set("b", "2", ex=-1)
    assert c.get("a") == "1"
    assert c.get("b") is None


def test_cache_descarta_o_mais_antigo():
    m = _CacheEmMemoria(max_itens=2)
    m.set("1", "a", 60)
    m.set("2", "b", 60)
    m.get("1")  # "1" foi usado por último, então "2" é o mais antigo
    m.set("3", "c", 60)
    assert m.get("2") is None and m.get("1") == "a"


def test_redis_fora_do_ar_nao_derruba_a_api():
    c = Cache("redis://127.0.0.1:1/0")  # porta onde não tem Redis
    c.set("k", "v", ex=60)
    assert c.get("k") == "v"
