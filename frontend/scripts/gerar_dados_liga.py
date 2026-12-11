"""
Gera lib/liga/pokemon.json: tipos, stats base e se é lendário/mítico de cada
uma das 1025 espécies (forma padrão), para o jogo da Liga.

O jogo roda inteiro no navegador com essa tabela: abre na hora e não depende
da PokéAPI nem do backend. Os dados vêm dos CSVs públicos da PokéAPI.

Uso (na pasta frontend):  python scripts/gerar_dados_liga.py
"""

import csv
import io
import json
import urllib.request
from pathlib import Path

BASE = "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv"
DESTINO = Path(__file__).resolve().parent.parent / "lib" / "liga" / "pokemon.json"
ULTIMA_ESPECIE = 1025
ORDEM_STATS = ["hp", "attack", "defense", "special-attack", "special-defense", "speed"]


def baixar(nome: str) -> list[dict]:
    with urllib.request.urlopen(f"{BASE}/{nome}.csv", timeout=60) as resposta:
        return list(csv.DictReader(io.StringIO(resposta.read().decode("utf-8"))))


def main() -> None:
    tipos = {r["id"]: r["identifier"] for r in baixar("types")}
    stats = {r["id"]: r["identifier"] for r in baixar("stats")}
    especies = {r["id"]: r for r in baixar("pokemon_species")}

    padrao = {
        r["id"]: r
        for r in baixar("pokemon")
        if r["is_default"] == "1" and int(r["species_id"]) <= ULTIMA_ESPECIE
    }

    tipos_por_pokemon: dict[str, list[tuple[int, str]]] = {}
    for r in baixar("pokemon_types"):
        if r["pokemon_id"] in padrao:
            tipos_por_pokemon.setdefault(r["pokemon_id"], []).append((int(r["slot"]), tipos[r["type_id"]]))

    stats_por_pokemon: dict[str, dict[str, int]] = {}
    for r in baixar("pokemon_stats"):
        if r["pokemon_id"] in padrao:
            stats_por_pokemon.setdefault(r["pokemon_id"], {})[stats[r["stat_id"]]] = int(r["base_stat"])

    lista = []
    for pid, p in padrao.items():
        esp = especies[p["species_id"]]
        lista.append(
            {
                "id": int(p["species_id"]),
                "nome": esp["identifier"],
                "tipos": [t for _, t in sorted(tipos_por_pokemon[pid])],
                # [HP, Ataque, Defesa, Atq. especial, Def. especial, Velocidade]
                "stats": [stats_por_pokemon[pid][s] for s in ORDEM_STATS],
                "lendario": esp["is_legendary"] == "1" or esp["is_mythical"] == "1",
            }
        )
    lista.sort(key=lambda p: p["id"])

    DESTINO.parent.mkdir(parents=True, exist_ok=True)
    DESTINO.write_text(json.dumps(lista, ensure_ascii=False, separators=(",", ":")))
    print(f"{len(lista)} Pokémon gravados em {DESTINO}")


if __name__ == "__main__":
    main()
