"""Resultados e recorde da Liga (rotas /me/liga)."""

from datetime import timedelta

from app.routers.liga import hoje_na_liga

TIME = [6, 25, 94, 130, 143, 448]


def _resultado(**extra):
    return {"modo": "livre", "vitorias": 3, "rerolls_usados": 1, "pokemon_ids": TIME, **extra}


def _dia(delta=0):
    return (hoje_na_liga() + timedelta(days=delta)).isoformat()


def test_exige_login(client):
    assert client.get("/me/liga").status_code == 401
    assert client.post("/me/liga/resultados", json=_resultado()).status_code == 401


def test_recorde_vazio(client, auth):
    r = client.get("/me/liga", headers=auth).json()
    assert r["ligas_jogadas"] == 0 and r["melhor"] == 0 and r["titulos"] == 0
    assert r["hoje"] == _dia() and r["resultado_de_hoje"] is None


def test_registra_e_monta_recorde(client, auth):
    assert client.post("/me/liga/resultados", json=_resultado(vitorias=2), headers=auth).status_code == 201
    resp = client.post("/me/liga/resultados", json=_resultado(vitorias=5), headers=auth)
    assert resp.status_code == 201
    recorde = resp.json()["recorde"]
    assert recorde == {**recorde, "ligas_jogadas": 2, "melhor": 5, "titulos": 1}


def test_liga_do_dia_vale_a_primeira_tentativa(client, auth):
    primeira = client.post("/me/liga/resultados", json=_resultado(modo="dia", dia=_dia(), vitorias=1), headers=auth)
    assert primeira.status_code == 201 and primeira.json()["registrado"] is True

    segunda = client.post("/me/liga/resultados", json=_resultado(modo="dia", dia=_dia(), vitorias=5), headers=auth)
    assert segunda.status_code == 200
    corpo = segunda.json()
    assert corpo["registrado"] is False
    assert corpo["resultado"]["vitorias"] == 1
    assert corpo["recorde"]["ligas_jogadas"] == 1
    assert corpo["recorde"]["resultado_de_hoje"]["vitorias"] == 1


def test_liga_livre_pode_repetir(client, auth):
    for _ in range(3):
        assert client.post("/me/liga/resultados", json=_resultado(), headers=auth).status_code == 201
    assert client.get("/me/liga", headers=auth).json()["ligas_jogadas"] == 3


def test_liga_do_dia_aceita_ontem_mas_nao_antes(client, auth):
    ok = client.post("/me/liga/resultados", json=_resultado(modo="dia", dia=_dia(-1)), headers=auth)
    assert ok.status_code == 201
    velha = client.post("/me/liga/resultados", json=_resultado(modo="dia", dia=_dia(-2)), headers=auth)
    assert velha.status_code == 400
    futura = client.post("/me/liga/resultados", json=_resultado(modo="dia", dia=_dia(1)), headers=auth)
    assert futura.status_code == 400


def test_valida_o_resultado(client, auth):
    invalidos = [
        _resultado(vitorias=6),
        _resultado(rerolls_usados=4),
        _resultado(pokemon_ids=[1, 2, 3, 4, 5]),
        _resultado(pokemon_ids=[1, 1, 3, 4, 5, 6]),
        _resultado(pokemon_ids=[1, 2, 3, 4, 5, 10001]),
        _resultado(modo="dia"),  # sem o dia
        _resultado(dia=_dia()),  # livre com dia
    ]
    for corpo in invalidos:
        assert client.post("/me/liga/resultados", json=corpo, headers=auth).status_code == 422, corpo


def test_cada_um_ve_o_seu(client, auth, outro_auth):
    client.post("/me/liga/resultados", json=_resultado(vitorias=5), headers=auth)
    assert client.get("/me/liga", headers=outro_auth).json()["ligas_jogadas"] == 0


def test_conquistas_da_liga(client, auth):
    def novas():
        return {c["codigo"] for c in client.post("/me/conquistas/verificar", headers=auth).json()["novas"]}

    client.post("/me/liga/resultados", json=_resultado(vitorias=1, rerolls_usados=0), headers=auth)
    assert novas() == {"estreia_liga"}
    client.post("/me/liga/resultados", json=_resultado(vitorias=5, rerolls_usados=2), headers=auth)
    assert novas() == {"rumo_a_elite", "campeao_liga"}
    client.post("/me/liga/resultados", json=_resultado(modo="dia", dia=_dia(), vitorias=5, rerolls_usados=0), headers=auth)
    assert novas() == {"sem_segunda_chance", "campeao_do_dia"}
