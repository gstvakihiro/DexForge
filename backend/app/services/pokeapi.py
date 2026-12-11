"""
Serviço de integração com a PokéAPI (https://pokeapi.co).

Toda chamada externa passa primeiro pelo cache (Redis, ou memória se não
houver Redis). Se o dado já existe em cache, devolvemos ele direto — sem
gastar tempo/rede com a PokéAPI de novo, já que dados de Pokémon praticamente
não mudam.
"""

import json
import random

import httpx

from app.core.redis_client import cache

POKEAPI_BASE_URL = "https://pokeapi.co/api/v2"
SPRITE_URL_TEMPLATE = (
    "https://raw.githubusercontent.com/PokeAPI/sprites/master/"
    "sprites/pokemon/other/official-artwork/{id}.png"
)

# Tempos de cache: dados praticamente estáticos, então TTLs longos.
TTL_MASTER_LIST = 60 * 60 * 24 * 30  # 30 dias
TTL_DETAIL = 60 * 60 * 24 * 7  # 7 dias
TTL_TYPE_OR_GEN = 60 * 60 * 24 * 30  # 30 dias

# Existem por volta de 1300 Pokémon cadastrados na PokéAPI atualmente.
MAX_POKEMON_COUNT = 1302


def _cache_get(key: str):
    cached = cache.get(key)
    return json.loads(cached) if cached else None


def _cache_set(key: str, value, ttl: int):
    cache.set(key, json.dumps(value), ex=ttl)


def _fetch_json(url: str) -> dict:
    response = httpx.get(url, timeout=10)
    response.raise_for_status()
    return response.json()


def _get_master_list() -> list[dict]:
    """
    Lista completa de {nome, id} de todos os Pokémon.
    Usada como base pra filtrar nas buscas, sem precisar
    chamar a PokéAPI a cada busca.
    """
    cache_key = "pokeapi:master_list"
    cached = _cache_get(cache_key)
    if cached:
        return cached

    data = _fetch_json(f"{POKEAPI_BASE_URL}/pokemon?limit={MAX_POKEMON_COUNT}&offset=0")

    master_list = []
    for item in data["results"]:
        # A URL tem o formato ".../pokemon/25/" — extraímos o ID de lá
        pokemon_id = int(item["url"].rstrip("/").split("/")[-1])
        master_list.append({"nome": item["name"], "id": pokemon_id})

    _cache_set(cache_key, master_list, TTL_MASTER_LIST)
    return master_list


def _get_names_by_type(tipo: str) -> set[str]:
    cache_key = f"pokeapi:type:{tipo.lower()}"
    cached = _cache_get(cache_key)
    if cached is not None:
        return set(cached)

    data = _fetch_json(f"{POKEAPI_BASE_URL}/type/{tipo.lower()}")
    names = [entry["pokemon"]["name"] for entry in data["pokemon"]]

    _cache_set(cache_key, names, TTL_TYPE_OR_GEN)
    return set(names)


def _get_names_by_generation(geracao: str) -> set[str]:
    cache_key = f"pokeapi:generation:{geracao.lower()}"
    cached = _cache_get(cache_key)
    if cached is not None:
        return set(cached)

    data = _fetch_json(f"{POKEAPI_BASE_URL}/generation/{geracao.lower()}")
    names = [entry["name"] for entry in data["pokemon_species"]]

    _cache_set(cache_key, names, TTL_TYPE_OR_GEN)
    return set(names)


# Os 18 tipos oficiais (os tipos "unknown" e "shadow" da PokéAPI não têm Pokémon jogáveis)
TIPOS = [
    "normal", "fire", "water", "electric", "grass", "ice", "fighting", "poison", "ground",
    "flying", "psychic", "bug", "rock", "ghost", "dragon", "dark", "steel", "fairy",
]


def _get_type_map() -> dict[str, list[str]]:
    """
    Mapa nome -> tipos (na ordem certa: primário, secundário) de todos os Pokémon.
    Montado uma vez a partir dos 18 endpoints de tipo e guardado em cache,
    pra a busca já devolver os tipos sem abrir o detalhe de cada Pokémon.
    """
    cache_key = "pokeapi:type_map"
    cached = _cache_get(cache_key)
    if cached is not None:
        return cached

    slots: dict[str, list[tuple[int, str]]] = {}
    for tipo in TIPOS:
        data = _fetch_json(f"{POKEAPI_BASE_URL}/type/{tipo}")
        for entry in data["pokemon"]:
            slots.setdefault(entry["pokemon"]["name"], []).append((entry["slot"], tipo))

    type_map = {nome: [t for _, t in sorted(lista)] for nome, lista in slots.items()}
    _cache_set(cache_key, type_map, TTL_TYPE_OR_GEN)
    return type_map


def search_pokemon(
    nome: str | None = None,
    numero: int | None = None,
    tipo: str | None = None,
    geracao: str | None = None,
    limit: int = 20,
    offset: int = 0,
) -> dict:
    """
    Busca combinando os filtros informados. Todos os filtros são opcionais
    e podem ser combinados entre si (ex: tipo=fire E geracao=1 ao mesmo tempo).
    """
    candidatos = _get_master_list()

    if tipo:
        nomes_do_tipo = _get_names_by_type(tipo)
        candidatos = [p for p in candidatos if p["nome"] in nomes_do_tipo]

    if geracao:
        nomes_da_geracao = _get_names_by_generation(geracao)
        candidatos = [p for p in candidatos if p["nome"] in nomes_da_geracao]

    if nome:
        nome_lower = nome.lower()
        candidatos = [p for p in candidatos if nome_lower in p["nome"]]

    if numero is not None:
        candidatos = [p for p in candidatos if p["id"] == numero]

    total = len(candidatos)
    pagina = candidatos[offset : offset + limit]

    # Os tipos são um "extra" pros cards: se a PokéAPI falhar aqui, a busca segue sem eles
    try:
        type_map = _get_type_map()
    except httpx.HTTPError:
        type_map = {}

    resultados = [
        {
            "id": p["id"],
            "nome": p["nome"],
            "sprite_url": SPRITE_URL_TEMPLATE.format(id=p["id"]),
            "tipos": type_map.get(p["nome"], []),
        }
        for p in pagina
    ]

    return {"resultados": resultados, "total": total, "limit": limit, "offset": offset}


def _parse_evolution_chain(chain_node: dict) -> list[str]:
    """
    Percorre a cadeia de evolução e devolve os nomes em ordem.
    Simplificação: em casos de evolução ramificada (ex: Eevee), seguimos
    só o primeiro caminho — cobrir todos os ramos fica pra uma iteração futura.
    """
    nomes = [chain_node["species"]["name"]]
    proximo = chain_node.get("evolves_to")
    if proximo:
        nomes.extend(_parse_evolution_chain(proximo[0]))
    return nomes


def get_pokemon_detail(identifier: str) -> dict | None:
    """
    Busca os detalhes completos de um Pokémon, por nome ou por ID.
    Devolve None se não existir.
    """
    cache_key = f"pokeapi:detail:{identifier.lower()}"
    cached = _cache_get(cache_key)
    if cached:
        return cached

    try:
        data = _fetch_json(f"{POKEAPI_BASE_URL}/pokemon/{identifier.lower()}")
    except httpx.HTTPStatusError:
        return None

    # Busca a cadeia de evolução (precisa de duas chamadas extras: species -> evolution-chain)
    species_data = _fetch_json(data["species"]["url"])
    evolution_data = _fetch_json(species_data["evolution_chain"]["url"])
    cadeia_evolucao = _parse_evolution_chain(evolution_data["chain"])

    artwork_url = (
        data.get("sprites", {})
        .get("other", {})
        .get("official-artwork", {})
        .get("front_default")
    )
    cry_url = data.get("cries", {}).get("latest")

    detail = {
        "id": data["id"],
        "nome": data["name"],
        "altura": data["height"],
        "peso": data["weight"],
        "tipos": [t["type"]["name"] for t in data["types"]],
        "stats": {s["stat"]["name"]: s["base_stat"] for s in data["stats"]},
        "sprite_url": SPRITE_URL_TEMPLATE.format(id=data["id"]),
        "artwork_url": artwork_url,
        "cry_url": cry_url,
        "cadeia_evolucao": cadeia_evolucao,
    }

    _cache_set(cache_key, detail, TTL_DETAIL)
    return detail


def get_random_pokemon() -> dict | None:
    """
    Sorteia a partir da lista mestre, e não de um intervalo de IDs:
    depois do #1025 os IDs da PokéAPI pulam pra 10001+ (formas alternativas),
    então sortear um número entre 1 e MAX_POKEMON_COUNT às vezes caía num ID
    inexistente e devolvia erro.
    """
    escolhido = random.choice(_get_master_list())
    return get_pokemon_detail(str(escolhido["id"]))
