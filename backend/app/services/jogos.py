"""
Jogos da série principal: a Pokédex de cada um e onde encontrar cada Pokémon.

- Cada jogo tem sua própria Pokédex regional (outra seleção de Pokémon e outra
  numeração). Ex: em Sword/Shield, a Pokédex de Galar tem 400 Pokémon.
- Os locais de encontro vêm de /pokemon/{nome}/encounters da PokéAPI. Ela tem
  esses dados de Red/Blue até Sword/Shield; nos jogos mais novos ainda não.

A tabela app/data/locais.json (gerada por scripts/gerar_locais.py) traduz a
área de encontro em local + região sem precisar de chamadas extras.
"""

import json
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

import httpx

from app.services import pokeapi


@dataclass(frozen=True)
class Jogo:
    slug: str
    nome: str
    # Versões da PokéAPI que pertencem ao jogo (usadas nos locais de encontro)
    versoes: tuple[str, ...]
    # Pokédex regionais do jogo, na ordem: (slug na PokéAPI, nome pra mostrar)
    pokedexes: tuple[tuple[str, str], ...]
    # A PokéAPI tem os locais de encontro deste jogo?
    tem_locais: bool = True


# Do mais novo pro mais antigo
JOGOS: tuple[Jogo, ...] = (
    Jogo("legends-za", "Legends: Z-A", ("legends-za", "mega-dimension"),
         (("lumiose-city", "Lumiose"), ("hyperspace", "Hiperespaço")), tem_locais=False),
    Jogo("scarlet-violet", "Scarlet / Violet",
         ("scarlet", "violet", "the-teal-mask-scarlet", "the-teal-mask-violet",
          "the-indigo-disk-scarlet", "the-indigo-disk-violet"),
         (("paldea", "Paldea"), ("kitakami", "Kitakami"), ("blueberry", "Blueberry")), tem_locais=False),
    Jogo("legends-arceus", "Legends: Arceus", ("legends-arceus",), (("hisui", "Hisui"),), tem_locais=False),
    Jogo("brilliant-diamond-shining-pearl", "Brilliant Diamond / Shining Pearl",
         ("brilliant-diamond", "shining-pearl"), (("original-sinnoh", "Sinnoh"),), tem_locais=False),
    Jogo("sword-shield", "Sword / Shield",
         ("sword", "shield", "the-isle-of-armor-sword", "the-isle-of-armor-shield",
          "the-crown-tundra-sword", "the-crown-tundra-shield"),
         (("galar", "Galar"), ("isle-of-armor", "Ilha da Armadura"), ("crown-tundra", "Tundra Coroada"))),
    Jogo("lets-go", "Let's Go, Pikachu! / Eevee!", ("lets-go-pikachu", "lets-go-eevee"), (("letsgo-kanto", "Kanto"),)),
    Jogo("ultra-sun-ultra-moon", "Ultra Sun / Ultra Moon", ("ultra-sun", "ultra-moon"), (("updated-alola", "Alola"),)),
    Jogo("sun-moon", "Sun / Moon", ("sun", "moon"), (("original-alola", "Alola"),)),
    Jogo("omega-ruby-alpha-sapphire", "Omega Ruby / Alpha Sapphire", ("omega-ruby", "alpha-sapphire"),
         (("updated-hoenn", "Hoenn"),)),
    Jogo("x-y", "X / Y", ("x", "y"),
         (("kalos-central", "Kalos Central"), ("kalos-coastal", "Kalos Costeira"), ("kalos-mountain", "Kalos Montanhosa"))),
    Jogo("black-2-white-2", "Black 2 / White 2", ("black-2", "white-2"), (("updated-unova", "Unova"),)),
    Jogo("black-white", "Black / White", ("black", "white"), (("original-unova", "Unova"),)),
    Jogo("heartgold-soulsilver", "HeartGold / SoulSilver", ("heartgold", "soulsilver"), (("updated-johto", "Johto"),)),
    Jogo("platinum", "Platinum", ("platinum",), (("extended-sinnoh", "Sinnoh"),)),
    Jogo("diamond-pearl", "Diamond / Pearl", ("diamond", "pearl"), (("original-sinnoh", "Sinnoh"),)),
    Jogo("firered-leafgreen", "FireRed / LeafGreen", ("firered", "leafgreen"), (("kanto", "Kanto"),)),
    Jogo("ruby-sapphire-emerald", "Ruby / Sapphire / Emerald", ("ruby", "sapphire", "emerald"), (("hoenn", "Hoenn"),)),
    Jogo("gold-silver-crystal", "Gold / Silver / Crystal", ("gold", "silver", "crystal"), (("original-johto", "Johto"),)),
    Jogo("red-blue-yellow", "Red / Blue / Yellow", ("red", "blue", "yellow"), (("kanto", "Kanto"),)),
)

JOGOS_POR_SLUG = {j.slug: j for j in JOGOS}
JOGO_DA_VERSAO = {v: j for j in JOGOS for v in j.versoes}

# Nome curto de cada versão, pra avisar exclusividades ("só em Sword")
_NOMES_VERSAO = {
    "lets-go-pikachu": "Let's Go, Pikachu!",
    "lets-go-eevee": "Let's Go, Eevee!",
    "black-2": "Black 2",
    "white-2": "White 2",
    "omega-ruby": "Omega Ruby",
    "alpha-sapphire": "Alpha Sapphire",
    "ultra-sun": "Ultra Sun",
    "ultra-moon": "Ultra Moon",
    "heartgold": "HeartGold",
    "soulsilver": "SoulSilver",
    "firered": "FireRed",
    "leafgreen": "LeafGreen",
}


def nome_da_versao(versao: str) -> str:
    # As expansões contam como a versão base ("the-isle-of-armor-sword" -> Sword)
    for prefixo in ("the-isle-of-armor-", "the-crown-tundra-", "the-teal-mask-", "the-indigo-disk-"):
        versao = versao.removeprefix(prefixo)
    return _NOMES_VERSAO.get(versao, versao.replace("-", " ").title())


# Como o Pokémon é encontrado, em português
METODOS = {
    "walk": "Andando na grama",
    "dark-grass": "Grama alta escura",
    "grass-spots": "Grama balançando",
    "cave-spots": "Poeira na caverna",
    "bridge-spots": "Sombra na ponte",
    "surf": "Surfando",
    "surf-spots": "Água agitada",
    "old-rod": "Pescando (Vara Velha)",
    "good-rod": "Pescando (Vara Boa)",
    "super-rod": "Pescando (Super Vara)",
    "super-rod-spots": "Pescando em água agitada",
    "feebas-tile-fishing": "Pescando em ponto específico",
    "rock-smash": "Quebrando pedras",
    "headbutt": "Cabeçada em árvores",
    "headbutt-low": "Cabeçada em árvores",
    "headbutt-normal": "Cabeçada em árvores",
    "headbutt-high": "Cabeçada em árvores",
    "yellow-flowers": "Flores amarelas",
    "purple-flowers": "Flores roxas",
    "red-flowers": "Flores vermelhas",
    "rough-terrain": "Terreno acidentado",
    "gift": "Presente",
    "gift-egg": "Ovo de presente",
    "static": "Encontro único",
    "pokeflute": "Acordando com a Poké Flute",
    "squirt-bottle": "Regando com o Squirt Bottle",
    "wailmer-pail": "Regando com o Wailmer Pail",
    "seaweed": "Mergulhando nas algas",
    "roaming-grass": "Errante (grama)",
    "roaming-water": "Errante (água)",
    "devon-scope": "Revelado com o Devon Scope",
    "island-scan": "Island Scan",
    "sos": "Chamado de ajuda (SOS)",
    "bubbling-spots": "Água borbulhante",
    "sos-from-bubbling-spot": "SOS em água borbulhante",
    "berry-trees": "Árvores de frutas",
    "npc-trade": "Troca com personagem",
    "overworld": "Andando pelo mapa",
    "overworld-water": "Na água, visível no mapa",
    "overworld-flying": "Voando, visível no mapa",
    "overworld-special": "Visível no mapa (especial)",
    "overworld-flying-special": "Voando, visível no mapa (especial)",
    "overworld-water-special": "Na água, visível no mapa (especial)",
    "overworld-dirt": "Saindo da terra",
    "wanderer": "Andando pelo mapa",
    "wanderer-water": "Na água, visível no mapa",
    "chase-water": "Perseguindo na água",
    "horde": "Encontro em horda",
    "hidden-grotto": "Gruta escondida",
    "honey-tree": "Árvore com mel",
    "max-raid": "Reide Dynamax",
    "dynamax-adventure": "Aventura Dynamax",
    "trash-can-ambush": "Escondido na lixeira",
    "rustling-bush-ambush": "Arbusto que se mexe",
    "ceiling-ambush": "Emboscada do teto",
    "ground-ambush": "Emboscada do chão",
    "sky-ambush": "Emboscada do céu",
}

REGIOES = {
    "kanto": "Kanto", "johto": "Johto", "hoenn": "Hoenn", "sinnoh": "Sinnoh", "unova": "Unova",
    "kalos": "Kalos", "alola": "Alola", "galar": "Galar", "hisui": "Hisui", "paldea": "Paldea",
}

TTL_DADOS_DE_JOGO = 60 * 60 * 24 * 30  # 30 dias: Pokédex e locais quase nunca mudam


@lru_cache(maxsize=1)
def _tabela_locais() -> dict[str, dict]:
    caminho = Path(__file__).resolve().parent.parent / "data" / "locais.json"
    return json.loads(caminho.read_text(encoding="utf-8"))


# ---------- Pokédex por jogo ----------

def listar_jogos() -> list[dict]:
    return [
        {
            "slug": j.slug,
            "nome": j.nome,
            "pokedexes": [nome for _, nome in j.pokedexes],
            "tem_locais": j.tem_locais,
        }
        for j in JOGOS
    ]


def _entradas_da_pokedex(slug: str) -> list[dict]:
    """[{especie_id, nome, numero}] de uma Pokédex regional, na ordem dela."""
    cache_key = f"pokeapi:pokedex:{slug}"
    cached = pokeapi._cache_get(cache_key)
    if cached is not None:
        return cached
    data = pokeapi._fetch_json(f"{pokeapi.POKEAPI_BASE_URL}/pokedex/{slug}")
    entradas = [
        {
            "especie_id": pokeapi._id_da_url(e["pokemon_species"]["url"]),
            "nome": e["pokemon_species"]["name"],
            "numero": e["entry_number"],
        }
        for e in sorted(data["pokemon_entries"], key=lambda e: e["entry_number"])
    ]
    pokeapi._cache_set(cache_key, entradas, TTL_DADOS_DE_JOGO)
    return entradas


def especies_do_jogo(slug: str) -> dict[int, dict]:
    """
    Espécies de um jogo, na ordem das suas Pokédex, com o número regional.
    Se o Pokémon aparece em mais de uma Pokédex do jogo (ex: Paldea e Kitakami),
    vale a primeira. Devolve {especie_id: {"numero", "pokedex", "ordem"}}.
    """
    jogo = JOGOS_POR_SLUG[slug]
    especies: dict[int, dict] = {}
    for dex_slug, dex_nome in jogo.pokedexes:
        for entrada in _entradas_da_pokedex(dex_slug):
            if entrada["especie_id"] not in especies:
                especies[entrada["especie_id"]] = {
                    "numero": entrada["numero"],
                    "pokedex": dex_nome,
                    "ordem": len(especies),
                }
    return especies


# ---------- Onde encontrar ----------

def locais_do_pokemon(identificador: str) -> dict | None:
    """
    Onde encontrar o Pokémon, jogo por jogo: região, local, como encontrar,
    níveis e chance. Devolve None se o Pokémon não existir.
    """
    detalhe = pokeapi.get_pokemon_detail(identificador)
    if detalhe is None:
        return None

    cache_key = f"pokeapi:locais:{detalhe['nome']}"
    cached = pokeapi._cache_get(cache_key)
    if cached is None:
        cached = pokeapi._fetch_json(f"{pokeapi.POKEAPI_BASE_URL}/pokemon/{detalhe['id']}/encounters")
        pokeapi._cache_set(cache_key, cached, TTL_DADOS_DE_JOGO)
    encontros = cached

    tabela = _tabela_locais()
    # jogo -> área -> dados agregados
    por_jogo: dict[str, dict[str, dict]] = {}
    for encontro in encontros:
        area = encontro["location_area"]["name"]
        info = tabela.get(area, {"local": area.replace("-", " ").title(), "area": None, "regiao": None})
        for versao in encontro["version_details"]:
            jogo = JOGO_DA_VERSAO.get(versao["version"]["name"])
            if jogo is None:
                continue  # Colosseum, XD e outros fora da série principal
            item = por_jogo.setdefault(jogo.slug, {}).setdefault(
                area, {**info, "versoes": set(), "metodos": {}}
            )
            item["versoes"].add(nome_da_versao(versao["version"]["name"]))
            for d in versao["encounter_details"]:
                metodo = METODOS.get(d["method"]["name"], "Encontro especial")
                m = item["metodos"].setdefault(
                    metodo, {"metodo": metodo, "nivel_min": d["min_level"], "nivel_max": d["max_level"], "chance": 0}
                )
                m["nivel_min"] = min(m["nivel_min"], d["min_level"])
                m["nivel_max"] = max(m["nivel_max"], d["max_level"])
                m["chance"] = max(m["chance"], d["chance"])

    # Em quais jogos o Pokémon existe (pela Pokédex), pra avisar quando faltam os locais
    especie_id = detalhe.get("especie_id") or detalhe["id"]
    jogos_resposta = []
    for jogo in JOGOS:
        areas = por_jogo.get(jogo.slug)
        try:
            no_jogo = especie_id in especies_do_jogo(jogo.slug)
        except httpx.HTTPError:
            no_jogo = bool(areas)
        if not areas and not no_jogo:
            continue

        todas_versoes = {nome_da_versao(v) for v in jogo.versoes}
        locais = []
        for item in (areas or {}).values():
            # Só aparece em uma das versões? (ex: "só em Sword")
            exclusivo = sorted(item["versoes"]) if item["versoes"] != todas_versoes else []
            locais.append(
                {
                    "regiao": REGIOES.get(item["regiao"] or "", None),
                    "local": item["local"],
                    "area": item["area"],
                    "so_em": exclusivo,
                    "metodos": sorted(item["metodos"].values(), key=lambda m: -m["chance"]),
                }
            )
        locais.sort(key=lambda l: (l["regiao"] or "", _chave_ordem_local(l["local"]), l["area"] or ""))
        jogos_resposta.append(
            {
                "jogo": jogo.slug,
                "nome": jogo.nome,
                "tem_dados": jogo.tem_locais,
                "locais": locais,
            }
        )

    return {"pokemon": detalhe["nome"], "jogos": jogos_resposta}


def _chave_ordem_local(nome: str) -> tuple:
    """Rotas em ordem numérica (Rota 2 antes da Rota 10); o resto em ordem alfabética."""
    if nome.startswith("Rota ") and nome[5:].isdigit():
        return (0, int(nome[5:]), "")
    return (1, 0, nome)
