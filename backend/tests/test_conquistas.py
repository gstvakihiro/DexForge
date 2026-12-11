"""Painel e conquistas (rotas /me/dashboard e /me/conquistas/verificar)."""

import threading

from fastapi.testclient import TestClient

from app.main import app
from app.models.user_pokemon import UserPokemon


def _codigos(resposta):
    return {c["codigo"] for c in resposta.json()["novas"]}


def test_painel_vazio(client, auth):
    d = client.get("/me/dashboard", headers=auth).json()
    assert d["resumo"]["capturados"] == 0
    assert d["novas_conquistas"] == []
    assert sum(g["total"] for g in d["por_geracao"]) == 1025


def test_conquistas_desbloqueiam_uma_vez_so(client, auth):
    client.put("/me/pokemon/1", json={"capturado": True, "favorito": True}, headers=auth)
    for i in (4, 7):
        client.put(f"/me/pokemon/{i}", json={"capturado": True}, headers=auth)

    novas = _codigos(client.post("/me/conquistas/verificar", headers=auth))
    assert novas == {"primeiro_favorito", "primeira_captura", "iniciais_kanto"}
    assert _codigos(client.post("/me/conquistas/verificar", headers=auth)) == set()


def test_conquista_fica_mesmo_desmarcando(client, auth):
    client.put("/me/pokemon/6", json={"favorito": True}, headers=auth)
    client.post("/me/conquistas/verificar", headers=auth)
    client.put("/me/pokemon/6", json={"favorito": False}, headers=auth)

    conquistas = {c["codigo"]: c for c in client.get("/me/dashboard", headers=auth).json()["conquistas"]}
    assert conquistas["primeiro_favorito"]["desbloqueada"] is True
    assert conquistas["primeiro_favorito"]["progresso"] == 0


def test_conquistas_de_time(client, auth):
    client.post("/me/teams", json={"nome": "t", "pokemon_ids": [1, 4, 7, 25, 94, 6]}, headers=auth)
    assert _codigos(client.post("/me/conquistas/verificar", headers=auth)) == {"primeiro_time", "time_completo"}


def test_painel_preenche_tipos_de_registros_antigos(client, auth, usuario, db):
    # Registro criado antes da coluna "tipos" existir
    db.add(UserPokemon(user_id=usuario.id, pokemon_id=25, pokemon_nome="pikachu", capturado=True, favorito=False, tipos=None))
    db.commit()
    d = client.get("/me/dashboard", headers=auth).json()
    assert {"tipo": "electric", "quantidade": 1} in d["por_tipo"]
    geracoes = {g["geracao"]: g["capturados"] for g in d["por_geracao"]}
    assert geracoes["generation-i"] == 1


def test_avaliacoes_simultaneas_nao_duplicam(auth, usuario, db):
    db.add(UserPokemon(user_id=usuario.id, pokemon_id=4, pokemon_nome="charmander", capturado=True, favorito=True, tipos=["fire"]))
    db.commit()
    respostas = []

    def verificar():
        respostas.append(TestClient(app).post("/me/conquistas/verificar", headers=auth))

    threads = [threading.Thread(target=verificar) for _ in range(4)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()

    assert all(r.status_code == 200 for r in respostas)
    # As 2 conquistas são anunciadas uma vez cada, no total das 4 requisições
    assert sum(len(r.json()["novas"]) for r in respostas) == 2
