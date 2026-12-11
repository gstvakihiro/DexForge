"""Pokédex por jogo e onde encontrar cada Pokémon."""


def test_lista_de_jogos_do_mais_novo_pro_mais_antigo(client):
    jogos = client.get("/pokemon/jogos").json()
    slugs = [j["slug"] for j in jogos]
    assert slugs[0] == "legends-za" and slugs[-1] == "red-blue-yellow"
    sv = next(j for j in jogos if j["slug"] == "scarlet-violet")
    assert sv["pokedexes"] == ["Paldea", "Kitakami", "Blueberry"]
    assert sv["tem_locais"] is False


def test_busca_por_jogo_usa_ordem_e_numero_regional(client):
    r = client.get("/pokemon", params={"jogo": "sword-shield", "limit": 10}).json()
    # Ordem da Pokédex de Galar (pelo número regional) e depois a da Ilha da Armadura
    nomes = [p["nome"] for p in r["resultados"]]
    assert nomes == ["especie-810", "charizard", "gengar", "pikachu", "eevee", "bulbasaur", "squirtle"]
    pikachu = r["resultados"][3]
    assert pikachu["numero_regional"] == 194 and pikachu["pokedex_regional"] == "Galar"
    # Pikachu também está na Ilha da Armadura, mas vale a primeira Pokédex do jogo (Galar)
    bulbasaur = r["resultados"][5]
    assert bulbasaur["pokedex_regional"] == "Ilha da Armadura" and bulbasaur["numero_regional"] == 1


def test_jogo_combina_com_outros_filtros(client):
    r = client.get("/pokemon", params={"jogo": "red-blue-yellow", "tipo": "water"}).json()
    assert [p["nome"] for p in r["resultados"]] == ["squirtle", "wartortle", "blastoise", "lapras"]
    assert r["resultados"][3]["numero_regional"] == 131


def test_busca_sem_jogo_nao_tem_numero_regional(client):
    p = client.get("/pokemon", params={"limit": 1}).json()["resultados"][0]
    assert p["numero_regional"] is None


def test_jogo_desconhecido(client):
    assert client.get("/pokemon", params={"jogo": "pokemon-amarelo-pirata"}).status_code == 400


def test_onde_encontrar_agrupa_por_jogo(client):
    r = client.get("/pokemon/pikachu/locais")
    assert r.status_code == 200
    jogos = {j["jogo"]: j for j in r.json()["jogos"]}

    kanto = jogos["red-blue-yellow"]
    locais = {l["local"]: l for l in kanto["locais"]}
    assert set(locais) == {"Viridian Forest", "Kanto Power Plant", "Pallet Town"}
    assert locais["Viridian Forest"]["regiao"] == "Kanto"
    assert locais["Viridian Forest"]["so_em"] == ["Blue", "Red"]  # não aparece no Yellow
    assert locais["Pallet Town"]["metodos"] == [
        {"metodo": "Presente", "nivel_min": 5, "nivel_max": 5, "chance": 100}
    ]
    # Detalhes repetidos do mesmo método viram uma faixa de nível
    usina = locais["Kanto Power Plant"]["metodos"][0]
    assert (usina["nivel_min"], usina["nivel_max"], usina["chance"]) == (20, 24, 25)


def test_onde_encontrar_traduz_e_marca_exclusivos(client):
    jogos = {j["jogo"]: j for j in client.get("/pokemon/pikachu/locais").json()["jogos"]}
    galar = {(l["local"], l["area"]): l for l in jogos["sword-shield"]["locais"]}
    assert galar[("Rota 4", None)]["so_em"] == []
    raide = galar[("Rolling Fields", "Max Den A")]
    assert raide["so_em"] == ["Sword"] and raide["metodos"][0]["metodo"] == "Reide Dynamax"


def test_jogos_sem_dados_de_local_aparecem_com_aviso(client):
    # Pikachu está na Pokédex de Kanto e de Galar; os outros jogos não têm locais nem Pokédex nos dados de teste
    jogos = {j["jogo"]: j for j in client.get("/pokemon/pikachu/locais").json()["jogos"]}
    assert jogos["sword-shield"]["tem_dados"] is True
    assert "colosseum" not in jogos  # fora da série principal


def test_jogo_sem_locais_na_pokeapi(client):
    # Charizard está na Pokédex de Galar, mas não tem encontros nos dados de teste
    jogos = {j["jogo"]: j for j in client.get("/pokemon/charizard/locais").json()["jogos"]}
    assert jogos["sword-shield"]["locais"] == []


def test_locais_de_pokemon_inexistente(client):
    assert client.get("/pokemon/missingno/locais").status_code == 404
