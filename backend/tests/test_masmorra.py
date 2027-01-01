"""Masmorra: partidas, brasas, melhorias, XP, conquistas, placar e perfil."""

from datetime import datetime, timedelta

from app.core.security import create_access_token
from app.routers.liga import hoje_na_liga
from app.services.masmorra import brasas_da_partida, xp_das_masmorras
from tests.conftest import _criar_usuario


def _headers(user):
    return {"Authorization": f"Bearer {create_access_token(str(user.id))}"}


def _jogar(client, h, modo="livre", andar=4, venceu=False, chefes=None, derrotados=10, recrutados=2, passos=90, dia=None, time=None, evolucoes=1):
    if chefes is None:
        chefes = 2 if venceu else (1 if andar >= 6 else 0)
    corpo = {"modo": modo, "andar": andar, "venceu": venceu, "chefes": chefes, "derrotados": derrotados,
             "recrutados": recrutados, "evolucoes": evolucoes, "passos": passos, "time": time or [4, 7]}
    if modo == "dia":
        corpo["dia"] = (dia or hoje_na_liga()).isoformat()
    return client.post("/me/masmorra/partidas", json=corpo, headers=h)


def test_brasas_e_xp():
    assert brasas_da_partida(4, 10, 0, False) == 8 + 10
    assert brasas_da_partida(10, 200, 2, True) == 20 + 60 + 16 + 20  # vencidos contam até 60
    hoje, t = hoje_na_liga(), datetime(2026, 12, 31, 12)
    partidas = [("dia", hoje, 10, True, t)] + [("livre", hoje, 4, False, t + timedelta(minutes=i)) for i in range(7)]
    assert xp_das_masmorras(partidas) == (80 + 40) + 5 * 12  # só as 5 primeiras livres do dia


def test_masmorra_do_dia_vale_uma_vez(client, auth):
    r = _jogar(client, auth, modo="dia", andar=6, passos=120)
    assert r.status_code == 201
    corpo = r.json()
    assert corpo["xp_ganho"] == 48 and corpo["brasas_ganhas"] == 12 + 10 + 8
    assert corpo["resumo"]["masmorra_do_dia"] == {"dia": hoje_na_liga().isoformat(), "andar": 6, "venceu": False, "passos": 120, "time": [4, 7]}
    assert corpo["resumo"]["brasas"] == 30 and corpo["resumo"]["recorde_dia"] == 6

    r = _jogar(client, auth, modo="dia", andar=9)
    assert r.status_code == 200 and r.json()["registrado"] is False and r.json()["brasas_ganhas"] == 0
    resumo = client.get("/me/masmorra", headers=auth).json()
    assert resumo["masmorra_do_dia"]["andar"] == 6 and resumo["brasas"] == 30


def test_livre_da_xp_nas_cinco_primeiras(client, auth):
    ganhos = [_jogar(client, auth, andar=3).json()["xp_ganho"] for _ in range(6)]
    assert ganhos == [9, 9, 9, 9, 9, 0]
    resumo = client.get("/me/masmorra", headers=auth).json()
    assert resumo["partidas_livres_hoje"] == 6 and resumo["recorde_livre"] == 3 and resumo["recorde_dia"] is None
    assert resumo["brasas"] == 6 * (6 + 10)  # brasas valem em todas as partidas
    assert client.get("/me/nivel", headers=auth).json()["fontes"]["masmorra"] == 45


def test_validacoes(client, auth):
    assert _jogar(client, auth, andar=7, venceu=True, chefes=2).status_code == 400  # conquistou sem chegar no 10?
    assert _jogar(client, auth, andar=3, chefes=1).status_code == 400  # chefe antes do andar 5
    assert _jogar(client, auth, andar=7, chefes=0).status_code == 400  # passou do 5 sem vencer o chefe
    assert _jogar(client, auth, recrutados=20, derrotados=3).status_code == 400
    assert _jogar(client, auth, time=[0]).status_code == 400
    assert _jogar(client, auth, time=[1, 2, 3, 4, 5]).status_code == 422
    assert _jogar(client, auth, andar=11).status_code == 400  # só o Abismo passa do 10
    assert _jogar(client, auth, andar=1000, modo="infinito").status_code == 422
    # Números impossíveis pro andar
    assert _jogar(client, auth, andar=3, derrotados=200).status_code == 400
    assert _jogar(client, auth, andar=3, passos=5000).status_code == 400
    assert _jogar(client, auth, modo="dia", dia=hoje_na_liga() - timedelta(days=3)).status_code == 400
    assert _jogar(client, auth, andar=5, chefes=1).status_code == 201  # venceu o chefe e caiu antes de descer
    assert client.post("/me/masmorra/partidas", json={}).status_code == 401


def test_melhorias(client, auth):
    assert client.post("/me/masmorra/melhorias", json={"melhoria": "mochila"}, headers=auth).status_code == 400  # sem brasas
    _jogar(client, auth, andar=10, venceu=True, derrotados=40, recrutados=3)  # 20 + 40 + 16 + 20 = 96
    r = client.post("/me/masmorra/melhorias", json={"melhoria": "tocha"}, headers=auth)
    assert r.status_code == 200 and r.json()["brasas"] == 36 and r.json()["melhorias"] == ["tocha"]
    r = client.post("/me/masmorra/melhorias", json={"melhoria": "mochila"}, headers=auth)
    assert r.json()["brasas"] == 11 and r.json()["melhorias"] == ["mochila", "tocha"]  # na ordem do Acampamento
    assert client.post("/me/masmorra/melhorias", json={"melhoria": "tocha"}, headers=auth).status_code == 409
    assert client.post("/me/masmorra/melhorias", json={"melhoria": "quarto"}, headers=auth).status_code == 400
    assert client.post("/me/masmorra/melhorias", json={"melhoria": "foguete"}, headers=auth).status_code == 404


def test_conquistas(client, auth):
    _jogar(client, auth, andar=10, venceu=True)
    client.post("/me/conquistas/verificar", headers=auth)
    feitas = {c["codigo"] for c in client.get("/me/dashboard", headers=auth).json()["conquistas"] if c["desbloqueada"]}
    assert {"primeira_descida", "fundo_da_masmorra"} <= feitas and "acampamento_completo" not in feitas


def test_placar_e_perfil(client, db):
    h = {}
    for nome in ("ana", "beto", "caca", "duda"):
        h[nome] = _headers(_criar_usuario(db, nome=nome))
        client.put("/me/treinador", json={"nome": nome}, headers=h[nome])
    _jogar(client, h["ana"], modo="dia", andar=7, passos=150)
    _jogar(client, h["beto"], modo="dia", andar=7, passos=110)  # mesmo andar, menos passos: na frente
    _jogar(client, h["caca"], modo="dia", andar=10, venceu=True, passos=300)
    _jogar(client, h["duda"], modo="dia", andar=2)
    _jogar(client, h["duda"], modo="livre", andar=9, chefes=1)  # livre não entra no placar do dia

    r = client.get("/placar", params={"jogo": "masmorra", "escopo": "todos"}).json()
    assert [l["nome"] for l in r["linhas"]] == ["caca", "beto", "ana", "duda"]
    assert r["linhas"][0]["hoje"]["masmorra_venceu"] is True

    p = client.get("/treinadores/duda").json()
    assert p["recorde_masmorra"] == 9
    assert p["hoje"]["masmorra_andar"] == 2


def test_abismo_sem_fundo(client, auth, db):
    # Só libera depois de conquistar os 10 andares
    assert _jogar(client, auth, modo="infinito", andar=12, chefes=2).status_code == 403
    _jogar(client, auth, andar=10, venceu=True)
    assert client.get("/me/masmorra", headers=auth).json()["conquistou"] is True

    r = _jogar(client, auth, modo="infinito", andar=23, chefes=4, derrotados=50, recrutados=5)
    assert r.status_code == 201
    assert r.json()["xp_ganho"] == 23 * 3 and r.json()["resumo"]["recorde_infinito"] == 23
    assert _jogar(client, auth, modo="infinito", andar=23, chefes=2).status_code == 400  # passou do 20 sem vencer o chefe
    assert _jogar(client, auth, modo="infinito", andar=20, chefes=4).status_code == 201  # caiu no chefe do 20
    assert _jogar(client, auth, modo="infinito", andar=12, venceu=True, chefes=2).status_code == 400  # não tem fim
    assert _jogar(client, auth, modo="livre", andar=12, chefes=2).status_code == 400  # só o Abismo passa do 10

    # Uma descida longa passa dos 300 vencidos e das 100 evoluções de antes: tem que valer
    longa = _jogar(client, auth, modo="infinito", andar=21, chefes=4, derrotados=340, recrutados=30, evolucoes=120, passos=6200)
    assert longa.status_code == 201, longa.text
    client.put("/me/treinador", json={"nome": "fundo"}, headers=auth)
    outro = _headers(_criar_usuario(db, nome="raso"))
    client.put("/me/treinador", json={"nome": "raso"}, headers=outro)
    _jogar(client, outro, andar=10, venceu=True)
    _jogar(client, outro, modo="infinito", andar=14, chefes=2)
    r = client.get("/placar", params={"jogo": "abismo", "escopo": "todos"}).json()
    assert [(l["nome"], l["hoje"]["abismo_recorde"]) for l in r["linhas"]] == [("fundo", 23), ("raso", 14)]

    p = client.get("/treinadores/fundo").json()
    assert p["recorde_abismo"] == 23 and p["recorde_masmorra"] == 10

    client.post("/me/conquistas/verificar", headers=auth)
    feitas = {c["codigo"] for c in client.get("/me/dashboard", headers=auth).json()["conquistas"] if c["desbloqueada"]}
    assert "sem_fundo" in feitas
