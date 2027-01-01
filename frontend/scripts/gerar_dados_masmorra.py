"""
Gera lib/masmorra/evolucoes.json: pra cada espécie, em quem ela evolui e em que
nível isso acontece na Masmorra.

Uma partida da Masmorra passa por uns 25 níveis, então o nível de evolução é
encurtado: 70% do nível original, entre 9 e 30. Evoluções que não usam nível
(pedra, troca, amizade...) viram nível 17 na primeira evolução e 26 na segunda.
Espécies com mais de uma evolução (como o Eevee) listam todas; o jogo sorteia.

Os dados vêm dos CSVs públicos da PokéAPI.

Uso (na pasta frontend):  python scripts/gerar_dados_masmorra.py
"""

import csv
import io
import json
import urllib.request
from pathlib import Path

BASE = "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv"
DESTINO = Path(__file__).resolve().parent.parent / "lib" / "masmorra" / "evolucoes.json"
ULTIMA_ESPECIE = 1025


def baixar(nome: str) -> list[dict]:
    with urllib.request.urlopen(f"{BASE}/{nome}.csv", timeout=60) as resposta:
        return list(csv.DictReader(io.StringIO(resposta.read().decode("utf-8"))))


def main() -> None:
    especies = {int(r["id"]): r for r in baixar("pokemon_species")}
    nivel_real: dict[int, int] = {}
    for r in baixar("pokemon_evolution"):
        if r["minimum_level"]:
            alvo = int(r["evolved_species_id"])
            nivel_real[alvo] = min(nivel_real.get(alvo, 999), int(r["minimum_level"]))

    evolucoes: dict[str, list[list[int]]] = {}
    for id_, r in sorted(especies.items()):
        if id_ > ULTIMA_ESPECIE or not r["evolves_from_species_id"]:
            continue
        pai = int(r["evolves_from_species_id"])
        segunda = bool(especies[pai]["evolves_from_species_id"])
        if id_ in nivel_real:
            nivel = max(9, min(30, round(nivel_real[id_] * 0.7)))
        else:
            nivel = 26 if segunda else 17
        evolucoes.setdefault(str(pai), []).append([id_, nivel])

    DESTINO.write_text(json.dumps(evolucoes, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{len(evolucoes)} espécies com evolução → {DESTINO}")


if __name__ == "__main__":
    main()
