"""Duelo de stats: partidas, XP, conquistas, placar e perfil."""

from datetime import datetime, timedelta

from app.core.security import create_access_token
from app.routers.liga import hoje_na_liga
from app.services.duelo import xp_dos_duelos
from tests.conftest import _criar_usuario


def _headers(user):
    return {"Authorization": f"Bearer {create_access_token(str(user.id))}"}


def _jogar(client, h, modo="livre", venceu=True, cartas=None, rodadas=18, truques=True, nivel="normal", dia=None):
    corpo = {"modo": modo, "nivel": nivel, "venceu": venceu, "cartas": cartas if cartas is not None else (14 if venceu else 6),
             "rodadas": rodadas, "usou_truques": truques}
    if modo == "dia":
        corpo["dia"] = (dia or hoje_na_liga()).isoformat()
    return client.post("/me/duelo/partidas", json=corpo, headers=h)


def test_xp_dos_duelos():
    hoje, t = hoje_na_liga(), datetime(2026, 12, 29, 12)
    partidas = [("dia", hoje, "normal", True, t)] + [("livre", hoje, "normal", True, t + timedelta(minutes=i)) for i in range(7)]
    assert xp_dos_duelos(partidas) == 60 + 5 * 30  # só as 5 primeiras vitórias livres do dia
    assert xp_dos_duelos([("livre", hoje, "dificil", True, t)]) == 45
    assert xp_dos_duelos([("livre", hoje, "normal", False, t), ("dia", hoje, "normal", False, t)]) == 0


def test_duelo_do_dia_vale_uma_vez(client, auth):
    r = _jogar(client, auth, modo="dia", rodadas=12)
    assert r.status_code == 201
    assert r.json()["xp_ganho"] == 60
    assert r.json()["resumo"]["duelo_do_dia"] == {"dia": hoje_na_liga().isoformat(), "venceu": True, "cartas": 14, "rodadas": 12}

    r = _jogar(client, auth, modo="dia", venceu=False)
    assert r.status_code == 200 and r.json()["registrado"] is False and r.json()["xp_ganho"] == 0
    assert client.get("/me/duelo", headers=auth).json()["duelo_do_dia"]["venceu"] is True


def test_livre_da_xp_nas_cinco_primeiras_vitorias(client, auth):
    ganhos = [_jogar(client, auth).json()["xp_ganho"] for _ in range(6)]
    assert ganhos == [30, 30, 30, 30, 30, 0]
    assert _jogar(client, auth, venceu=False).json()["xp_ganho"] == 0
    resumo = client.get("/me/duelo", headers=auth).json()
    assert resumo["vitorias"] == 6 and resumo["vitorias_livres_hoje"] == 6
    assert client.get("/me/nivel", headers=auth).json()["fontes"]["duelo"] == 150


def test_dificil_vale_mais(client, auth):
    assert _jogar(client, auth, nivel="dificil").json()["xp_ganho"] == 45


def test_validacoes(client, auth):
    assert _jogar(client, auth, venceu=True, cartas=5).status_code == 400  # venceu com menos da metade?
    assert _jogar(client, auth, cartas=21).status_code == 422
    assert _jogar(client, auth, rodadas=0).status_code == 422
    assert _jogar(client, auth, modo="dia", dia=hoje_na_liga() - timedelta(days=3)).status_code == 400
    assert client.post("/me/duelo/partidas", json={}).status_code == 401


def test_conquistas(client, auth):
    _jogar(client, auth, cartas=20, truques=False)
    client.post("/me/conquistas/verificar", headers=auth)
    feitas = {c["codigo"] for c in client.get("/me/dashboard", headers=auth).json()["conquistas"] if c["desbloqueada"]}
    assert {"primeiro_duelo", "baralho_inteiro", "sem_truques"} <= feitas


def test_placar_e_perfil(client, db):
    h = {}
    for nome in ("ana", "beto", "caca", "duda"):
        h[nome] = _headers(_criar_usuario(db, nome=nome))
        client.put("/me/treinador", json={"nome": nome}, headers=h[nome])
    _jogar(client, h["ana"], modo="dia", rodadas=20)
    _jogar(client, h["beto"], modo="dia", rodadas=11)  # venceu mais rápido: na frente
    _jogar(client, h["caca"], modo="dia", venceu=False, cartas=8)
    _jogar(client, h["duda"], modo="dia", venceu=False, cartas=3)
    _jogar(client, h["duda"], modo="livre")  # livre não entra no placar do dia

    r = client.get("/placar", params={"jogo": "duelo", "escopo": "todos"}).json()
    assert [l["nome"] for l in r["linhas"]] == ["beto", "ana", "caca", "duda"]
    assert r["linhas"][0]["hoje"]["duelo_rodadas"] == 11

    p = client.get("/treinadores/duda").json()
    assert p["vitorias_duelo"] == 1
    assert p["hoje"]["duelo_venceu"] is False and p["hoje"]["duelo_cartas"] == 3
