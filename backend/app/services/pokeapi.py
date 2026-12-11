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

# A PokéAPI numera as formas alternativas a partir de 10001
ID_PRIMEIRA_FORMA = 10001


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
    jogo: str | None = None,
    limit: int = 20,
    offset: int = 0,
) -> dict:
    """
    Busca combinando os filtros informados. Todos os filtros são opcionais
    e podem ser combinados entre si (ex: tipo=fire E geracao=1 ao mesmo tempo).
    """
    # Só as espécies da Pokédex Nacional: formas alternativas (IDs 10001+, como
    # Mega e Gigantamax) ficam acessíveis pela ficha do Pokémon, não na listagem
    candidatos = [p for p in _get_master_list() if p["id"] < ID_PRIMEIRA_FORMA]

    # Filtro por jogo: só os Pokémon da Pokédex daquele jogo, na ordem e com o número regional
    regionais: dict[int, dict] = {}
    if jogo:
        from app.services import jogos  # import aqui pra evitar import circular

        regionais = jogos.especies_do_jogo(jogo)
        candidatos = sorted(
            (p for p in candidatos if p["id"] in regionais),
            key=lambda p: regionais[p["id"]]["ordem"],
        )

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
            "numero_regional": regionais[p["id"]]["numero"] if p["id"] in regionais else None,
            "pokedex_regional": regionais[p["id"]]["pokedex"] if p["id"] in regionais else None,
        }
        for p in pagina
    ]

    return {"resultados": resultados, "total": total, "limit": limit, "offset": offset}


def _id_da_url(url: str) -> int:
    """As URLs da PokéAPI terminam com o ID: ".../pokemon-species/133/" -> 133."""
    return int(url.rstrip("/").split("/")[-1])


# Nomes em português das pedras de evolução (os itens mais comuns nas evoluções)
ITENS_EVOLUCAO = {
    "fire-stone": "Pedra do Fogo",
    "water-stone": "Pedra da Água",
    "thunder-stone": "Pedra do Trovão",
    "leaf-stone": "Pedra da Folha",
    "moon-stone": "Pedra da Lua",
    "sun-stone": "Pedra do Sol",
    "shiny-stone": "Pedra Brilhante",
    "dusk-stone": "Pedra do Crepúsculo",
    "dawn-stone": "Pedra da Alvorada",
    "ice-stone": "Pedra de Gelo",
}


def _descrever_condicao(detalhes: list[dict]) -> str | None:
    """
    Resume COMO um Pokémon evolui, em português curto ("Nível 16", "Pedra do Fogo", "Troca").
    A PokéAPI descreve isso com vários campos; cobrimos os casos mais comuns e
    usamos um texto genérico pros casos raros.
    """
    if not detalhes:
        return None
    d = detalhes[0]
    gatilho = (d.get("trigger") or {}).get("name")

    if gatilho == "level-up":
        if d.get("min_level"):
            return f"Nível {d['min_level']}"
        if d.get("min_happiness"):
            periodo = {"day": " (de dia)", "night": " (à noite)"}.get(d.get("time_of_day") or "", "")
            return f"Amizade alta{periodo}"
        if d.get("min_affection"):
            return "Afeição alta"
        if d.get("known_move_type"):
            return "Sabendo um golpe especial"
        if d.get("location"):
            return "Subir de nível em local especial"
        return "Subir de nível"
    if gatilho == "use-item":
        item = (d.get("item") or {}).get("name", "")
        return ITENS_EVOLUCAO.get(item, "Usar um item")
    if gatilho == "trade":
        return "Troca segurando item" if d.get("held_item") else "Troca"
    return "Condição especial"


def _parse_evolution_tree(no: dict) -> dict:
    """Árvore completa de evolução, com TODOS os ramos (ex: as 8 evoluções do Eevee)."""
    return {
        "nome": no["species"]["name"],
        "id": _id_da_url(no["species"]["url"]),
        "condicao": _descrever_condicao(no.get("evolution_details") or []),
        "evolui_para": [_parse_evolution_tree(filho) for filho in no.get("evolves_to") or []],
    }


def _primeiro_caminho(arvore: dict) -> list[str]:
    """Versão simplificada (só o primeiro ramo), mantida por compatibilidade."""
    nomes = [arvore["nome"]]
    if arvore["evolui_para"]:
        nomes.extend(_primeiro_caminho(arvore["evolui_para"][0]))
    return nomes


# Formas que não interessam na ficha (versões de evento/figurino, sem diferença de jogo)
_FORMAS_IGNORADAS = ("-totem", "-cap", "-starter", "-cosplay", "-rock-star", "-belle",
                     "-pop-star", "-phd", "-libre")

_ROTULOS_FORMA = {
    "mega": "Mega",
    "gmax": "Gigantamax",
    "alola": "Alola",
    "galar": "Galar",
    "hisui": "Hisui",
    "paldea": "Paldea",
    "primal": "Primal",
    "x": "X",
    "y": "Y",
}


def rotulo_da_forma(nome_forma: str, nome_especie: str) -> str:
    """'charizard-mega-x' -> 'Mega X'; 'vulpix-alola' -> 'Alola'; forma padrão -> 'Normal'."""
    sufixo = nome_forma.removeprefix(nome_especie).strip("-")
    if not sufixo:
        return "Normal"
    return " ".join(_ROTULOS_FORMA.get(p, p.capitalize()) for p in sufixo.split("-"))


def _formas(species_data: dict) -> list[dict]:
    formas = []
    for v in species_data.get("varieties") or []:
        nome = v["pokemon"]["name"]
        if any(ignorar in nome for ignorar in _FORMAS_IGNORADAS):
            continue
        formas.append(
            {
                "nome": nome,
                "id": _id_da_url(v["pokemon"]["url"]),
                "rotulo": rotulo_da_forma(nome, species_data["name"]),
                "padrao": bool(v.get("is_default")),
            }
        )
    return formas


def get_pokemon_detail(identifier: str) -> dict | None:
    """
    Busca os detalhes completos de um Pokémon, por nome ou por ID.
    Aceita também formas alternativas (ex: "charizard-mega-x", "vulpix-alola").
    Devolve None se não existir.
    """
    # "v2" no nome da chave: o formato mudou (árvore de evolução + formas),
    # então ignoramos o que ficou guardado no formato antigo
    cache_key = f"pokeapi:detail:v2:{identifier.lower()}"
    cached = _cache_get(cache_key)
    if cached:
        return cached

    try:
        data = _fetch_json(f"{POKEAPI_BASE_URL}/pokemon/{identifier.lower()}")
    except httpx.HTTPStatusError:
        return None

    # Espécie (formas, número da Pokédex) e cadeia de evolução: duas chamadas extras
    species_data = _fetch_json(data["species"]["url"])
    arvore = None
    if species_data.get("evolution_chain"):
        evolution_data = _fetch_json(species_data["evolution_chain"]["url"])
        arvore = _parse_evolution_tree(evolution_data["chain"])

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
        # Formas alternativas têm ID próprio (10001+); a espécie guarda o número "de verdade"
        "especie_id": species_data["id"],
        "nome_especie": species_data["name"],
        "rotulo_forma": rotulo_da_forma(data["name"], species_data["name"]),
        "altura": data["height"],
        "peso": data["weight"],
        "tipos": [t["type"]["name"] for t in data["types"]],
        "stats": {s["stat"]["name"]: s["base_stat"] for s in data["stats"]},
        "sprite_url": SPRITE_URL_TEMPLATE.format(id=data["id"]),
        "artwork_url": artwork_url,
        "cry_url": cry_url,
        "cadeia_evolucao": _primeiro_caminho(arvore) if arvore else [data["name"]],
        "arvore_evolucao": arvore,
        "formas": _formas(species_data),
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
    especies = [p for p in _get_master_list() if p["id"] < ID_PRIMEIRA_FORMA]
    escolhido = random.choice(especies)
    return get_pokemon_detail(str(escolhido["id"]))
