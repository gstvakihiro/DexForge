"""Maior ou Menor: recordes por modo, XP só pelo recorde e conquistas."""


def _jogar(client, h, modo, sequencia):
    return client.post("/me/maior-ou-menor/partidas", json={"modo": modo, "sequencia": sequencia}, headers=h)


def test_recorde_sobe_e_nao_desce(client, auth):
    assert client.get("/me/maior-ou-menor", headers=auth).json() == {"recordes": {}}

    r = _jogar(client, auth, "misto", 7).json()
    assert r == {"novo_recorde": True, "recorde": 7, "xp_ganho": 35, "recordes": {"misto": 7}}

    r = _jogar(client, auth, "misto", 4).json()  # pior: nada muda
    assert r["novo_recorde"] is False and r["recorde"] == 7 and r["xp_ganho"] == 0

    r = _jogar(client, auth, "misto", 12).json()  # melhor: ganha só a diferença
    assert r["recorde"] == 12 and r["xp_ganho"] == 25

    _jogar(client, auth, "peso", 3)
    assert client.get("/me/maior-ou-menor", headers=auth).json()["recordes"] == {"misto": 12, "peso": 3}


def test_validacoes(client, auth):
    assert _jogar(client, auth, "cor", 3).status_code == 422
    assert _jogar(client, auth, "misto", -1).status_code == 422
    assert _jogar(client, auth, "misto", 5000).status_code == 422
    assert client.post("/me/maior-ou-menor/partidas", json={"modo": "misto", "sequencia": 1}).status_code == 401


def test_recordes_sao_de_cada_um(client, auth, outro_auth):
    _jogar(client, auth, "misto", 9)
    assert client.get("/me/maior-ou-menor", headers=outro_auth).json()["recordes"] == {}


def test_xp_e_conquistas(client, auth):
    _jogar(client, auth, "misto", 11)
    _jogar(client, auth, "altura", 4)
    assert client.get("/me/nivel", headers=auth).json()["fontes"]["maior_menor"] == 75
    client.post("/me/conquistas/verificar", headers=auth)
    conquistas = {c["codigo"]: c for c in client.get("/me/dashboard", headers=auth).json()["conquistas"]}
    assert conquistas["em_chamas"]["desbloqueada"] is True
    assert conquistas["enciclopedia"]["desbloqueada"] is False
