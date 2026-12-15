"""
Gera lib/dex-do-dia/pokemon.json: o que o Dex do Dia compara em cada uma das
1025 espécies (forma padrão): tipos, geração, cor, estágio na linha evolutiva,
altura (decímetros) e peso (hectogramas), como a PokéAPI guarda.

O jogo roda no navegador com essa tabela, sem depender da PokéAPI nem do backend.
Os dados vêm dos CSVs públicos da PokéAPI.

Uso (na pasta frontend):  python scripts/gerar_dados_dex_do_dia.py
"""

import csv
import io
import json
import urllib.request
from pathlib import Path

BASE = "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv"
DESTINO = Path(__file__).resolve().parent.parent / "lib" / "dex-do-dia" / "pokemon.json"
ULTIMA_ESPECIE = 1025


def baixar(nome: str) -> list[dict]:
    with urllib.request.urlopen(f"{BASE}/{nome}.csv", timeout=60) as resposta:
        return list(csv.DictReader(io.StringIO(resposta.read().decode("utf-8"))))


def main() -> None:
    tipos = {r["id"]: r["identifier"] for r in baixar("types")}
    cores = {r["id"]: r["identifier"] for r in baixar("pokemon_colors")}
    especies = {r["id"]: r for r in baixar("pokemon_species") if int(r["id"]) <= ULTIMA_ESPECIE}

    padrao = {
        r["id"]: r
        for r in baixar("pokemon")
        if r["is_default"] == "1" and int(r["species_id"]) <= ULTIMA_ESPECIE
    }
    tipos_por_pokemon: dict[str, list[tuple[int, str]]] = {}
    for r in baixar("pokemon_types"):
        if r["pokemon_id"] in padrao:
            tipos_por_pokemon.setdefault(r["pokemon_id"], []).append((int(r["slot"]), tipos[r["type_id"]]))

    def estagio(especie_id: str) -> int:
        """1 = começo da linha evolutiva; cada pré-evolução soma 1."""
        n = 1
        anterior = especies[especie_id]["evolves_from_species_id"]
        while anterior:
            n += 1
            anterior = especies[anterior]["evolves_from_species_id"]
        return n

    lista = []
    for pid, p in padrao.items():
        esp = especies[p["species_id"]]
        lista.append(
            {
                "id": int(p["species_id"]),
                "nome": esp["identifier"],
                "tipos": [t for _, t in sorted(tipos_por_pokemon[pid])],
                "geracao": int(esp["generation_id"]),
                "cor": cores[esp["color_id"]],
                "estagio": estagio(p["species_id"]),
                "altura": int(p["height"]),
                "peso": int(p["weight"]),
            }
        )
    lista.sort(key=lambda p: p["id"])
    DESTINO.parent.mkdir(parents=True, exist_ok=True)
    DESTINO.write_text(json.dumps(lista, ensure_ascii=False, separators=(",", ":")))
    print(f"{len(lista)} Pokémon gravados em {DESTINO}")


if __name__ == "__main__":
    main()
