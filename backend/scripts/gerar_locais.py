"""
Gera app/data/locais.json: para cada área de encontro da PokéAPI, o nome do
local e a região (ex: "kanto-route-1-area" -> Rota 1, Kanto).

A rota /pokemon/{nome}/encounters da PokéAPI só devolve o identificador da
área; descobrir o local e a região custaria 2 chamadas extras por área. Como
esses dados praticamente não mudam, geramos a tabela uma vez a partir dos CSVs
públicos da PokéAPI (github.com/PokeAPI/pokeapi).

Uso (na pasta backend):  python scripts/gerar_locais.py
"""

import csv
import io
import json
import re
from pathlib import Path

import httpx

BASE = "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv"
INGLES = "9"
DESTINO = Path(__file__).resolve().parent.parent / "app" / "data" / "locais.json"


def baixar(nome: str) -> list[dict]:
    resposta = httpx.get(f"{BASE}/{nome}.csv", timeout=60)
    resposta.raise_for_status()
    return list(csv.DictReader(io.StringIO(resposta.text)))


def traduzir(nome: str) -> str:
    """Traduz os padrões mais comuns ("Route 1" -> "Rota 1"); nomes próprios ficam como nos jogos."""
    nome = re.sub(r"^Route (\d+)", r"Rota \1", nome)
    nome = re.sub(r"^Sea Route (\d+)", r"Rota marítima \1", nome)
    return nome


def main() -> None:
    regioes = {r["id"]: r["identifier"] for r in baixar("regions")}
    locais = {r["id"]: r for r in baixar("locations")}
    nomes_locais = {r["location_id"]: r["name"] for r in baixar("location_names") if r["local_language_id"] == INGLES}
    nomes_areas = {r["location_area_id"]: r["name"] for r in baixar("location_area_prose") if r["local_language_id"] == INGLES}

    tabela = {}
    for area in baixar("location_areas"):
        local = locais[area["location_id"]]
        # Mesmo formato de nome que a API usa: "<local>-<área>" ou "<local>-area"
        chave = f"{local['identifier']}-{area['identifier'] or 'area'}"
        nome_local = nomes_locais.get(local["id"], local["identifier"].replace("-", " ").title())
        nome_area = nomes_areas.get(area["id"], "")
        # A descrição da área costuma repetir o local ("Mount Moon (1F)", "Road 1"):
        # guardamos só o detalhe útil, que vem entre parênteses ou depois do nome do local
        parenteses = re.search(r"\(([^)]+)\)", nome_area)
        if parenteses:
            detalhe = parenteses.group(1)
        elif nome_area.startswith(nome_local):
            detalhe = nome_area[len(nome_local):].strip(" -")
        else:
            detalhe = ""
        # Sem descrição em inglês: usa o identificador da área ("fighting-dojo" -> "Fighting Dojo")
        if not detalhe and area["identifier"] and area["identifier"] != "area":
            detalhe = area["identifier"].replace("-", " ").title()
        tabela[chave] = {
            "local": traduzir(nome_local),
            "area": detalhe or None,
            "regiao": regioes.get(local["region_id"]),
        }

    DESTINO.parent.mkdir(parents=True, exist_ok=True)
    DESTINO.write_text(json.dumps(tabela, ensure_ascii=False, separators=(",", ":"), sort_keys=True))
    print(f"{len(tabela)} áreas gravadas em {DESTINO}")


if __name__ == "__main__":
    main()
