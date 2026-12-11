"""Busca, ficha, formas, evoluções e sorteio (dados públicos, sem login)."""


def test_busca_lista_so_especies(client):
    r = client.get("/pokemon", params={"limit": 5})
    assert r.status_code == 200
    dados = r.json()
    assert dados["total"] == 1025  # formas alternativas (10001+) ficam de fora
    assert [p["nome"] for p in dados["resultados"]] == ["bulbasaur", "ivysaur", "venusaur", "charmander", "charmeleon"]


def test_busca_devolve_tipos_na_ordem(client):
    r = client.get("/pokemon", params={"nome": "charizard"})
    assert r.json()["resultados"][0]["tipos"] == ["fire", "flying"]


def test_busca_combina_filtros_e_pagina(client):
    r = client.get("/pokemon", params={"tipo": "poison", "limit": 2, "offset": 1})
    dados = r.json()
    # bulbasaur, ivysaur, venusaur, weedle, kakuna, beedrill, ekans, arbok e gengar
    assert dados["total"] == 9
    assert len(dados["resultados"]) == 2


def test_busca_por_numero(client):
    r = client.get("/pokemon", params={"numero": 25})
    assert [p["nome"] for p in r.json()["resultados"]] == ["pikachu"]


def test_ficha_completa(client):
    r = client.get("/pokemon/charizard")
    assert r.status_code == 200
    p = r.json()
    assert p["id"] == 6 and p["altura"] == 17 and p["peso"] == 905
    assert p["stats"]["special-attack"] == 109
    assert p["cadeia_evolucao"] == ["charmander", "charmeleon", "charizard"]
    assert [f["rotulo"] for f in p["formas"]] == ["Normal", "Mega X", "Mega Y", "Gigantamax"]


def test_ficha_por_numero_e_inexistente(client):
    assert client.get("/pokemon/25").json()["nome"] == "pikachu"
    assert client.get("/pokemon/missingno").status_code == 404


def test_forma_alternativa_usa_numero_da_especie(client):
    p = client.get("/pokemon/charizard-mega-x").json()
    assert p["id"] == 10034
    assert p["especie_id"] == 6 and p["nome_especie"] == "charizard"
    assert p["rotulo_forma"] == "Mega X"
    assert p["tipos"] == ["fire", "dragon"]


def test_evolucao_ramificada_com_condicoes(client):
    arvore = client.get("/pokemon/eevee").json()["arvore_evolucao"]
    condicoes = {n["nome"]: n["condicao"] for n in arvore["evolui_para"]}
    assert len(condicoes) == 8
    assert condicoes["vaporeon"] == "Pedra da Água"
    assert condicoes["espeon"] == "Amizade alta (de dia)"
    assert condicoes["umbreon"] == "Amizade alta (à noite)"
    assert condicoes["sylveon"] == "Afeição alta"


def test_evolucao_por_nivel_e_troca(client):
    charmander = client.get("/pokemon/charizard").json()["arvore_evolucao"]
    assert charmander["evolui_para"][0]["condicao"] == "Nível 16"
    gastly = client.get("/pokemon/gengar").json()["arvore_evolucao"]
    assert gastly["evolui_para"][0]["evolui_para"][0]["condicao"] == "Troca"


def test_sorteio_nunca_devolve_forma_alternativa(client, monkeypatch):
    from app.services import pokeapi

    sorteaveis = []

    def escolher(lista):
        sorteaveis.extend(lista)
        return next(p for p in lista if p["nome"] == "pikachu")

    monkeypatch.setattr(pokeapi.random, "choice", escolher)
    r = client.get("/pokemon/random")
    assert r.status_code == 200 and r.json()["nome"] == "pikachu"
    assert len(sorteaveis) == 1025
    assert all(p["id"] < 10001 for p in sorteaveis)
