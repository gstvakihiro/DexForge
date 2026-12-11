"""Favoritos e capturados (rotas /me/pokemon)."""


def test_exige_login(client):
    assert client.get("/me/pokemon").status_code in (401, 403)


def test_pokemon_nunca_marcado_vem_tudo_falso(client, auth):
    r = client.get("/me/pokemon/25", headers=auth)
    assert r.status_code == 200
    assert r.json()["favorito"] is False and r.json()["capturado"] is False


def test_marcar_e_listar(client, auth):
    r = client.put("/me/pokemon/6", json={"favorito": True}, headers=auth)
    assert r.status_code == 200
    assert r.json()["pokemon_nome"] == "charizard" and r.json()["tipos"] == ["fire", "flying"]

    client.put("/me/pokemon/6", json={"capturado": True}, headers=auth)
    client.put("/me/pokemon/25", json={"capturado": True}, headers=auth)

    tudo = client.get("/me/pokemon", headers=auth).json()
    assert [i["pokemon_nome"] for i in tudo["itens"]] == ["charizard", "pikachu"]
    assert tudo["resumo"] == {"total_favoritos": 1, "total_capturados": 2, "total_pokemon": 1025}

    favoritos = client.get("/me/pokemon", params={"filtro": "favoritos"}, headers=auth).json()
    assert [i["pokemon_id"] for i in favoritos["itens"]] == [6]


def test_desmarcar_tudo_apaga_o_registro(client, auth):
    client.put("/me/pokemon/6", json={"favorito": True, "capturado": True}, headers=auth)
    r = client.put("/me/pokemon/6", json={"favorito": False, "capturado": False}, headers=auth)
    assert r.status_code == 200
    assert client.get("/me/pokemon", headers=auth).json()["itens"] == []


def test_desmarcar_algo_nunca_marcado_nao_cria_registro(client, auth):
    r = client.put("/me/pokemon/1", json={"favorito": False}, headers=auth)
    assert r.status_code == 200
    assert client.get("/me/pokemon", headers=auth).json()["itens"] == []


def test_pokemon_inexistente(client, auth):
    assert client.put("/me/pokemon/99999", json={"favorito": True}, headers=auth).status_code == 404


def test_forma_alternativa_nao_conta_no_progresso(client, auth):
    client.put("/me/pokemon/10034", json={"capturado": True}, headers=auth)
    resumo = client.get("/me/pokemon", headers=auth).json()["resumo"]
    assert resumo["total_capturados"] == 0


def test_um_usuario_nao_ve_a_colecao_do_outro(client, auth, outro_auth):
    client.put("/me/pokemon/6", json={"favorito": True}, headers=auth)
    assert client.get("/me/pokemon", headers=outro_auth).json()["itens"] == []
